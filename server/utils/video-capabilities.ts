export interface VideoModelCapability {
  model: string
  mode: 'text-to-video' | 'image-to-video'
  imageReferences: boolean
  maxImageReferences: number
  nativeAudioInput: boolean
  outputMayContainGeneratedAudio: boolean
  minDuration: number
  maxDuration: number
  aspectRatios: string[]
  resolutions: Array<'480p' | '720p'>
  creditsPerSecond: Record<'480p' | '720p', number>
  aspectRatioTolerance: Record<'480p' | '720p', number>
  finalAudioStrategy: 'mux_fitted_audio' | 'provider_audio'
}

const GROK_BASE = {
  nativeAudioInput: false,
  outputMayContainGeneratedAudio: true,
  minDuration: 6,
  maxDuration: 30,
  aspectRatios: ['9:16', '16:9', '1:1'],
  resolutions: ['480p', '720p'] as Array<'480p' | '720p'>,
  creditsPerSecond: { '480p': 1.6, '720p': 3 },
  aspectRatioTolerance: { '480p': 0.04, '720p': 0.03 },
  finalAudioStrategy: 'provider_audio' as const,
}

export const VIDEO_MODEL_CAPABILITIES: Record<string, VideoModelCapability> = {
  'grok-imagine/text-to-video': {
    ...GROK_BASE,
    model: 'grok-imagine/text-to-video',
    mode: 'text-to-video',
    imageReferences: false,
    maxImageReferences: 0,
  },
  'grok-imagine/image-to-video': {
    ...GROK_BASE,
    model: 'grok-imagine/image-to-video',
    mode: 'image-to-video',
    imageReferences: true,
    maxImageReferences: 1,
  },
  'bytedance/seedance-2': {
    nativeAudioInput: false,
    outputMayContainGeneratedAudio: true,
    minDuration: 5,
    maxDuration: 60,
    aspectRatios: ['9:16', '16:9', '1:1'],
    resolutions: ['480p', '720p'],
    creditsPerSecond: { '480p': 19, '720p': 41 },
    aspectRatioTolerance: { '480p': 0.03, '720p': 0.03 },
    finalAudioStrategy: 'provider_audio',
    model: 'bytedance/seedance-2',
    mode: 'image-to-video',
    imageReferences: true,
    maxImageReferences: 4,
  },
}

export function getVideoModelCapability(model: string, hasReferences: boolean): VideoModelCapability {
  const normalized = normalizeModel(model, hasReferences)
  const capability = VIDEO_MODEL_CAPABILITIES[normalized]
  if (!capability) throw new Error(`Unsupported video model capability: ${normalized || 'empty'}`)
  return capability
}

function normalizeModel(model: string, hasReferences: boolean) {
  const trimmed = String(model || '').trim()
  if (trimmed === 'grok-imagine-video-1-5-preview' || trimmed === 'grok-imagine-video') return hasReferences ? 'grok-imagine/image-to-video' : 'grok-imagine/text-to-video'
  if (trimmed === 'grok-imagine/text-to-video' && hasReferences) return 'grok-imagine/image-to-video'
  if (trimmed === 'grok-imagine/image-to-video' && !hasReferences) return 'grok-imagine/text-to-video'
  return trimmed
}
