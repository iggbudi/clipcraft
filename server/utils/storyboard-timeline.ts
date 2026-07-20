const SECTION_PATTERN = /(\[(?:SHOT SEQUENCE|ACTION)\][\s\S]*?)(?=\n\s*\[[A-Z][A-Z /_-]*\]|$)/i
const RANGE_PATTERN = /(\d+(?:[.,]\d+)?)\s*(?:-|\u2013|\u2014|to|sampai)\s*(\d+(?:[.,]\d+)?)\s*(?:s|sec|seconds?|detik)\b/gi

export function constrainStoryboardTimeline(output: string, sceneTimeline: unknown) {
  const expected = parseSceneTimeline(sceneTimeline)
  if (!expected.length) throw new Error('Timeline Scene aktif tidak memiliki rentang waktu yang valid.')

  const section = output.match(SECTION_PATTERN)?.[0]
  if (!section) throw new Error('Prompt Storyboard tidak memiliki bagian [SHOT SEQUENCE].')

  const actual = [...section.matchAll(RANGE_PATTERN)]
  if (actual.length !== expected.length) {
    throw new Error(`Jumlah shot Storyboard (${actual.length}) tidak sama dengan timeline Scene (${expected.length}).`)
  }

  let index = 0
  const constrained = section.replace(RANGE_PATTERN, () => {
    const range = expected[index++]!
    return `${formatSeconds(range.start)}-${formatSeconds(range.end)}s`
  })
  return output.replace(section, constrained)
}

function parseSceneTimeline(value: unknown): Array<{ start: number; end: number }> {
  if (!Array.isArray(value)) return []
  return value.flatMap((entry: any) => {
    if (Number.isFinite(Number(entry?.start)) && Number.isFinite(Number(entry?.end))) {
      return [{ start: Number(entry.start), end: Number(entry.end) }]
    }
    const text = String(entry?.time ?? entry?.timestamp ?? entry?.duration ?? '')
    const match = [...text.matchAll(RANGE_PATTERN)][0]
    if (!match) return []
    const start = Number(match[1]!.replace(',', '.'))
    const end = Number(match[2]!.replace(',', '.'))
    return Number.isFinite(start) && Number.isFinite(end) && start >= 0 && end > start ? [{ start, end }] : []
  })
}

function formatSeconds(value: number) {
  return Number.isInteger(value) ? String(value) : String(value).replace(/\.?0+$/, '')
}
