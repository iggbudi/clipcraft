import { readFile } from 'fs/promises'

export const VIDEO_REQUIRED_ACTIVE_STAGES = [
  'character',
  'product',
  'environment',
  'scene',
  'storyboard',
  'audio',
] as const

export interface VideoPreflightIssue {
  key: string
  message: string
}

export interface VideoPromptContract {
  requiredSections?: string[]
  projectTerms?: string[]
  productTerms?: string[]
}

export interface VideoPreflightParams {
  projectId: string
  sceneId?: string
  referenceAssetIds?: string[]
  fittedAudioAssetId?: string
  promptRecordId?: string
  variationKey?: string
  duration?: number
  aspectRatio?: string
  resolution?: '480p' | '720p'
  model?: string
}

export interface VideoOutputContract {
  id?: string
  path?: string
  filename?: string
  mime?: string
  size?: number
}

const REQUEST_FOR_INPUT_PATTERNS = [
  /please\s+(?:provide|upload|paste)/i,
  /provide\s+the\s+approved/i,
  /(?:character|product|environment)\s+sheet\s+(?:is\s+)?required/i,
  /storyboard(?:\s+and\s+timing)?\s+(?:information\s+)?required/i,
  /once\s+provided/i,
  /tolong\s+(?:berikan|unggah|tempelkan)/i,
  /silakan\s+(?:berikan|unggah|tempelkan)/i,
]

const DEFAULT_VIDEO_PROMPT_SECTIONS = ['BRIEF', 'SCENE', 'CHARACTER', 'PRODUCT', 'ENVIRONMENT', 'STORYBOARD', 'ACTION', 'AUDIO', 'CTA', 'NEGATIVE']

export function getVideoPromptIssues(promptText: string, contract: VideoPromptContract = {}): VideoPreflightIssue[] {
  const text = String(promptText || '').trim()
  const issues: VideoPreflightIssue[] = []

  if (text.length < 120) {
    issues.push({ key: 'prompt_too_short', message: 'Prompt video terlalu pendek untuk generation yang aman.' })
  }
  if (REQUEST_FOR_INPUT_PATTERNS.some(pattern => pattern.test(text))) {
    issues.push({ key: 'prompt_requests_input', message: 'Prompt video masih meminta bahan dan belum siap dikirim ke provider.' })
  }

  const missingSections = (contract.requiredSections || DEFAULT_VIDEO_PROMPT_SECTIONS)
    .filter(section => !new RegExp(`\\[${escapeRegExp(section)}\\]`, 'i').test(text))
  if (missingSections.length) {
    issues.push({ key: 'prompt_missing_sections', message: `Prompt video tidak memiliki section wajib: ${missingSections.join(', ')}.` })
  }

  const normalized = text.toLocaleLowerCase('id-ID')
  const positiveContext = normalized.split(/\[negative\]/i, 1)[0] || ''
  const projectMatches = uniqueTerms(contract.projectTerms).filter(term => positiveContext.includes(term)).length
  if (contract.projectTerms?.length && projectMatches < Math.min(2, uniqueTerms(contract.projectTerms).length)) {
    issues.push({ key: 'prompt_project_mismatch', message: 'Prompt video tidak cukup menyebut konsep atau produk project aktif.' })
  }
  if (contract.productTerms?.length && !uniqueTerms(contract.productTerms).some(term => positiveContext.includes(term))) {
    issues.push({ key: 'prompt_product_mismatch', message: 'Prompt video tidak menyebut produk approved dari project aktif.' })
  }

  return issues
}

