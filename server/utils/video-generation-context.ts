import { createHash, randomUUID } from 'crypto'
import { query } from './db'
import { getConfig } from './config'

const CONTEXT_ACTIVE_STAGES = ['character', 'product', 'environment', 'scene', 'storyboard', 'audio'] as const
const KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/
const VIDEO_ASPECT_RATIOS = ['9:16', '16:9', '1:1'] as const
const VIDEO_RESOLUTIONS = ['480p', '720p'] as const
const MAX_SNAPSHOT_BYTES = 256 * 1024
const MAX_CONTEXT_STRING_LENGTH = 32_000

export interface VideoContextSelection {
  sceneId?: string
  fittedAudioAssetId?: string
  referenceAssetIds?: string[]
  creativeVersionId?: string
  regenerationReviewId?: string
  operatorInstruction?: string
  aspectRatio?: typeof VIDEO_ASPECT_RATIOS[number]
  duration?: number
  resolution?: typeof VIDEO_RESOLUTIONS[number]
  model?: string
}

export class VideoGenerationContextError extends Error {
  statusCode = 422
  data: { code: string; issue: string }

  constructor(issue: string, message: string) {
    super(message)
    this.name = 'VideoGenerationContextError'
    this.data = { code: 'VIDEO_CONTEXT_INVALID', issue }
  }
}

