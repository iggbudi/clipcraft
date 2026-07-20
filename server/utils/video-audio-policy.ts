import { createHash } from 'crypto'

export const AUDIO_CORRELATION_THRESHOLD = 0.90
export const MEDIA_DURATION_TOLERANCE_SECONDS = 0.6
export const FITTED_AUDIO_TRANSFORM = {
  filter: 'loudnorm=I=-16:LRA=11:TP=-1.5',
  codec: 'aac',
  bitrate: '192k',
  sampleRate: 48_000,
  channels: 2,
} as const

export function buildFittedAudioMuxArgs(videoPath: string, audioPath: string, outputPath: string, targetDuration: number) {
  return [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-i', videoPath, '-i', audioPath,
    '-map', '0:v:0', '-map', '1:a:0',
    '-c:v', 'copy',
    '-af', FITTED_AUDIO_TRANSFORM.filter,
    '-c:a', FITTED_AUDIO_TRANSFORM.codec,
    '-b:a', FITTED_AUDIO_TRANSFORM.bitrate,
    '-ar', String(FITTED_AUDIO_TRANSFORM.sampleRate),
    '-ac', String(FITTED_AUDIO_TRANSFORM.channels),
    '-t', Number(targetDuration.toFixed(3)).toString(),
    '-movflags', '+faststart',
    outputPath,
  ]
}

export function buildAudioFingerprint(pcm: Uint8Array, windowSamples = 800) {
  const buffer = Buffer.from(pcm)
  const sampleCount = Math.floor(buffer.length / 2)
  const values: number[] = []
  for (let start = 0; start < sampleCount; start += windowSamples) {
    const end = Math.min(sampleCount, start + windowSamples)
    let sumSquares = 0
    for (let index = start; index < end; index++) {
      const sample = buffer.readInt16LE(index * 2) / 32768
      sumSquares += sample * sample
    }
    values.push(Math.sqrt(sumSquares / Math.max(1, end - start)))
  }
  const peak = Math.max(...values, 1e-9)
  const normalized = values.map(value => value / peak)
  const quantized = Buffer.from(normalized.map(value => Math.max(0, Math.min(255, Math.round(value * 255)))))
  return { values: normalized, hash: createHash('sha256').update(quantized).digest('hex') }
}

export function maxFingerprintCorrelation(source: number[], output: number[], maxLag: number) {
  let best = -1
  for (let lag = -maxLag; lag <= maxLag; lag++) {
    const left: number[] = []
    const right: number[] = []
    for (let index = 0; index < source.length; index++) {
      const outputIndex = index + lag
      if (outputIndex >= 0 && outputIndex < output.length) {
        left.push(source[index]!)
        right.push(output[outputIndex]!)
      }
    }
    if (left.length >= 3) best = Math.max(best, pearson(left, right))
  }
  return best
}

export function assertAudioCorrelation(correlation: number) {
  if (!Number.isFinite(correlation) || correlation < AUDIO_CORRELATION_THRESHOLD) {
    throw new Error(`Audio final gagal fingerprint verification: correlation ${correlation.toFixed(4)} < ${AUDIO_CORRELATION_THRESHOLD}`)
  }
  return correlation
}

function pearson(left: number[], right: number[]) {
  const leftMean = left.reduce((sum, value) => sum + value, 0) / left.length
  const rightMean = right.reduce((sum, value) => sum + value, 0) / right.length
  let numerator = 0
  let leftSquares = 0
  let rightSquares = 0
  for (let index = 0; index < left.length; index++) {
    const a = left[index]! - leftMean
    const b = right[index]! - rightMean
    numerator += a * b
    leftSquares += a * a
    rightSquares += b * b
  }
  const denominator = Math.sqrt(leftSquares * rightSquares)
  return denominator > 1e-12 ? numerator / denominator : 0
}
