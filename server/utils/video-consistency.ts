export type ConsistencyStage = 'project' | 'character' | 'product' | 'environment' | 'scene' | 'storyboard' | 'audio'

export interface VideoConsistencyIssue {
  key: string
  severity: 'warning'
  stage: ConsistencyStage
  dependencyStage?: ConsistencyStage
  message: string
  details?: Record<string, unknown>
}

export interface VideoConsistencyInput {
  projectDuration: number
  audioDuration?: number | null
  sceneTimeline?: unknown
  sceneText?: string
  characterText?: string
  productText?: string
  environmentText?: string
  storyboardText?: string
  trimDecision?: string | boolean | null
}

export interface ActiveVersionOverride {
  stage: string
  versionType: string
  versionId: string
}

interface TimelineRange { start: number; end: number }

const RANGE_PATTERN = /(\d+(?:[.,]\d+)?)\s*(?:-|\u2013|\u2014|to|sampai)\s*(\d+(?:[.,]\d+)?)\s*(?:s|sec|seconds?|detik)\b/gi
const TRIM_PATTERN = /\b(?:trim(?:med|ming)?|cut(?:ting)?|potong|dipotong|pangkas|dipangkas)\b/i
const EPSILON = 0.25

const ENVIRONMENT_GROUPS: Record<string, string[]> = {
  bedroom: ['bedroom', 'kamar tidur'],
  home_office: ['home office', 'home-office', 'ruang kerja', 'kantor rumah'],
  bathroom: ['bathroom', 'kamar mandi'],
  kitchen: ['kitchen', 'dapur'],
  living_room: ['living room', 'ruang tamu', 'ruang keluarga'],
  studio: ['studio'],
  outdoors: ['outdoor', 'outdoors', 'luar ruangan', 'taman', 'street', 'jalan'],
}

const WARDROBE_ITEMS: Record<string, string[]> = {
  tshirt: ['t-shirt', 'tshirt', 'tee', 'kaus', 'kaos'],
  shirt: ['shirt', 'kemeja'],
  blouse: ['blouse', 'blus'],
  dress: ['dress', 'gaun'],
  jacket: ['jacket', 'jaket'],
  hoodie: ['hoodie'],
  sweater: ['sweater', 'jumper'],
  jeans: ['jeans', 'denim pants', 'celana jeans'],
  trousers: ['trousers', 'pants', 'celana panjang'],
  skirt: ['skirt', 'rok'],
  hijab: ['hijab', 'jilbab'],
}

const COLORS: Record<string, string[]> = {
  black: ['black', 'hitam'], white: ['white', 'putih'], red: ['red', 'merah'], blue: ['blue', 'biru'],
  green: ['green', 'hijau'], yellow: ['yellow', 'kuning'], cream: ['cream', 'beige', 'krem'],
  brown: ['brown', 'cokelat', 'coklat'], gray: ['gray', 'grey', 'abu-abu', 'abu abu'],
  pink: ['pink', 'merah muda'], purple: ['purple', 'ungu'], orange: ['orange', 'oranye'],
}

const PRODUCT_FORMS: Record<string, string[]> = {
  bottle: ['bottle', 'botol'], box: ['box', 'kotak', 'packaging', 'kemasan'], tube: ['tube', 'tuba'],
  pouch: ['pouch', 'sachet'], jar: ['jar', 'toples'], can: ['can', 'kaleng'],
  mobile_app: ['mobile app', 'application interface', 'app interface', 'aplikasi', 'phone screen', 'layar ponsel', 'smartphone screen'],
  website: ['website', 'web app', 'web dashboard', 'dashboard web', 'dashboard interface', 'browser', 'desktop screen', 'layar desktop'],
}

const IDENTITY_GROUPS: Record<string, string[]> = {
  woman: ['woman', 'female', 'perempuan', 'wanita'], man: ['man', 'male', 'pria', 'laki-laki', 'laki laki'],
  long_hair: ['long hair', 'rambut panjang'], short_hair: ['short hair', 'rambut pendek'],
  black_hair: ['black hair', 'rambut hitam'], blonde_hair: ['blonde hair', 'blond hair', 'rambut pirang'],
  brown_hair: ['brown hair', 'rambut cokelat', 'rambut coklat'],
}

