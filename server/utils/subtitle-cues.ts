export interface SubtitleCue {
  id: string
  startMs: number
  endMs: number
  text: string
}

export interface SubtitleIssue {
  key: string
  cueId?: string
  message: string
}

const MAX_WORDS = 7
const MAX_LINE_CHARS = 36
const MAX_CUE_CHARS = 68
const MAX_CPS = 17
const MIN_DURATION_MS = 1_000
const MAX_DURATION_MS = 4_000

export function prepareEstimatedSubtitleCues(text: string, durationSeconds: number) {
  const durationMs = Math.round(Number(durationSeconds) * 1000)
  if (!Number.isFinite(durationMs) || durationMs < 1_000) throw new Error('Durasi video tidak valid untuk subtitle.')
  const chunks = segmentSubtitleText(text)
  if (!chunks.length) return { cues: [] as SubtitleCue[], timingSource: 'estimated_project_duration' as const, issues: [] as SubtitleIssue[] }
  const readable = durationMs - 400
  const required = chunks.map(chunk => Math.max(MIN_DURATION_MS, Math.ceil(visibleLength(chunk) / MAX_CPS * 1000)))
  if (required.reduce((sum, value) => sum + value, 0) > readable) {
    throw new Error('Teks subtitle terlalu panjang untuk durasi video pada batas baca 17 karakter/detik.')
  }
  const weights = chunks.map(chunk => Math.max(1, visibleLength(chunk)))
  const totalWeight = weights.reduce((sum, value) => sum + value, 0)
  const extra = readable - required.reduce((sum, value) => sum + value, 0)
  const durations = required.map((minimum, index) => Math.min(MAX_DURATION_MS, minimum + Math.floor(extra * weights[index]! / totalWeight)))
  let cursor = 200
  const cues = chunks.map((text, index) => {
    const remainingAfter = durations.slice(index + 1).reduce((sum, value) => sum + value, 0)
    const endMs = Math.min(durationMs - 200 - remainingAfter, cursor + durations[index]!)
    const cue = { id: `cue-${index + 1}`, startMs: cursor, endMs, text }
    cursor = endMs
    return cue
  })
  return { cues, timingSource: 'estimated_project_duration' as const, issues: validateSubtitleCues(cues, durationSeconds) }
}

export function segmentSubtitleText(value: string) {
  const normalized = sanitizeSubtitleText(value).replace(/\s+/g, ' ').trim()
  if (!normalized) return []
  const sentences = normalized.match(/[^.!?…]+[.!?…]?/gu) || [normalized]
  const chunks: string[] = []
  for (const sentence of sentences) {
    const tokens = protectTitlePhrases(sentence.trim())
    let current: string[] = []
    for (const token of tokens) {
      const candidate = [...current, token].join(' ')
      if (current.length && (current.length >= MAX_WORDS || visibleLength(candidate) > MAX_CUE_CHARS)) {
        chunks.push(wrapSubtitle(current.join(' ')))
        current = [token]
      } else current.push(token)
    }
    if (current.length) chunks.push(wrapSubtitle(current.join(' ')))
  }
  return chunks.filter(Boolean)
}

export function validateSubtitleCues(cues: SubtitleCue[], durationSeconds: number, options: { burnSubtitles?: boolean; cta?: string } = {}) {
  const issues: SubtitleIssue[] = []
  const durationMs = Math.round(Number(durationSeconds) * 1000)
  if (options.burnSubtitles && !cues.length) issues.push({ key: 'subtitle_required', message: 'Burned-in subtitle aktif tetapi cue subtitle kosong.' })
  let previousEnd = 0
  for (const raw of cues) {
    const cue = normalizeCue(raw)
    if (!cue.id || cue.startMs < 0 || cue.endMs <= cue.startMs) issues.push({ key: 'invalid_subtitle_timing', cueId: cue.id, message: `Timing ${cue.id || 'cue'} tidak valid.` })
    if (cue.startMs < previousEnd) issues.push({ key: 'subtitle_overlap', cueId: cue.id, message: `${cue.id} overlap dengan cue sebelumnya.` })
    if (cue.endMs > durationMs) issues.push({ key: 'subtitle_out_of_range', cueId: cue.id, message: `${cue.id} melewati durasi video.` })
    const cueDuration = cue.endMs - cue.startMs
    if (cueDuration < MIN_DURATION_MS) issues.push({ key: 'subtitle_too_brief', cueId: cue.id, message: `${cue.id} tampil kurang dari 1 detik.` })
    if (cueDuration > MAX_DURATION_MS) issues.push({ key: 'subtitle_too_long', cueId: cue.id, message: `${cue.id} tampil lebih dari 4 detik.` })
    const lines = cue.text.split(/\\N|\n/)
    if (lines.length > 2 || lines.some(line => visibleLength(line) > MAX_LINE_CHARS)) issues.push({ key: 'subtitle_line_overflow', cueId: cue.id, message: `${cue.id} melebihi dua baris atau 36 karakter per baris.` })
    const cps = cueDuration > 0 ? visibleLength(cue.text) / (cueDuration / 1000) : Infinity
    if (cps > MAX_CPS) issues.push({ key: 'subtitle_reading_speed', cueId: cue.id, message: `${cue.id} terlalu cepat dibaca (${cps.toFixed(1)} karakter/detik).` })
    if (!cue.text.trim()) issues.push({ key: 'subtitle_empty', cueId: cue.id, message: `${cue.id} tidak memiliki teks.` })
    previousEnd = Math.max(previousEnd, cue.endMs)
  }
  return issues
}

