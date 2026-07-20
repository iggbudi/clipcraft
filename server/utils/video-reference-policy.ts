export const VIDEO_REFERENCE_ROLE_ORDER = ['character', 'product', 'environment', 'storyboard'] as const
export type VideoReferenceRole = typeof VIDEO_REFERENCE_ROLE_ORDER[number]

export interface VideoReferenceCandidate {
  id: string
  role: VideoReferenceRole
}

export interface VideoReferencePolicy {
  model: string
  strategy: 'prompt_only' | 'ordered_multi_reference'
  maxReferences: number
  sourceReferences: VideoReferenceCandidate[]
  selectedReferences: VideoReferenceCandidate[]
}

export function resolveVideoReferencePolicy(model: string, candidates: VideoReferenceCandidate[]): VideoReferencePolicy {
  const ordered = VIDEO_REFERENCE_ROLE_ORDER.map(role => candidates.find(candidate => candidate.role === role)).filter(Boolean) as VideoReferenceCandidate[]
  if (ordered.length !== VIDEO_REFERENCE_ROLE_ORDER.length) {
    const present = new Set(ordered.map(candidate => candidate.role))
    const missing = VIDEO_REFERENCE_ROLE_ORDER.filter(role => !present.has(role))
    throw new Error(`Missing active video reference roles: ${missing.join(', ')}`)
  }

  const normalizedModel = normalizeVideoReferenceModel(model, true)
  if (normalizedModel.startsWith('grok-imagine/')) {
    const storyboard = ordered.find(reference => reference.role === 'storyboard')!
    return {
      model: 'grok-imagine/image-to-video',
      strategy: 'ordered_multi_reference',
      maxReferences: 1,
      sourceReferences: ordered,
      selectedReferences: [storyboard],
    }
  }

  return {
    model: normalizedModel,
    strategy: 'ordered_multi_reference',
    maxReferences: 4,
    sourceReferences: ordered,
    selectedReferences: ordered.slice(0, 4),
  }
}

export function normalizeVideoReferenceModel(model: string, hasReferences: boolean) {
  const trimmed = String(model || '').trim()
  if (trimmed === 'grok-imagine-video-1-5-preview' || trimmed === 'grok-imagine-video') {
    return hasReferences ? 'grok-imagine/image-to-video' : 'grok-imagine/text-to-video'
  }
  if (trimmed === 'grok-imagine/text-to-video' && hasReferences) return 'grok-imagine/image-to-video'
  if (trimmed === 'grok-imagine/image-to-video' && !hasReferences) return 'grok-imagine/text-to-video'
  return trimmed
}

export function sameOrderedReferenceIds(left: string[], right: string[]) {
  return left.length === right.length && left.every((value, index) => value === right[index])
}
