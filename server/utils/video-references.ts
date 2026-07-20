import { getConfig } from './config'
import { query } from './db'
import {
  resolveVideoReferencePolicy,
  sameOrderedReferenceIds,
  VIDEO_REFERENCE_ROLE_ORDER,
  type VideoReferenceCandidate,
  type VideoReferenceRole,
} from './video-reference-policy'

const KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/

export class VideoReferenceResolutionError extends Error {
  statusCode = 422
  data: { code: string; issue: string }

  constructor(issue: string, message: string) {
    super(message)
    this.name = 'VideoReferenceResolutionError'
    this.data = { code: 'VIDEO_REFERENCES_INVALID', issue }
  }
}

export async function resolveVideoReferences(projectId: string, variationKey = 'default', persist = false, requestedModel?: string) {
  assertKey('project_id', projectId)
  assertKey('variation_key', variationKey)
  const configuredModel = requestedModel || getConfig().kieVideoModel
  if (!configuredModel) fail('video_model_not_configured', 'Model video aktif belum dikonfigurasi.')

  const activeResult = await query(
    `SELECT stage, version_type, version_id
     FROM active_stage_versions
     WHERE project_id = ? AND stage IN ('character','product','environment','storyboard')`,
    [projectId],
  )
  const active = new Map((activeResult.rows as any[]).map(row => [String(row.stage), row]))
  const activeIds = VIDEO_REFERENCE_ROLE_ORDER.map(role => {
    const record = active.get(role)
    if (!record) fail(`missing_active_${role}`, `Versi aktif ${role} belum tersedia.`)
    if (String(record.version_type) !== 'asset') fail(`invalid_active_${role}`, `Versi aktif ${role} bukan asset.`)
    return String(record.version_id)
  })

  const marks = activeIds.map(() => '?').join(',')
  const assetsResult = await query(
    `SELECT id, project_id, type, role, path, filename, mime, metadata
     FROM assets WHERE project_id = ? AND id IN (${marks})`,
    [projectId, ...activeIds],
  )
  const assetsById = new Map((assetsResult.rows as any[]).map(row => [String(row.id), row]))
  const candidates = VIDEO_REFERENCE_ROLE_ORDER.map((role, index) => {
    const asset = assetsById.get(activeIds[index]!) as any
    if (!asset) fail(`missing_reference_${role}`, `Asset aktif ${role} tidak tersedia pada project.`)
    if (!String(asset.mime || '').startsWith('image/')) fail(`invalid_reference_mime_${role}`, `Asset aktif ${role} bukan gambar.`)
    const metadata = safeJson(asset.metadata)
    const resolvedRole = resolveAssetRole(asset, metadata)
    if (resolvedRole !== role) fail(`reference_role_mismatch_${role}`, `Asset aktif ${role} memiliki role ${resolvedRole || 'unknown'}.`)
    return {
      id: String(asset.id), role, filename: String(asset.filename || ''), mime: String(asset.mime || ''),
      url: `/api/media/${String(asset.path || '')}`,
    }
  })

  const policy = resolveVideoReferencePolicy(configuredModel, candidates as VideoReferenceCandidate[])
  const selectedAssetIds = policy.selectedReferences.map(reference => reference.id)
  const previous = await query(
    `SELECT asset_ids FROM variation_selections
     WHERE project_id = ? AND variation_key = ? AND stage = 'video'`,
    [projectId, variationKey],
  )
  const persistedAssetIds = uniqueStrings(safeJson((previous.rows[0] as any)?.asset_ids, []))
  const changed = !sameOrderedReferenceIds(persistedAssetIds, selectedAssetIds)
  let invalidated: string[] = []

  if (persist && changed) {
    await query(
      `INSERT INTO variation_selections(project_id, variation_key, stage, asset_ids, updated_at)
       VALUES(?, ?, 'video', ?, datetime('now'))
       ON CONFLICT(project_id, variation_key, stage)
       DO UPDATE SET asset_ids = excluded.asset_ids, updated_at = datetime('now')`,
      [projectId, variationKey, JSON.stringify(selectedAssetIds)],
    )
    await query("DELETE FROM active_stage_versions WHERE project_id = ? AND stage IN ('video','publish')", [projectId])
    invalidated = ['video', 'publish']
  }

  const sourceReferences = policy.sourceReferences.map(reference => candidates.find(candidate => candidate.id === reference.id)!)
  const selectedReferences = policy.selectedReferences.map(reference => candidates.find(candidate => candidate.id === reference.id)!)
  return {
    model: policy.model,
    strategy: policy.strategy,
    maxReferences: policy.maxReferences,
    sourceReferences,
    selectedReferences,
    selectedAssetIds,
    persistedAssetIds: persist && changed ? selectedAssetIds : persistedAssetIds,
    changed: persist ? changed : false,
    invalidated,
  }
}

export async function assertVideoReferenceSelection(projectId: string, variationKey: string, submittedIds: string[], requestedModel?: string) {
  const resolution = await resolveVideoReferences(projectId, variationKey, false, requestedModel)
  if (!sameOrderedReferenceIds(resolution.persistedAssetIds, resolution.selectedAssetIds)) {
    fail('video_reference_selection_stale', 'Selection referensi video belum dipersist atau sudah stale terhadap active dependency.')
  }
  if (!sameOrderedReferenceIds(submittedIds, resolution.selectedAssetIds)) {
    fail('video_reference_order_mismatch', 'Referensi video tidak identik dengan selection deterministik yang akan dikirim provider.')
  }
  if (resolution.strategy !== 'prompt_only' && !resolution.selectedReferences.some(reference => reference.role === 'storyboard')) {
    fail('storyboard_reference_required', 'Storyboard aktif wajib menjadi referensi continuity video.')
  }
  if (submittedIds.length > resolution.maxReferences) {
    fail('video_reference_limit_exceeded', `Model aktif hanya mendukung ${resolution.maxReferences} referensi.`)
  }
  return resolution
}

function resolveAssetRole(asset: any, metadata: Record<string, any>): VideoReferenceRole | null {
  const value = String(metadata.imageType || asset.role || asset.type || '').toLowerCase()
  const aliases: Record<string, VideoReferenceRole> = {
    character: 'character', character_sheet: 'character', actor: 'character',
    product: 'product', product_sheet: 'product',
    environment: 'environment', environment_sheet: 'environment', place: 'environment',
    storyboard: 'storyboard', storyboard_sheet: 'storyboard',
  }
  return aliases[value] || null
}

function assertKey(issue: string, value: string) {
  if (!KEY_PATTERN.test(value)) fail(issue, `${issue.replace('_', ' ')} tidak valid.`)
}

function fail(issue: string, message: string): never {
  throw new VideoReferenceResolutionError(issue, message)
}

function safeJson(value: unknown, fallback: any = {}) {
  if (value === null || value === undefined || value === '') return fallback
  if (typeof value !== 'string') return value
  try { return JSON.parse(value) } catch { return fallback }
}

function uniqueStrings(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.map(item => String(item)).filter(Boolean))] : []
}