export function normalizeSubtitleCues(value: unknown): SubtitleCue[] {
  if (!Array.isArray(value)) return []
  return value.slice(0, 200).map((raw: any, index) => normalizeCue({ ...raw, id: String(raw?.id || `cue-${index + 1}`) }))
}

export function toSrt(cues: SubtitleCue[]) {
  return cues.map((cue, index) => `${index + 1}\n${srtTime(cue.startMs)} --> ${srtTime(cue.endMs)}\n${cue.text.replace(/\\N/g, '\n')}\n`).join('\n')
}

export function toWebVtt(cues: SubtitleCue[]) {
  return `WEBVTT\n\n${cues.map(cue => `${vttTime(cue.startMs)} --> ${vttTime(cue.endMs)}\n${cue.text.replace(/\\N/g, '\n')}\n`).join('\n')}`
}

export function toAss(cues: SubtitleCue[], preset: string) {
  const [width, height] = preset === '16:9' ? [1920, 1080] : preset === '1:1' ? [1080, 1080] : [1080, 1920]
  const fontSize = preset === '9:16' ? 58 : 48
  const marginV = preset === '9:16' ? 270 : 100
  const events = cues.map(cue => `Dialogue: 0,${assTime(cue.startMs)},${assTime(cue.endMs)},Default,,0,0,0,,${escapeAss(cue.text)}`).join('\n')
  return `[Script Info]\nScriptType: v4.00+\nPlayResX: ${width}\nPlayResY: ${height}\nWrapStyle: 2\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Default,Arial,${fontSize},&H00FFFFFF,&H000000FF,&H00000000,&H78000000,0,0,0,0,100,100,0,0,3,2,0,2,70,70,${marginV},1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n${events}\n`
}

function sanitizeSubtitleText(value: string) { return String(value || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/[<>]/g, '') }
function normalizeCue(raw: any): SubtitleCue { return { id: String(raw?.id || '').slice(0, 80), startMs: Math.round(Number(raw?.startMs) || 0), endMs: Math.round(Number(raw?.endMs) || 0), text: sanitizeSubtitleText(String(raw?.text || '')).trim().replace(/\n/g, '\\N').slice(0, 160) } }
function visibleLength(value: string) { return value.replace(/\\N/g, ' ').trim().length }
function protectTitlePhrases(sentence: string) {
  const words = sentence.split(/\s+/).filter(Boolean)
  const result: string[] = []
  for (let i = 0; i < words.length;) {
    const phrase: string[] = []
    while (i < words.length && phrase.length < 4 && /^[A-Z][\p{L}\p{N}-]*[,.!?…]?$/u.test(words[i]!)) phrase.push(words[i++]!)
    if (phrase.length >= 2) result.push(phrase.join('\u00a0'))
    else { if (phrase.length) result.push(phrase[0]!); else result.push(words[i++]!) }
  }
  return result
}
function wrapSubtitle(text: string) {
  if (visibleLength(text) <= MAX_LINE_CHARS) return text.replace(/\u00a0/g, ' ')
  const words = text.split(' '); let best = 1; let delta = Infinity
  for (let i = 1; i < words.length; i++) { const left = words.slice(0, i).join(' '); const right = words.slice(i).join(' '); if (left.length <= MAX_LINE_CHARS && right.length <= MAX_LINE_CHARS && Math.abs(left.length - right.length) < delta) { best = i; delta = Math.abs(left.length - right.length) } }
  return `${words.slice(0, best).join(' ')}\\N${words.slice(best).join(' ')}`.replace(/\u00a0/g, ' ')
}
function srtTime(ms: number) { const h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000),s=Math.floor(ms%60000/1000),x=ms%1000;return `${pad(h)}:${pad(m)}:${pad(s)},${String(x).padStart(3,'0')}` }
function vttTime(ms: number) { return srtTime(ms).replace(',', '.') }
function assTime(ms: number) { const h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000),s=Math.floor(ms%60000/1000),x=Math.floor(ms%1000/10);return `${h}:${pad(m)}:${pad(s)}.${pad(x)}` }
function pad(value: number) { return String(value).padStart(2, '0') }
function escapeAss(value: string) { return value.replace(/[{}]/g, '').replace(/\n/g, '\\N') }