export async function buildVideoGenerationContext(
  projectId: string,
  variationKey = 'default',
  selection: VideoContextSelection = {},
) {
  assertKey('project_id', projectId)
  assertKey('variation_key', variationKey)

  const projectResult = await query(
    `SELECT id, name, brief, duration, audience, tone, offer, campaign_objective,
            platforms, creative_format, usp, pain_points, mandatory_claims,
            prohibited_claims, cta, language, destination, brand_guidelines
     FROM projects WHERE id = ?`,
    [projectId],
  )
  const project = requireRow(projectResult.rows, 'project_not_found', 'Project context tidak ditemukan.')
  const duration = selection.duration ?? nullableNumber(project.duration)
  if (!duration || duration < 1 || duration > 60) fail('invalid_project_duration', 'Durasi project harus berada di antara 1 dan 60 detik.')
  const aspectRatio = selection.aspectRatio || inferAspectRatio(safeJson(project.platforms, project.platforms || null))
  if (!VIDEO_ASPECT_RATIOS.includes(aspectRatio)) fail('invalid_aspect_ratio', 'Aspect ratio video tidak didukung.')
  const resolution = selection.resolution || '480p'
  if (!VIDEO_RESOLUTIONS.includes(resolution)) fail('invalid_resolution', 'Resolusi video tidak didukung.')
  const configuredVideoModel = selection.model || getConfig().kieVideoModel
  if (!configuredVideoModel) fail('video_model_not_configured', 'Model video aktif belum dikonfigurasi.')

  const variation = await loadVariation(projectId, variationKey)
  const selectionRows = await query(
    `SELECT variation_key, stage, asset_ids, updated_at
     FROM variation_selections WHERE project_id = ? AND variation_key = ?
     ORDER BY stage ASC`,
    [projectId, variationKey],
  )
  const variationSelections: Record<string, { assetIds: string[]; updatedAt: string | null }> = {}
  for (const row of selectionRows.rows as any[]) {
    const assetIds = uniqueStrings(safeJson(row.asset_ids, []))
    await assertAssetsBelongToProject(projectId, assetIds, `variation_${String(row.stage)}`)
    variationSelections[String(row.stage)] = { assetIds, updatedAt: nullableString(row.updated_at) }
  }

  const activeResult = await query(
    `SELECT project_id, stage, version_type, version_id, generation_run_id, approved_at
     FROM active_stage_versions WHERE project_id = ?`,
    [projectId],
  )
  const active = new Map((activeResult.rows as any[]).map(row => [String(row.stage), row]))
  for (const stage of CONTEXT_ACTIVE_STAGES) {
    if (!active.has(stage)) fail(`missing_active_${stage}`, `Tahap ${stage} belum memiliki versi aktif.`)
  }

  const sceneVersion = active.get('scene') as any
  if (sceneVersion.version_type !== 'scene') fail('invalid_scene_version_type', 'Versi scene aktif bukan record scene.')
  if (selection.sceneId && selection.sceneId !== String(sceneVersion.version_id)) {
    fail('stale_scene', 'Scene yang dipilih bukan scene aktif dari project dan variation ini.')
  }
  const sceneResult = await query(
    `SELECT id, project_id, concept, timeline, dialogue, hooks, ending, production_notes, created_at, updated_at
     FROM scenes WHERE id = ? AND project_id = ?`,
    [String(sceneVersion.version_id), projectId],
  )
  const scene = requireRow(sceneResult.rows, 'active_scene_missing', 'Scene aktif tidak tersedia pada project.')

  const character = await loadActiveVisual(projectId, 'character', active.get('character'))
  const product = await loadActiveVisual(projectId, 'product', active.get('product'))
  const environment = await loadActiveVisual(projectId, 'environment', active.get('environment'))
  const storyboard = await loadActiveVisual(projectId, 'storyboard', active.get('storyboard'))

  const audioVersion = active.get('audio') as any
  let audioPrompt: any
  let fittedAudio: any = null, rawAudio: any = null
  let fittedMetadata: Record<string, any> = {}, rawMetadata: Record<string, any> = {}
  if (audioVersion.version_type === 'prompt') {
    audioPrompt = await loadPrompt(projectId, String(audioVersion.version_id), true, 'audio_script_missing')
  } else if (audioVersion.version_type === 'asset') {
    const fittedAudioResult = await query("SELECT * FROM assets WHERE id = ? AND project_id = ? AND type = 'audio_fitted'", [String(audioVersion.version_id), projectId])
    fittedAudio = requireRow(fittedAudioResult.rows, 'active_audio_missing', 'Fitted audio aktif tidak tersedia pada project.')
    fittedMetadata = safeJson(fittedAudio.metadata, {}) as Record<string, any>
    const rawAudioResult = await query("SELECT * FROM assets WHERE id = ? AND project_id = ? AND type = 'audio_raw'", [String(fittedMetadata.rawAudioAssetId || ''), projectId])
    rawAudio = requireRow(rawAudioResult.rows, 'raw_audio_missing', 'Source audio tidak tersedia pada project.')
    rawMetadata = safeJson(rawAudio.metadata, {}) as Record<string, any>
    audioPrompt = await loadPrompt(projectId, nullableString(rawMetadata.promptRecordId), true, 'audio_script_missing')
  } else fail('invalid_audio_version_type', 'Versi naskah suara aktif tidak valid.')

  const referenceAssetIds = uniqueStrings(selection.referenceAssetIds || [])
  await assertAssetsBelongToProject(projectId, referenceAssetIds, 'video_references')
  const persistedVideoSelection = variationSelections.video?.assetIds || []
  if (referenceAssetIds.length && !sameOrderedValues(referenceAssetIds, persistedVideoSelection)) {
    fail('variation_reference_mismatch', 'Referensi video tidak sama dengan selection yang tersimpan untuk variation ini.')
  }

  const creativeVersion = selection.creativeVersionId
    ? await loadCreativeVersion(projectId, selection.creativeVersionId)
    : null
  const regeneration = selection.regenerationReviewId
    ? await loadRegenerationInstruction(projectId, selection.regenerationReviewId)
    : null

  return {
    schemaVersion: 1,
    assembledAt: new Date().toISOString(),
    projectId,
    variationKey,
    project: {
      id: String(project.id), name: nullableString(project.name), brief: nullableString(project.brief),
      duration: nullableNumber(project.duration), audience: nullableString(project.audience), tone: nullableString(project.tone),
      offer: nullableString(project.offer), campaignObjective: nullableString(project.campaign_objective),
      platforms: safeJson(project.platforms, project.platforms || null), creativeFormat: nullableString(project.creative_format),
      usp: nullableString(project.usp), painPoints: safeJson(project.pain_points, project.pain_points || null),
      claims: { mandatory: safeJson(project.mandatory_claims, project.mandatory_claims || null), prohibited: safeJson(project.prohibited_claims, project.prohibited_claims || null) },
      cta: nullableString(project.cta), language: nullableString(project.language), destination: nullableString(project.destination),
      brandGuidelines: nullableString(project.brand_guidelines),
    },
    videoSettings: {
      provider: 'kie',
      model: normalizeVideoModelForPrompt(configuredVideoModel, referenceAssetIds.length > 0),
      duration,
      aspectRatio,
      resolution,
    },
    variation,
    variationSelections,
    scene: {
      id: String(scene.id), concept: nullableString(scene.concept), timeline: safeJson(scene.timeline, []),
      dialogue: nullableString(scene.dialogue), hooks: safeJson(scene.hooks, []), ending: nullableString(scene.ending),
      productionNotes: nullableString(scene.production_notes), activeVersion: versionRef(sceneVersion),
    },
    identities: { character, product, environment },
    storyboard,
    audio: {
      fitted: fittedAudio ? assetRecord(fittedAudio, fittedMetadata) : null,
      source: rawAudio ? assetRecord(rawAudio, rawMetadata) : null,
      script: audioPrompt,
      actualDuration: fittedAudio ? nullableNumber(fittedMetadata.fittedDuration ?? rawMetadata.duration) : null,
      voice: nullableString(rawMetadata.voice),
      activeVersion: versionRef(audioVersion),
    },
    creativeVersion,
    regeneration,
    requestedInputs: {
      sceneId: selection.sceneId || String(scene.id),
      fittedAudioAssetId: fittedAudio ? (selection.fittedAudioAssetId || String(fittedAudio.id)) : null,
      referenceAssetIds,
      operatorInstruction: nullableString(selection.operatorInstruction),
      resolution,
    },
  }
}

