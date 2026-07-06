import { execSync } from 'child_process'
import { existsSync } from 'fs'
import { join } from 'path'
import { getConfig } from './config'

export interface AudioDurationResult {
  duration: number // in seconds
  format?: string
  bitrate?: number
}

export interface FitAudioResult {
  assetId: string
  path: string
  url: string
  originalDuration: number
  fittedDuration: number
  speedFactor: number
  needsReview: boolean
  reviewReason?: string
}

export async function getAudioDuration(filePath: string): Promise<AudioDurationResult> {
  const config = getConfig()
  const ffprobePath = config.ffprobePath || 'ffprobe'

  if (!existsSync(filePath)) {
    throw new Error(`Audio file not found: ${filePath}`)
  }

  try {
    const cmd = `${ffprobePath} -v quiet -print_format json -show_format "${filePath}"`
    const output = execSync(cmd, { encoding: 'utf-8' })
    const data = JSON.parse(output)

    const duration = parseFloat(data.format?.duration || '0')
    const format = data.format?.format_name
    const bitrate = parseInt(data.format?.bit_rate || '0', 10)

    return { duration, format, bitrate }
  } catch (error: any) {
    throw new Error(`Failed to get audio duration: ${error.message}`)
  }
}

export function calculateSpeedFactor(currentDuration: number, targetDuration: number): number {
  if (targetDuration <= 0) {
    throw new Error('Target duration must be positive')
  }
  return currentDuration / targetDuration
}

export function needsReview(speedFactor: number): { required: boolean; reason?: string } {
  if (speedFactor < 0.8) {
    return {
      required: true,
      reason: `Speed factor ${speedFactor.toFixed(2)} is too slow (< 0.8). Audio will sound unnaturally slow.`,
    }
  }
  if (speedFactor > 1.5) {
    return {
      required: true,
      reason: `Speed factor ${speedFactor.toFixed(2)} is too fast (> 1.5). Audio will sound unnaturally fast.`,
    }
  }
  return { required: false }
}

export function buildAtempoFilter(speedFactor: number): string {
  // atempo filter only supports 0.5–2.0 range
  // Chain multiple filters if needed
  if (speedFactor >= 0.5 && speedFactor <= 2.0) {
    return `atempo=${speedFactor}`
  }

  const filters: string[] = []
  let remaining = speedFactor

  if (remaining > 2.0) {
    while (remaining > 2.0) {
      filters.push('atempo=2.0')
      remaining /= 2.0
    }
    filters.push(`atempo=${remaining}`)
  } else if (remaining < 0.5) {
    while (remaining < 0.5) {
      filters.push('atempo=0.5')
      remaining /= 0.5
    }
    filters.push(`atempo=${remaining}`)
  }

  return filters.join(',')
}

export async function fitAudioDuration(
  inputPath: string,
  targetDuration: number,
  projectId: string
): Promise<FitAudioResult> {
  const config = getConfig()
  const ffmpegPath = config.ffmpegPath || 'ffmpeg'

  if (!existsSync(inputPath)) {
    throw new Error(`Audio file not found: ${inputPath}`)
  }

  // Get current duration
  const { duration: currentDuration } = await getAudioDuration(inputPath)
  const speedFactor = calculateSpeedFactor(currentDuration, targetDuration)
  const review = needsReview(speedFactor)

  // Build output path
  const outputFilename = `fitted_${Date.now()}.mp3`
  const outputDir = join(process.cwd(), 'storage', 'media', projectId)
  const outputPath = join(outputDir, outputFilename)

  // Ensure output directory exists
  const { mkdirSync } = await import('fs')
  if (!existsSync(outputDir)) {
    mkdirSync(outputDir, { recursive: true })
  }

  // Build ffmpeg command
  const atempoFilter = buildAtempoFilter(speedFactor)
  const cmd = `${ffmpegPath} -i "${inputPath}" -filter:a "${atempoFilter}" -y "${outputPath}"`

  try {
    execSync(cmd, { encoding: 'utf-8', stdio: 'pipe' })
  } catch (error: any) {
    throw new Error(`FFmpeg failed: ${error.message}`)
  }

  // Get fitted duration
  const { duration: fittedDuration } = await getAudioDuration(outputPath)

  // Return result
  const relativePath = `${projectId}/${outputFilename}`
  return {
    assetId: '', // Will be set by caller
    path: relativePath,
    url: `/api/media/${relativePath}`,
    originalDuration: currentDuration,
    fittedDuration,
    speedFactor,
    needsReview: review.required,
    reviewReason: review.reason,
  }
}
