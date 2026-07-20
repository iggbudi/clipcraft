export type SupportedAspectRatio = '9:16' | '16:9' | '1:1'

export interface MediaDimensions {
  width: number
  height: number
  displayWidth: number
  displayHeight: number
}

const TARGET_RATIOS: Record<SupportedAspectRatio, number> = { '9:16': 9 / 16, '16:9': 16 / 9, '1:1': 1 }

export function isSupportedAspectRatio(value: unknown): value is SupportedAspectRatio {
  return value === '9:16' || value === '16:9' || value === '1:1'
}

export function aspectRatioMatches(value: Pick<MediaDimensions, 'displayWidth' | 'displayHeight'>, expected: SupportedAspectRatio, tolerance = 0.03) {
  if (value.displayWidth <= 0 || value.displayHeight <= 0) return false
  const actual = value.displayWidth / value.displayHeight
  return Math.abs(actual - TARGET_RATIOS[expected]) / TARGET_RATIOS[expected] <= tolerance
}

export function readImageDimensions(bytes: Uint8Array): MediaDimensions | null {
  const buffer = Buffer.from(bytes)
  if (buffer.length >= 24 && buffer.subarray(1, 4).toString('ascii') === 'PNG') return dimensions(buffer.readUInt32BE(16), buffer.readUInt32BE(20))
  if (buffer.length >= 10 && buffer.subarray(0, 2).equals(Buffer.from([0xff, 0xd8]))) {
    let offset = 2
    while (offset + 9 < buffer.length) {
      if (buffer[offset] !== 0xff) { offset++; continue }
      const marker = buffer[offset + 1]!
      if (marker === 0xd8 || marker === 0xd9) { offset += 2; continue }
      const length = buffer.readUInt16BE(offset + 2)
      if (length < 2 || offset + 2 + length > buffer.length) break
      if (marker >= 0xc0 && marker <= 0xc3) return dimensions(buffer.readUInt16BE(offset + 7), buffer.readUInt16BE(offset + 5))
      offset += 2 + length
    }
  }
  if (buffer.length >= 30 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP' && buffer.subarray(12, 16).toString('ascii') === 'VP8X') {
    return dimensions(1 + buffer.readUIntLE(24, 3), 1 + buffer.readUIntLE(27, 3))
  }
  return null
}

export function readMp4Dimensions(bytes: Uint8Array): MediaDimensions | null {
  const buffer = Buffer.from(bytes)
  for (const codec of ['avc1', 'hvc1', 'hev1', 'vp09', 'av01']) {
    let offset = 0
    while ((offset = buffer.indexOf(codec, offset, 'ascii')) >= 0) {
      if (offset + 32 <= buffer.length) {
        const result = dimensions(buffer.readUInt16BE(offset + 28), buffer.readUInt16BE(offset + 30))
        if (result) return result
      }
      offset += 4
    }
  }
  return null
}

export function formatDimensions(value: Pick<MediaDimensions, 'displayWidth' | 'displayHeight'>) {
  return `${value.displayWidth}×${value.displayHeight}`
}

function dimensions(width: number, height: number): MediaDimensions | null {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0 || width > 16_384 || height > 16_384) return null
  return { width, height, displayWidth: width, displayHeight: height }
}
