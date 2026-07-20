export type PipelineStatus = 'blocked' | 'ready' | 'generating' | 'needs_review' | 'approved'

export const STAGE_DEPENDENCIES: Record<string, readonly string[]> = {
  identity: ['assets'],
  scene: ['character', 'product', 'environment'],
  storyboard: ['scene'],
  audio: ['storyboard'],
  video: ['audio'],
  publish: ['video'],
}

export function missingDependencies(required: readonly string[], active: Iterable<string>) {
  const approved = new Set(active)
  return required.filter(stage => !approved.has(stage))
}

export function resolvePipelineStatus(input: { approved: boolean; ready: boolean; pendingStatus?: string | null }): PipelineStatus {
  if (input.approved) return 'approved'
  if (input.pendingStatus === 'needs_review') return 'needs_review'
  if (input.pendingStatus) return 'generating'
  return input.ready ? 'ready' : 'blocked'
}