function uniqueTerms(values: string[] | undefined) {
  return [...new Set((values || []).map(value => String(value).trim().toLocaleLowerCase('id-ID')).filter(value => value.length >= 3))]
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function getVideoBinaryIssues(bytes: Uint8Array): VideoPreflightIssue[] {
  const issues: VideoPreflightIssue[] = []
  if (bytes.byteLength < 1024) {
    issues.push({ key: 'video_file_too_small', message: 'File video provider terlalu kecil dan kemungkinan tidak valid.' })
  }
  const header = Buffer.from(bytes.subarray(0, Math.min(bytes.byteLength, 32))).toString('latin1')
  if (!header.includes('ftyp')) {
    issues.push({ key: 'invalid_video_container', message: 'Output provider bukan container MP4 yang valid.' })
  }
  return issues
}

export function getVideoOutputIssues(output: VideoOutputContract): VideoPreflightIssue[] {
  const issues: VideoPreflightIssue[] = []
  if (!output.id || !output.path || !output.filename) {
    issues.push({ key: 'incomplete_video_output', message: 'Metadata file video hasil generation tidak lengkap.' })
  }
  if (output.mime !== 'video/mp4') {
    issues.push({ key: 'invalid_video_mime', message: 'Output generation bukan video MP4.' })
  }
  if (!Number.isFinite(output.size) || Number(output.size) < 1024) {
    issues.push({ key: 'invalid_video_size', message: 'Ukuran output video tidak valid.' })
  }
  if (output.filename && !output.filename.toLowerCase().endsWith('.mp4')) {
    issues.push({ key: 'invalid_video_extension', message: 'Ekstensi output video harus MP4.' })
  }
  return issues
}

export async function inspectVideoPreflight(params: VideoPreflightParams) {
  const project = await ensureProject(params.projectId)

  const activeResult = await query(
    `SELECT stage, version_type, version_id
     FROM active_stage_versions
     WHERE project_id = ?`,
    [params.projectId],
  )
  const active = new Map(activeResult.rows.map((row: any) => [String(row.stage), row]))
  const issues: VideoPreflightIssue[] = []
  let provider: Record<string, any> | null = null

  for (const stage of VIDEO_REQUIRED_ACTIVE_STAGES) {
    if (!active.has(stage)) {
      issues.push({ key: `missing_active_${stage}`, message: `Tahap ${stage} belum memiliki versi aktif yang disetujui.` })
    }
  }

  const sceneActive = active.get('scene') as any
  if (sceneActive) {
    const activeSceneId = String(sceneActive.version_id || '')
    const scene = sceneActive.version_type === 'scene'
      ? await query('SELECT id FROM scenes WHERE id = ? AND project_id = ?', [activeSceneId, params.projectId])
      : { rows: [] }
    if (!scene.rows.length) {
      issues.push({ key: 'invalid_active_scene', message: 'Scene aktif tidak lagi tersedia di project.' })
    } else if (!params.sceneId) {
      issues.push({ key: 'missing_scene_input', message: 'Scene aktif belum disertakan pada permintaan video.' })
    } else if (params.sceneId !== activeSceneId) {
      issues.push({ key: 'stale_scene_input', message: 'Scene yang dikirim bukan scene aktif yang disetujui.' })
    }
  }

  for (const stage of ['character', 'product', 'environment', 'storyboard'] as const) {
    const selected = active.get(stage) as any
    if (!selected) continue
    const assetId = String(selected.version_id || '')
    const asset = selected.version_type === 'asset'
      ? await query('SELECT id, path, mime, metadata FROM assets WHERE id = ? AND project_id = ?', [assetId, params.projectId])
      : { rows: [] }
    if (!asset.rows.length || !String((asset.rows[0] as any).mime || '').startsWith('image/')) {
      issues.push({ key: `invalid_active_${stage}`, message: `Aset aktif ${stage} tidak tersedia atau bukan gambar.` })
      continue
    }
    if (stage === 'storyboard') {
      let metadata: any = {}
      try { metadata = JSON.parse(String((asset.rows[0] as any).metadata || '{}')) } catch {}
      if (metadata.imageType !== 'storyboard') {
        issues.push({ key: 'invalid_active_storyboard', message: 'Aset storyboard aktif tidak memiliki metadata storyboard yang valid.' })
      }
      const requestedRatio = params.aspectRatio || '9:16'
      const filePath = getProjectFilePath(String((asset.rows[0] as any).path || ''), params.projectId)
      if (!isSupportedAspectRatio(requestedRatio) || !filePath) {
        issues.push({ key: 'storyboard_dimensions_unverified', message: 'Dimensi storyboard aktif tidak dapat diverifikasi.' })
      } else {
        try {
          const dimensions = readImageDimensions(await readFile(filePath))
          if (!dimensions) {
            issues.push({ key: 'storyboard_dimensions_unverified', message: 'Dimensi storyboard aktif tidak dapat dibaca.' })
          } else if (!aspectRatioMatches(dimensions, requestedRatio)) {
            issues.push({ key: 'storyboard_aspect_ratio_mismatch', message: `Storyboard aktif berukuran ${formatDimensions(dimensions)}, bukan format ${requestedRatio}. Buat ulang storyboard dengan format yang sesuai.` })
          }
        } catch {
          issues.push({ key: 'storyboard_dimensions_unverified', message: 'File storyboard aktif tidak dapat dibaca untuk verifikasi format.' })
        }
      }
    }
  }

  const activeAudio = active.get('audio') as any
  if (activeAudio) {
    const activeAudioId = String(activeAudio.version_id || '')
    const audio = activeAudio.version_type === 'prompt'
      ? await query("SELECT id FROM prompt_records WHERE id = ? AND project_id = ? AND template_key = 'audio_script_v1'", [activeAudioId, params.projectId])
      : activeAudio.version_type === 'asset'
      ? await query(
          "SELECT id FROM assets WHERE id = ? AND project_id = ? AND type = 'audio_fitted'",
          [activeAudioId, params.projectId],
        )
      : { rows: [] }
    if (!audio.rows.length) {
      issues.push({ key: 'invalid_active_audio', message: 'Naskah suara aktif tidak tersedia.' })
    } else if (activeAudio.version_type === 'asset' && params.fittedAudioAssetId && params.fittedAudioAssetId !== activeAudioId) {
      issues.push({ key: 'stale_fitted_audio_input', message: 'Fitted audio yang dikirim bukan audio aktif yang disetujui.' })
    }
  }

  const referenceAssetIds = params.referenceAssetIds || []
  {
    try {
      const resolution = await assertVideoReferenceSelection(params.projectId, params.variationKey || 'default', referenceAssetIds, params.model)
      try {
        const capability = getVideoModelCapability(resolution.model, referenceAssetIds.length > 0)
        const providerIssues: VideoPreflightIssue[] = []
        const requestedDuration = Number(params.duration ?? (project as any).duration ?? 20)
        const requestedRatio = String(params.aspectRatio || '9:16')
        const requestedResolution = params.resolution || '480p'
        if (resolution.strategy !== 'prompt_only' && (capability.mode !== 'image-to-video' || !capability.imageReferences)) {
          providerIssues.push({ key: 'provider_missing_reference_support', message: 'Provider aktif tidak mendukung referensi visual wajib untuk menjaga continuity.' })
        }
        if (referenceAssetIds.length > capability.maxImageReferences) {
          providerIssues.push({ key: 'provider_reference_limit', message: `Provider aktif hanya mendukung ${capability.maxImageReferences} referensi gambar.` })
        }
        if (requestedDuration < capability.minDuration || requestedDuration > capability.maxDuration) {
          providerIssues.push({ key: 'provider_duration_unsupported', message: `Provider aktif hanya mendukung durasi ${capability.minDuration}–${capability.maxDuration} detik.` })
        }
        if (!capability.aspectRatios.includes(requestedRatio)) {
          providerIssues.push({ key: 'provider_ratio_unsupported', message: `Provider aktif tidak mendukung format ${requestedRatio}.` })
        }
        if (!capability.resolutions.includes(requestedResolution)) {
          providerIssues.push({ key: 'provider_resolution_unsupported', message: `Provider aktif tidak mendukung resolusi ${requestedResolution}.` })
        }
        provider = {
          model: capability.model,
          mode: capability.mode,
          workflowSupported: providerIssues.length === 0,
          imageReferences: capability.imageReferences,
          maxImageReferences: capability.maxImageReferences,
          nativeAudioInput: capability.nativeAudioInput,
          finalAudioStrategy: capability.finalAudioStrategy,
          requestedDuration,
          requestedRatio,
          requestedResolution,
          estimatedCredits: requestedDuration * capability.creditsPerSecond[requestedResolution],
          aspectRatioTolerance: capability.aspectRatioTolerance[requestedResolution],
          issues: providerIssues,
        }
        issues.push(...providerIssues)
      } catch {
        const providerIssue = { key: 'provider_workflow_unsupported', message: 'Provider video aktif belum memiliki capability contract yang didukung ClipCraft.' }
        provider = { model: resolution.model, workflowSupported: false, issues: [providerIssue] }
        issues.push(providerIssue)
      }
    } catch (error: any) {
      const rawMessage = String(error?.message || '')
      const localizedMessage = /Missing active video reference roles/i.test(rawMessage)
        ? 'Talent, produk, environment, dan storyboard aktif harus lengkap sebelum video dibuat.'
        : (rawMessage || 'Referensi video tidak valid untuk provider aktif.')
      issues.push({
        key: String(error?.data?.issue || 'invalid_visual_references'),
        message: localizedMessage,
      })
    }
  }

  if (params.promptRecordId) {
    const prompt = await query(
      `SELECT output_text FROM prompt_records
       WHERE id = ? AND project_id = ? AND template_key = 'seedance2_video_prompt_v1'`,
      [params.promptRecordId, params.projectId],
    )
    if (!prompt.rows.length) {
      issues.push({ key: 'invalid_video_prompt', message: 'Prompt video tidak ditemukan pada project aktif.' })
    } else {
      issues.push(...getVideoPromptIssues(String((prompt.rows[0] as any).output_text || '')))
    }
  }

  const consistency = await inspectProjectVideoConsistency(params.projectId)
  issues.push(...consistency.issues)

  return { ready: issues.length === 0, issues, provider }
}

export async function assertVideoPreflight(params: VideoPreflightParams) {
  const result = await inspectVideoPreflight(params)
  if (!result.ready) {
    const missing = result.issues
      .filter(issue => issue.key.startsWith('missing_active_'))
      .map(issue => issue.key.slice('missing_active_'.length))
    const missingDependency = missing.length > 0
    throw createError({
      statusCode: missingDependency ? 409 : 422,
      message: missingDependency
        ? `Tahap wajib belum disetujui: ${missing.join(', ')}. Video belum siap dibuat.`
        : `Video belum siap dibuat: ${result.issues.map(issue => issue.message).join(' ')}`,
      data: { code: 'VIDEO_PREFLIGHT_FAILED', missing, issues: result.issues },
    })
  }
  return result
}