export function getVideoConsistencyIssues(input: VideoConsistencyInput): VideoConsistencyIssue[] {
  const issues: VideoConsistencyIssue[] = []
  const duration = Number(input.projectDuration)
  if (!Number.isFinite(duration) || duration <= 0) {
    return [warning('invalid_project_duration', 'project', 'Durasi project tidak valid untuk pemeriksaan consistency.')]
  }

  const explicitTrim = Boolean(input.trimDecision) || TRIM_PATTERN.test(`${input.sceneText || ''}\n${input.storyboardText || ''}`)
  const sceneRanges = parseTimelineRanges(input.sceneTimeline)
  if (input.sceneTimeline != null) {
    issues.push(...validateTimeline('scene', sceneRanges, duration, explicitTrim))
  }

  if (input.storyboardText) {
    const storyboardRanges = parseTimelineRanges(extractSection(input.storyboardText, 'SHOT SEQUENCE') || input.storyboardText)
    if (!storyboardRanges.length) {
      issues.push(warning('storyboard_timeline_missing', 'storyboard', 'Storyboard tidak memiliki rentang waktu shot yang dapat diverifikasi.'))
    } else {
      issues.push(...validateTimeline('storyboard', storyboardRanges, duration, explicitTrim))
    }
  }

  if (input.audioDuration != null && Number.isFinite(Number(input.audioDuration)) && Math.abs(Number(input.audioDuration) - duration) > EPSILON) {
    issues.push(warning(
      'audio_project_duration_mismatch',
      'audio',
      `Durasi audio ${formatSeconds(Number(input.audioDuration))} detik tidak sama dengan durasi project ${formatSeconds(duration)} detik.`,
      'project',
      { audioDuration: Number(input.audioDuration), projectDuration: duration },
    ))
  }

  const storyboardEnvironment = extractSection(input.storyboardText || '', 'ENVIRONMENT')
  const sceneEnvironment = input.sceneText || ''
  const approvedEnvironments = detectGroups(input.environmentText || '', ENVIRONMENT_GROUPS)
  const plannedEnvironments = detectGroups(`${storyboardEnvironment}\n${sceneEnvironment}`, ENVIRONMENT_GROUPS)
  if (approvedEnvironments.size && plannedEnvironments.size && disjoint(approvedEnvironments, plannedEnvironments)) {
    issues.push(warning(
      'environment_conflict', 'storyboard',
      `Environment scene/storyboard (${joinGroups(plannedEnvironments)}) bertentangan dengan environment approved (${joinGroups(approvedEnvironments)}).`,
      'environment', { approved: [...approvedEnvironments], planned: [...plannedEnvironments] },
    ))
  }

  const storyboardCharacter = extractSection(input.storyboardText || '', 'CHARACTER')
  if (input.characterText && storyboardCharacter) {
    const characterIdentity = detectGroups(input.characterText, IDENTITY_GROUPS)
    const storyboardIdentity = detectGroups(storyboardCharacter, IDENTITY_GROUPS)
    if (hasExclusiveIdentityConflict(characterIdentity, storyboardIdentity)) {
      issues.push(warning('character_identity_conflict', 'storyboard', 'Identitas talent pada storyboard bertentangan dengan character sheet approved.', 'character'))
    }

    const approvedWardrobe = wardrobeSignature(input.characterText)
    const plannedWardrobe = wardrobeSignature(storyboardCharacter)
    if (
      (approvedWardrobe.items.size && plannedWardrobe.items.size && disjoint(approvedWardrobe.items, plannedWardrobe.items)) ||
      (approvedWardrobe.colors.size && plannedWardrobe.colors.size && disjoint(approvedWardrobe.colors, plannedWardrobe.colors))
    ) {
      issues.push(warning(
        'wardrobe_conflict', 'storyboard', 'Wardrobe talent pada storyboard bertentangan dengan character sheet approved.',
        'character', { approvedItems: [...approvedWardrobe.items], plannedItems: [...plannedWardrobe.items], approvedColors: [...approvedWardrobe.colors], plannedColors: [...plannedWardrobe.colors] },
      ))
    }
  }

  const storyboardProduct = extractSection(input.storyboardText || '', 'PRODUCT')
  if (input.productText && storyboardProduct) {
    const approvedProduct = productFormSignature(input.productText)
    const plannedProduct = productFormSignature(storyboardProduct)
    if (approvedProduct.size && plannedProduct.size && disjoint(approvedProduct, plannedProduct)) {
      issues.push(warning(
        'product_interface_conflict', 'storyboard', 'Bentuk produk atau interface pada storyboard bertentangan dengan product sheet approved.',
        'product', { approved: [...approvedProduct], planned: [...plannedProduct] },
      ))
    }
  }

  return deduplicateIssues(issues)
}