export async function saveVideoGenerationContextSnapshot(context: Awaited<ReturnType<typeof buildVideoGenerationContext>>) {
  const id = randomUUID()
  const contextJson = JSON.stringify(context)
  assertContextWithinLimits(context, contextJson)
  const checksum = createHash('sha256').update(contextJson).digest('hex')
  await query(
    `INSERT INTO video_generation_contexts (id, project_id, variation_key, context_json, checksum, created_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))`,
    [id, context.projectId, context.variationKey, contextJson, checksum],
  )
  return { id, checksum, context }
}

async function loadVariation(projectId: string, variationKey: string) {
  if (variationKey === 'default') return { key: 'default', id: null, name: 'Default', sharedStages: [] as string[] }
  const result = await query(
    `SELECT id, project_id, name, hypothesis_type, hypothesis, hook, cta, shared_stages
     FROM campaign_variations WHERE id = ? AND project_id = ?`,
    [variationKey, projectId],
  )
  const row = requireRow(result.rows, 'variation_not_found', 'Variation tidak ditemukan pada project aktif.')
  return {
    key: variationKey, id: String(row.id), name: nullableString(row.name), hypothesisType: nullableString(row.hypothesis_type),
    hypothesis: nullableString(row.hypothesis), hook: nullableString(row.hook), cta: nullableString(row.cta),
    sharedStages: uniqueStrings(safeJson(row.shared_stages, [])),
  }
}

async function loadActiveVisual(projectId: string, stage: string, version: any) {
  if (!version || version.version_type !== 'asset') fail(`invalid_${stage}_version_type`, `Versi aktif ${stage} bukan asset.`)
  const result = await query(
    `SELECT id, project_id, type, role, path, filename, mime, size, metadata, created_at
     FROM assets WHERE id = ? AND project_id = ? AND mime LIKE 'image/%'`,
    [String(version.version_id), projectId],
  )
  const asset = requireRow(result.rows, `active_${stage}_missing`, `Asset aktif ${stage} tidak tersedia pada project.`)
  const metadata = safeJson(asset.metadata, {}) as Record<string, any>
  if (metadata.imageType && metadata.imageType !== stage) fail(`active_${stage}_role_mismatch`, `Asset aktif ${stage} memiliki role yang berbeda.`)
  const isUserUpload = metadata.approvalSource === 'user_upload'
  const prompt = await loadPrompt(projectId, nullableString(metadata.promptRecordId), !isUserUpload, `${stage}_prompt_missing`)
  return { ...assetRecord(asset, metadata), prompt, description: nullableString(metadata.description || metadata.prompt || prompt?.outputText || asset.filename), activeVersion: versionRef(version) }
}

async function loadPrompt(projectId: string, promptId: string | null, required: boolean, issue: string) {
  if (!promptId) {
    if (required) fail(issue, 'Prompt sumber dependency tidak tercatat.')
    return null
  }
  const result = await query(
    `SELECT id, project_id, template_key, template_version, input_refs, output_text, model, provider, created_at
     FROM prompt_records WHERE id = ? AND project_id = ?`,
    [promptId, projectId],
  )
  const row = requireRow(result.rows, issue, 'Prompt sumber dependency tidak tersedia pada project.')
  return {
    id: String(row.id), templateKey: nullableString(row.template_key), templateVersion: nullableNumber(row.template_version),
    inputRefs: uniqueStrings(safeJson(row.input_refs, [])), outputText: nullableString(row.output_text),
    model: nullableString(row.model), provider: nullableString(row.provider), createdAt: nullableString(row.created_at),
  }
}

async function loadCreativeVersion(projectId: string, id: string) {
  const result = await query(
    `SELECT id, project_id, stage, version_number, source, source_prompt_id, fields, created_at
     FROM creative_versions WHERE id = ? AND project_id = ? AND stage = 'video'`,
    [id, projectId],
  )
  const row = requireRow(result.rows, 'creative_version_invalid', 'Creative version terpilih tidak berasal dari project dan stage video.')
  return { id: String(row.id), versionNumber: Number(row.version_number), source: nullableString(row.source), sourcePromptId: nullableString(row.source_prompt_id), fields: safeJson(row.fields, {}), createdAt: nullableString(row.created_at) }
}

