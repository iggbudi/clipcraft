import { createHash } from 'crypto'
import { execFile as execFileCallback } from 'child_process'
import { mkdtemp, readFile, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { promisify } from 'util'
import { getConfig } from './config'
import {
  AUDIO_CORRELATION_THRESHOLD,
  FITTED_AUDIO_TRANSFORM,
  MEDIA_DURATION_TOLERANCE_SECONDS,
  buildAudioFingerprint,
  buildFittedAudioMuxArgs,
  maxFingerprintCorrelation,
  assertAudioCorrelation,
} from './video-audio-policy'

const execFile = promisify(execFileCallback) as any

export interface MediaProbe {
  duration: number
  videoDuration: number | null
  audioDuration: number | null
  hasVideo: boolean
  hasAudio: boolean
}

export interface AudioMuxVerification {
  verified: true
  strategy: 'mux_fitted_audio'
  sourceAudioChecksum: string
  sourceAudioFingerprint: string
  finalAudioChecksum: string
  finalAudioFingerprint: string
  finalVideoChecksum: string
  correlation: number
  threshold: number
  targetDuration: number
  providerVideoDuration: number
  sourceAudioDuration: number
  finalVideoDuration: number
  finalAudioDuration: number
  transform: typeof FITTED_AUDIO_TRANSFORM
}

export async function muxAndVerifyFittedAudio(params: {
  providerVideo: Buffer
  fittedAudioPath: string
  targetDuration: number
}) {
  if (!Number.isFinite(params.targetDuration) || params.targetDuration <= 0 || params.targetDuration > 60) {
    throw new Error('Invalid target duration for fitted audio mux')
  }
  const config = getConfig()
  const directory = await mkdtemp(join(tmpdir(), 'clipcraft-video-audio-'))
  const providerPath = join(directory, 'provider.mp4')
  const outputPath = join(directory, 'final.mp4')
  try {
    await writeFile(providerPath, params.providerVideo)
    const [providerProbe, sourceProbe, sourceBytes] = await Promise.all([
      probeMedia(providerPath),
      probeMedia(params.fittedAudioPath),
      readFile(params.fittedAudioPath),
    ])
    assertDuration('Video provider', providerProbe.videoDuration ?? providerProbe.duration, params.targetDuration)
    if (!sourceProbe.hasAudio) throw new Error('Fitted audio approved tidak memiliki audio stream')
    assertDuration('Fitted audio approved', sourceProbe.audioDuration ?? sourceProbe.duration, params.targetDuration)

    const args = buildFittedAudioMuxArgs(providerPath, params.fittedAudioPath, outputPath, params.targetDuration)
    await execFile(config.ffmpegPath || 'ffmpeg', args, {
      windowsHide: true,
      timeout: 15 * 60 * 1000,
      maxBuffer: 16 * 1024 * 1024,
    })

    const [finalBytes, finalProbe, sourcePcm, finalPcm] = await Promise.all([
      readFile(outputPath),
      probeMedia(outputPath),
      extractPcm(params.fittedAudioPath),
      extractPcm(outputPath),
    ])
    if (!finalProbe.hasVideo || !finalProbe.hasAudio) throw new Error('Video final tidak memiliki video dan audio stream lengkap')
    assertDuration('Video final', finalProbe.videoDuration ?? finalProbe.duration, params.targetDuration)
    assertDuration('Audio final', finalProbe.audioDuration ?? finalProbe.duration, params.targetDuration)

    const sourceFingerprint = buildAudioFingerprint(sourcePcm)
    const finalFingerprint = buildAudioFingerprint(finalPcm)
    const correlation = maxFingerprintCorrelation(sourceFingerprint.values, finalFingerprint.values, 2)
    assertAudioCorrelation(correlation)

    const verification: AudioMuxVerification = {
      verified: true,
      strategy: 'mux_fitted_audio',
      sourceAudioChecksum: sha256(sourceBytes),
      sourceAudioFingerprint: sourceFingerprint.hash,
      finalAudioChecksum: sha256(finalPcm),
      finalAudioFingerprint: finalFingerprint.hash,
      finalVideoChecksum: sha256(finalBytes),
      correlation,
      threshold: AUDIO_CORRELATION_THRESHOLD,
      targetDuration: params.targetDuration,
      providerVideoDuration: providerProbe.videoDuration ?? providerProbe.duration,
      sourceAudioDuration: sourceProbe.audioDuration ?? sourceProbe.duration,
      finalVideoDuration: finalProbe.videoDuration ?? finalProbe.duration,
      finalAudioDuration: finalProbe.audioDuration ?? finalProbe.duration,
      transform: FITTED_AUDIO_TRANSFORM,
    }
    return { buffer: finalBytes, verification }
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

export async function probeMedia(filePath: string): Promise<MediaProbe> {
  const config = getConfig()
  const { stdout } = await execFile(config.ffprobePath || 'ffprobe', [
    '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', filePath,
  ], { encoding: 'utf8', windowsHide: true, timeout: 60_000, maxBuffer: 4 * 1024 * 1024 })
  const data = JSON.parse(String(stdout || '{}'))
  const streams = Array.isArray(data.streams) ? data.streams : []
  const video = streams.find((stream: any) => stream.codec_type === 'video')
  const audio = streams.find((stream: any) => stream.codec_type === 'audio')
  return {
    duration: finiteDuration(data.format?.duration),
    videoDuration: video ? finiteDuration(video.duration || data.format?.duration) : null,
    audioDuration: audio ? finiteDuration(audio.duration || data.format?.duration) : null,
    hasVideo: Boolean(video),
    hasAudio: Boolean(audio),
  }
}

async function extractPcm(filePath: string): Promise<Buffer> {
  const config = getConfig()
  const { stdout } = await execFile(config.ffmpegPath || 'ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-i', filePath,
    '-map', '0:a:0', '-ac', '1', '-ar', '8000', '-f', 's16le', 'pipe:1',
  ], { encoding: 'buffer', windowsHide: true, timeout: 2 * 60 * 1000, maxBuffer: 16 * 1024 * 1024 })
  return Buffer.from(stdout)
}

function assertDuration(label: string, actual: number, target: number) {
  if (!Number.isFinite(actual) || Math.abs(actual - target) > MEDIA_DURATION_TOLERANCE_SECONDS) {
    throw new Error(`${label} duration ${actual.toFixed(3)}s tidak sesuai target ${target.toFixed(3)}s`)
  }
}

function finiteDuration(value: unknown) {
  const duration = Number(value)
  return Number.isFinite(duration) && duration >= 0 ? duration : 0
}

function sha256(value: Uint8Array) {
  return createHash('sha256').update(value).digest('hex')
}
