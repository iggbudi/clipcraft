import { createHash } from 'crypto'
const MAX_VIDEO_PROVIDER_PROMPT_CHARS = 5_000
export type VideoProviderMode = 'text-to-video' | 'image-to-video'

export function buildVideoProviderContract(params: {
  requestedModel: string
  prompt: string
  imageUrls: string[]
  duration: number
  aspectRatio: string
  resolution?: '480p' | '720p'
  continuityRequired?: boolean
  providerBaseUrl?: string
}) {
  const continuityRequired = params.continuityRequired !== false
  if (continuityRequired && !params.imageUrls.length) {
    throw new Error('Identity continuity workflow requires image-to-video with an approved reference')
  }
  const capability = getVideoModelCapability(params.requestedModel, params.imageUrls.length > 0)
  if (continuityRequired && capability.mode === 'text-to-video') {
    throw new Error('Text-to-video is not allowed for identity continuity workflow')
  }
  if (params.imageUrls.length > capability.maxImageReferences) {
    throw new Error(`${capability.model} accepts ${capability.maxImageReferences} image references at most`)
  }
  if (params.duration < capability.minDuration || params.duration > capability.maxDuration) {
    throw new Error(`${capability.model} duration is outside ${capability.minDuration}-${capability.maxDuration}s`)
  }
  if (!capability.aspectRatios.includes(params.aspectRatio)) {
    throw new Error(`${capability.model} does not support aspect ratio ${params.aspectRatio}`)
  }
  const resolution = params.resolution || '480p'
  if (!capability.resolutions.includes(resolution)) throw new Error(`${capability.model} does not support resolution ${resolution}`)
  if (!params.prompt.trim() || params.prompt.length > MAX_VIDEO_PROVIDER_PROMPT_CHARS) {
    throw new Error(`${capability.model} prompt must contain 1-${MAX_VIDEO_PROVIDER_PROMPT_CHARS} characters`)
  }
  params.imageUrls.forEach(url => assertProviderMediaUrl(url, params.providerBaseUrl))

  const input = {
    prompt: params.prompt,
    ...(params.imageUrls.length ? { image_urls: params.imageUrls } : {}),
    mode: 'normal',
    duration: params.duration,
    aspect_ratio: params.aspectRatio,
    resolution,
    nsfw_checker: true,
  }
  const payload = { model: capability.model, input }
  return {
    requestedModel: params.requestedModel,
    normalizedModel: capability.model,
    mode: capability.mode,
    modeReason: params.imageUrls.length
      ? 'approved_reference_set_requires_image_to_video'
      : 'no_reference_set_allows_text_to_video',
    capability,
    payload,
    sanitizedPayload: sanitizeProviderSnapshot(payload),
  }
}

export function sanitizeProviderSnapshot(value: unknown): any {
  if (Array.isArray(value)) return value.slice(0, 20).map(sanitizeProviderSnapshot)
  if (!value || typeof value !== 'object') return typeof value === 'string' ? value.slice(0, 2_000) : value
  const result: Record<string, unknown> = {}
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (/authorization|api[_-]?key|token|secret/i.test(key)) {
      result[key] = '[REDACTED]'
    } else if (key === 'prompt' && typeof raw === 'string') {
      result.prompt = { sha256: createHash('sha256').update(raw).digest('hex'), length: raw.length }
    } else if (/url/i.test(key) && typeof raw === 'string') {
      result[key] = redactUrl(raw)
    } else if (/urls/i.test(key) && Array.isArray(raw)) {
      result[key] = raw.slice(0, 20).map(item => typeof item === 'string' ? redactUrl(item) : sanitizeProviderSnapshot(item))
    } else {
      result[key] = sanitizeProviderSnapshot(raw)
    }
  }
  return result
}