async function loadRegenerationInstruction(projectId: string, reviewId: string) {
  const result = await query(
    `SELECT r.id, r.job_id, r.decision, r.notes, rd.regeneration_instruction, r.created_at
     FROM reviews r JOIN jobs j ON j.id = r.job_id
     JOIN review_details rd ON rd.review_id = r.id
     WHERE r.id = ? AND j.project_id = ?`,
    [reviewId, projectId],
  )
  const row = requireRow(result.rows, 'regeneration_review_invalid', 'Regeneration instruction terpilih tidak berasal dari project.')
  return { reviewId: String(row.id), jobId: String(row.job_id), decision: nullableString(row.decision), notes: nullableString(row.notes), instruction: nullableString(row.regeneration_instruction), createdAt: nullableString(row.created_at) }
}

async function assertAssetsBelongToProject(projectId: string, ids: string[], issue: string) {
  if (!ids.length) return
  const placeholders = ids.map(() => '?').join(',')
  const result = await query(`SELECT id FROM assets WHERE project_id = ? AND id IN (${placeholders})`, [projectId, ...ids])
  if (result.rows.length !== ids.length) fail(issue, 'Satu atau lebih asset context berada di luar project aktif.')
}

function assetRecord(row: any, metadata: Record<string, any>) {
  return { id: String(row.id), type: nullableString(row.type), role: nullableString(row.role), path: nullableString(row.path), filename: nullableString(row.filename), mime: nullableString(row.mime), size: nullableNumber(row.size), metadata, createdAt: nullableString(row.created_at) }
}

function versionRef(row: any) {
  return { stage: String(row.stage), versionType: String(row.version_type), versionId: String(row.version_id), generationRunId: nullableString(row.generation_run_id), approvedAt: nullableString(row.approved_at) }
}

function requireRow(rows: any[], issue: string, message: string): any {
  if (!rows.length) fail(issue, message)
  return rows[0]
}

function fail(issue: string, message: string): never {
  throw new VideoGenerationContextError(issue, message)
}

function assertKey(issue: string, value: string) {
  if (!KEY_PATTERN.test(value)) fail(issue, `${issue.replace('_', ' ')} tidak valid.`)
}

function safeJson(value: unknown, fallback: any) {
  if (value === null || value === undefined || value === '') return fallback
  if (typeof value !== 'string') return value
  try { return JSON.parse(value) } catch { return fallback }
}

function uniqueStrings(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.map(item => String(item)).filter(Boolean))] : []
}

function nullableString(value: unknown): string | null {
  return value === null || value === undefined || value === '' ? null : String(value)
}

function nullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function sameOrderedValues(left: string[], right: string[]) {
  return left.length === right.length && left.every((value, index) => value === right[index])
}

function inferAspectRatio(platforms: unknown): typeof VIDEO_ASPECT_RATIOS[number] {
  const values = Array.isArray(platforms) ? platforms.map(value => String(value)) : [String(platforms || '')]
  return values.some(value => /youtube|landscape|16:9/i.test(value)) ? '16:9' : '9:16'
}

function normalizeVideoModelForPrompt(model: string, hasReferences: boolean) {
  const trimmed = model.trim()
  if (trimmed === 'grok-imagine-video-1-5-preview' || trimmed === 'grok-imagine-video') {
    return hasReferences ? 'grok-imagine/image-to-video' : 'grok-imagine/text-to-video'
  }
  if (trimmed === 'grok-imagine/text-to-video' && hasReferences) return 'grok-imagine/image-to-video'
  return trimmed
}

function assertContextWithinLimits(value: unknown, serialized: string) {
  if (Buffer.byteLength(serialized, 'utf8') > MAX_SNAPSHOT_BYTES) {
    fail('context_too_large', `Video context melebihi batas ${MAX_SNAPSHOT_BYTES} byte.`)
  }
  const inspect = (current: unknown, depth: number): void => {
    if (depth > 12) fail('context_too_deep', 'Video context memiliki struktur terlalu dalam.')
    if (typeof current === 'string' && current.length > MAX_CONTEXT_STRING_LENGTH) {
      fail('context_field_too_large', `Field video context melebihi batas ${MAX_CONTEXT_STRING_LENGTH} karakter.`)
    }
    if (Array.isArray(current)) {
      if (current.length > 200) fail('context_array_too_large', 'Array video context melebihi batas 200 item.')
      current.forEach(item => inspect(item, depth + 1))
    } else if (current && typeof current === 'object') {
      Object.values(current as Record<string, unknown>).forEach(item => inspect(item, depth + 1))
    }
  }
  inspect(value, 0)
}
