import { execFileSync } from 'child_process'
import { existsSync, mkdirSync, statSync, writeFileSync } from 'fs'
import { dirname } from 'path'
import { getConfig } from './config'
import { normalizeSubtitleCues, toAss } from './subtitle-cues'

const SIZE: Record<string, [number, number]> = { '9:16': [1080, 1920], '1:1': [1080, 1080], '16:9': [1920, 1080] }
export function filterPath(path: string) { return path.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'") }
function filterText(text: string) { return text.replace(/\\N/g, ' ').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/:/g, '\\:').replace(/%/g, '\\%').replace(/[\r\n]+/g, ' ').slice(0, 500) }

export function resolveRenderFont() {
  const candidates = [
    process.env.FFMPEG_FONT_PATH,
    'C:\\Windows\\Fonts\\segoeui.ttf',
    'C:\\Windows\\Fonts\\arial.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    '/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf',
    '/System/Library/Fonts/Supplemental/Arial.ttf',
  ].filter(Boolean) as string[]
  return candidates.find(path => existsSync(path)) || ''
}

function drawTextFilter(text: string, fontPath: string, options: string) {
  return `drawtext=fontfile='${filterPath(fontPath)}':text='${filterText(text)}':${options}`
}

export function renderPublishVideo(inputPath: string, outputPath: string, config: any) {
  if (!existsSync(inputPath)) throw new Error('Source video file is missing')
  const [width, height] = SIZE[String(config.preset)] || SIZE['9:16']!
  mkdirSync(dirname(outputPath), { recursive: true })
  const args = ['-y', '-i', inputPath]
  if (config.logoPath) args.push('-i', config.logoPath)
  let chain = `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:black`
  const subtitleCues = normalizeSubtitleCues(config.subtitleCues)
  const burnCallouts = Boolean(config.burnCallouts)
  const hasTextOverlay = Boolean((config.burnSubtitles && subtitleCues.length) || (burnCallouts && (config.cta || config.endCardText)))
  const fontPath = hasTextOverlay ? resolveRenderFont() : ''
  if (hasTextOverlay && !fontPath) throw new Error('Font render tidak tersedia. Atur FFMPEG_FONT_PATH ke file TTF/OTF yang valid.')
  let subtitlePath: string | null = null
  if (config.burnSubtitles && subtitleCues.length) {
    const resolvedSubtitlePath = String(config.subtitleAssPath || `${outputPath}.ass`)
    subtitlePath = resolvedSubtitlePath
    writeFileSync(resolvedSubtitlePath, toAss(subtitleCues, String(config.preset)), 'utf8')
    for (const cue of subtitleCues) {
      const start = (cue.startMs / 1000).toFixed(3)
      const end = (cue.endMs / 1000).toFixed(3)
      chain += `,${drawTextFilter(cue.text, fontPath, `fontcolor=white:fontsize=42:box=1:boxcolor=black@0.72:boxborderw=14:x=(w-text_w)/2:y=h-text_h-170:enable='between(t,${start},${end})'`)}`
    }
  }
  if (burnCallouts && config.cta) chain += `,${drawTextFilter(config.cta, fontPath, 'fontcolor=white:fontsize=38:box=1:boxcolor=black@0.65:boxborderw=18:x=(w-text_w)/2:y=90')}`
  if (burnCallouts && config.endCardText) chain += `,${drawTextFilter(config.endCardText, fontPath, 'fontcolor=white:fontsize=44:box=1:boxcolor=black@0.7:boxborderw=20:x=(w-text_w)/2:y=190')}`
  if (config.logoPath) {
    args.push('-filter_complex', `[0:v:0]${chain}[base];[1:v:0]scale=${Math.round(width * 0.16)}:-1[logo];[base][logo]overlay=W-w-${Math.round(width * 0.04)}:${Math.round(height * 0.035)}[v]`, '-map', '[v]', '-map', '0:a?')
  } else args.push('-map', '0:v:0', '-map', '0:a?', '-vf', chain)
  args.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-c:a', 'aac', '-movflags', '+faststart', outputPath)
  const ffmpeg = getConfig().ffmpegPath || 'ffmpeg'
  execFileSync(ffmpeg, args, { stdio: 'pipe', timeout: 15 * 60 * 1000, windowsHide: true })
  const coverPath = `${outputPath}.cover.jpg`
  const coverInput = config.coverPath || outputPath
  const coverArgs = config.coverPath ? ['-y', '-i', coverInput, '-frames:v', '1', '-vf', `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:black`, coverPath] : ['-y', '-ss', '00:00:00.500', '-i', coverInput, '-frames:v', '1', '-q:v', '2', coverPath]
  execFileSync(ffmpeg, coverArgs, { stdio: 'pipe', timeout: 2 * 60 * 1000, windowsHide: true })
  return { size: statSync(outputPath).size, width, height, coverPath, coverSize: statSync(coverPath).size, subtitlePath, subtitleCueCount: subtitleCues.length }
}