export function buildActualProviderRequestSnapshot(requestSnapshot: any, planned: {
  prompt: { id: string; sha256: string }
  references: Array<{ id: string; sha256: string }>
}) {
  const input = requestSnapshot?.input || {}
  const sentReferenceCount = Array.isArray(input.image_urls) ? input.image_urls.length : 0
  return {
    ...requestSnapshot,
    actualUsage: {
      prompt: input.prompt ? { sent: true, id: planned.prompt.id, sha256: planned.prompt.sha256 } : { sent: false },
      references: {
        sent: sentReferenceCount > 0,
        assets: planned.references.slice(0, sentReferenceCount).map(reference => ({ id: reference.id, sha256: reference.sha256 })),
      },
      audio: { sent: false, reason: 'provider_has_no_native_audio_input', strategy: 'mux_after_generation' },
    },
  }
}

export function assertProviderMediaUrl(rawUrl: string, providerBaseUrl?: string) {
  if (!rawUrl || rawUrl.length > 2_048) throw new Error('Provider media URL is empty or too long')
  let url: URL
  try { url = new URL(rawUrl) } catch { throw new Error('Provider media URL is invalid') }
  if (url.username || url.password) throw new Error('Provider media URL must not contain credentials')
  const providerBase = safeUrl(providerBaseUrl)
  const localTestUrl = Boolean(providerBase && isLoopback(providerBase.hostname) && url.hostname === providerBase.hostname)
  if (url.protocol !== 'https:' && !(localTestUrl && url.protocol === 'http:')) {
    throw new Error('Provider media URL must use HTTPS')
  }
  if (isPrivateHost(url.hostname) && !localTestUrl) throw new Error('Provider media URL must not target a private host')
  return url.toString()
}

export function redactUrl(rawUrl: string) {
  try {
    const url = new URL(rawUrl)
    url.username = ''
    url.password = ''
    url.search = ''
    url.hash = ''
    return url.toString()
  } catch {
    return '[INVALID_URL]'
  }
}

function safeUrl(value?: string) {
  try { return value ? new URL(value) : null } catch { return null }
}

function isPrivateHost(hostname: string) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (isLoopback(host) || host === '0.0.0.0' || host === '::') return true
  if (/^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) return true
  const match = host.match(/^172\.(\d+)\./)
  return Boolean(match && Number(match[1]) >= 16 && Number(match[1]) <= 31)
}

function isLoopback(hostname: string) {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1'
}

function getVideoModelCapability(requestedModel: string, hasReferences: boolean) {
  const trimmed = String(requestedModel || '').trim()
  const aliases = new Set(['grok-imagine-video-1-5-preview', 'grok-imagine-video', 'grok-imagine/text-to-video', 'grok-imagine/image-to-video'])
  if (trimmed === 'bytedance/seedance-2') {
    return {
      model: trimmed, mode: hasReferences ? 'image-to-video' as const : 'text-to-video' as const,
      imageReferences: hasReferences, maxImageReferences: 4, nativeAudioInput: false,
      outputMayContainGeneratedAudio: true, minDuration: 5, maxDuration: 60,
      aspectRatios: ['9:16', '16:9', '1:1'], resolutions: ['480p', '720p'] as Array<'480p'|'720p'>,
      creditsPerSecond: { '480p': 19, '720p': 41 }, finalAudioStrategy: 'provider_audio' as const,
    }
  }
  if (!aliases.has(trimmed)) throw new Error(`Unsupported video model capability: ${trimmed || 'empty'}`)
  const imageMode = hasReferences
  return {
    model: imageMode ? 'grok-imagine/image-to-video' : 'grok-imagine/text-to-video',
    mode: imageMode ? 'image-to-video' as const : 'text-to-video' as const,
    imageReferences: imageMode,
    maxImageReferences: imageMode ? 1 : 0,
    nativeAudioInput: false,
    outputMayContainGeneratedAudio: true,
    minDuration: 6,
    maxDuration: 30,
    aspectRatios: ['9:16', '16:9', '1:1'],
    resolutions: ['480p', '720p'] as Array<'480p' | '720p'>,
    creditsPerSecond: { '480p': 1.6, '720p': 3 },
    finalAudioStrategy: 'provider_audio' as const,
  }
}