export async function inspectProjectVideoConsistency(projectId: string, override?: ActiveVersionOverride) {
  const [projectResult, activeResult] = await Promise.all([
    query('SELECT id, duration FROM projects WHERE id = ?', [projectId]),
    query('SELECT stage, version_type, version_id FROM active_stage_versions WHERE project_id = ?', [projectId]),
  ])
  if (!projectResult.rows.length) throw new Error('Project consistency context tidak ditemukan.')

  const active = new Map((activeResult.rows as any[]).map(row => [String(row.stage), {
    stage: String(row.stage), versionType: String(row.version_type), versionId: String(row.version_id),
  }]))
  if (override) active.set(override.stage, override)

  const sceneVersion = active.get('scene')
  const scene = sceneVersion?.versionType === 'scene'
    ? (await query('SELECT timeline, concept, dialogue, ending, production_notes FROM scenes WHERE id = ? AND project_id = ?', [sceneVersion.versionId, projectId])).rows[0] as any
    : null

  const [character, product, environment, storyboard, audio] = await Promise.all([
    loadActiveAssetContext(projectId, active.get('character')),
    loadActiveAssetContext(projectId, active.get('product')),
    loadActiveAssetContext(projectId, active.get('environment')),
    loadActiveAssetContext(projectId, active.get('storyboard')),
    loadActiveAssetContext(projectId, active.get('audio')),
  ])
  const sceneText = scene ? [scene.concept, scene.dialogue, scene.ending, scene.production_notes].filter(Boolean).join('\n') : ''
  const trimDecision = storyboard.metadata.trimDecision || storyboard.metadata.trim_decision || null
  const issues = getVideoConsistencyIssues({
    projectDuration: Number((projectResult.rows[0] as any).duration),
    audioDuration: numberOrNull(audio.metadata.fittedDuration ?? audio.metadata.duration),
    sceneTimeline: scene ? safeJson(scene.timeline, []) : undefined,
    sceneText,
    characterText: character.description,
    productText: product.description,
    environmentText: environment.description,
    storyboardText: storyboard.description,
    trimDecision,
  })
  return { valid: issues.length === 0, warnings: issues, issues }
}

function validateTimeline(stage: 'scene' | 'storyboard', ranges: TimelineRange[], duration: number, explicitTrim: boolean) {
  const issues: VideoConsistencyIssue[] = []
  if (!ranges.length) {
    issues.push(warning(`${stage}_timeline_missing`, stage, `Timeline ${stage} tidak memiliki rentang waktu yang dapat diverifikasi.`))
    return issues
  }
  const sorted = [...ranges].sort((a, b) => a.start - b.start || a.end - b.end)
  if (Math.abs(sorted[0]!.start) > EPSILON) {
    issues.push(warning(`${stage}_timeline_start`, stage, `Timeline ${stage} harus dimulai pada detik 0.`))
  }
  for (let index = 1; index < sorted.length; index++) {
    const previous = sorted[index - 1]!
    const current = sorted[index]!
    if (current.start - previous.end > EPSILON) {
      issues.push(warning(`${stage}_timeline_gap`, stage, `Timeline ${stage} memiliki jeda antara ${formatSeconds(previous.end)} dan ${formatSeconds(current.start)} detik.`))
    } else if (previous.end - current.start > EPSILON) {
      issues.push(warning(`${stage}_timeline_overlap`, stage, `Timeline ${stage} bertumpuk antara ${formatSeconds(current.start)} dan ${formatSeconds(previous.end)} detik.`))
    }
  }
  const end = Math.max(...sorted.map(range => range.end))
  if (end - duration > EPSILON && !explicitTrim) {
    issues.push(warning(
      `${stage}_duration_overflow_without_trim`, stage,
      `Timeline ${stage} berakhir pada ${formatSeconds(end)} detik, melewati durasi project ${formatSeconds(duration)} detik tanpa keputusan trim eksplisit.`,
      'project', { timelineEnd: end, projectDuration: duration },
    ))
  } else if (duration - end > EPSILON) {
    issues.push(warning(
      `${stage}_duration_incomplete`, stage,
      `Timeline ${stage} berakhir pada ${formatSeconds(end)} detik, bukan pada durasi project ${formatSeconds(duration)} detik.`,
      'project', { timelineEnd: end, projectDuration: duration },
    ))
  }
  return issues
}

