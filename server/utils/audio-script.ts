const PERFORMANCE_TAG = /\[(?:excited|whisper|slow emphasis|fast|normal pace|warm|serious|pause(?:\s+\d+(?:\.\d+)?s)?|breath|question|emphasis)\]/gi

export function sanitizeTurboTtsScript(script: string): string {
  return script
    .replace(PERFORMANCE_TAG, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s+([,.!?;:])/g, '$1')
    .trim()
}

export function constrainAudioScript(script: string, targetDuration: number): string {
  const maxWords = Math.max(8, Math.floor(targetDuration * 2.25))
  const words = sanitizeTurboTtsScript(script).split(/\s+/).filter(Boolean)
  if (words.length <= maxWords) return words.join(' ')

  const shortened = words.slice(0, maxWords).join(' ').replace(/[,:;.!?]+$/, '')
  return `${shortened}.`
}

export function normalizeIndonesianPronunciation(script: string): string {
  return sanitizeTurboTtsScript(script)
    .replace(/\bUMKM\b/gi, 'usaha mikro, kecil, dan menengah')
}