export function parseTimelineRanges(value: unknown): TimelineRange[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry: any) => {
      if (Number.isFinite(Number(entry?.start)) && Number.isFinite(Number(entry?.end))) {
        return [{ start: Number(entry.start), end: Number(entry.end) }]
      }
      return parseTimelineRanges(entry?.time ?? entry?.timestamp ?? entry?.duration ?? '')
    }).filter(validRange)
  }
  if (value && typeof value === 'object') return parseTimelineRanges(Object.values(value as Record<string, unknown>))
  const text = String(value || '')
  const ranges: TimelineRange[] = []
  for (const match of text.matchAll(RANGE_PATTERN)) {
    const range = { start: Number(match[1]!.replace(',', '.')), end: Number(match[2]!.replace(',', '.')) }
    if (validRange(range)) ranges.push(range)
  }
  return ranges
}

function extractSection(text: string, name: string) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return text.match(new RegExp(`\\[${escaped}\\]([\\s\\S]*?)(?=\\n\\s*\\[[A-Z][A-Z /_-]*\\]|$)`, 'i'))?.[1]?.trim() || ''
}

function wardrobeSignature(text: string) {
  const normalized = normalize(text)
  const wardrobeAliases = Object.values(WARDROBE_ITEMS).flat()
  const relevant = normalized.split(/[.!?;\n]+/).filter(part => wardrobeAliases.some(alias => containsPhrase(part, alias))).join(' ')
  return { items: detectGroups(relevant, WARDROBE_ITEMS), colors: detectGroups(relevant, COLORS) }
}

function productFormSignature(text: string) {
  const affirmed = normalize(text).split(/[.!?;\n]+/).filter(part => {
    return !/\b(?:no|not|without|bukan|tanpa|tidak ada|hindari|jangan)\b/.test(part)
  }).join(' ')
  return detectGroups(affirmed, PRODUCT_FORMS)
}

function hasExclusiveIdentityConflict(a: Set<string>, b: Set<string>) {
  const pairs = [['woman', 'man'], ['long_hair', 'short_hair'], ['black_hair', 'blonde_hair'], ['black_hair', 'brown_hair'], ['blonde_hair', 'brown_hair']]
  return pairs.some(([left, right]) => (a.has(left!) && b.has(right!)) || (a.has(right!) && b.has(left!)))
}

function detectGroups(text: string, groups: Record<string, string[]>) {
  const normalized = normalize(text)
  return new Set(Object.entries(groups).filter(([, aliases]) => aliases.some(alias => containsPhrase(normalized, alias))).map(([key]) => key))
}

function containsPhrase(text: string, phrase: string) {
  const escaped = normalize(phrase).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(text)
}

function normalize(value: string) {
  return String(value || '').toLocaleLowerCase('id-ID').replace(/[\u2013\u2014]/g, '-').replace(/\s+/g, ' ').trim()
}

function warning(key: string, stage: ConsistencyStage, message: string, dependencyStage?: ConsistencyStage, details?: Record<string, unknown>): VideoConsistencyIssue {
  return { key, severity: 'warning', stage, ...(dependencyStage ? { dependencyStage } : {}), message, ...(details ? { details } : {}) }
}

function disjoint(a: Set<string>, b: Set<string>) { return ![...a].some(value => b.has(value)) }
function joinGroups(values: Set<string>) { return [...values].map(value => value.replace(/_/g, ' ')).join(', ') }
function validRange(range: TimelineRange) { return Number.isFinite(range.start) && Number.isFinite(range.end) && range.start >= 0 && range.end > range.start }
function formatSeconds(value: number) { return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, '').replace(/\.$/, '') }
function numberOrNull(value: unknown) { if (value == null || value === '') return null; const parsed = Number(value); return Number.isFinite(parsed) ? parsed : null }
function safeJson(value: unknown, fallback: any) { try { return typeof value === 'string' ? JSON.parse(value) : (value ?? fallback) } catch { return fallback } }
function deduplicateIssues(issues: VideoConsistencyIssue[]) { return [...new Map(issues.map(issue => [issue.key, issue])).values()] }

async function loadActiveAssetContext(projectId: string, version?: ActiveVersionOverride) {
  if (!version || version.versionType !== 'asset') return { description: '', metadata: {} as Record<string, any> }
  const result = await query('SELECT metadata FROM assets WHERE id = ? AND project_id = ?', [version.versionId, projectId])
  if (!result.rows.length) return { description: '', metadata: {} as Record<string, any> }
  const metadata = safeJson((result.rows[0] as any).metadata, {}) as Record<string, any>
  const promptRecordId = String(metadata.promptRecordId || '')
  if (!promptRecordId) return { description: String(metadata.description || ''), metadata }
  const prompt = await query('SELECT output_text FROM prompt_records WHERE id = ? AND project_id = ?', [promptRecordId, projectId])
  return { description: String((prompt.rows[0] as any)?.output_text || metadata.description || ''), metadata }
}
