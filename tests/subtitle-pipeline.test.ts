import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

test('publish pack persists deterministic subtitle artifacts and timing provenance', async () => {
  const route = await readFile(new URL('../server/routes/api/publish-packs.ts', import.meta.url), 'utf8')
  for (const token of ['subtitleCues', 'subtitleTimingSource', 'burnCallouts: z.boolean().default(false)', 'calloutOverlaysRequested', 'toAss(cues', 'toSrt(cues', 'toWebVtt(cues', '_subtitles.json', "code: 'SUBTITLE_INVALID'"]) assert.ok(route.includes(token), token)
  assert.doesNotMatch(route, /index \* 3/)
})

test('renderer burns timed cues and only adds CTA/end-card overlays when explicitly enabled', async () => {
  const renderer = await readFile(new URL('../server/utils/publish-renderer.ts', import.meta.url), 'utf8')
  assert.match(renderer, /normalizeSubtitleCues\(config\.subtitleCues\)/)
  assert.match(renderer, /toAss\(subtitleCues/)
  assert.match(renderer, /drawTextFilter\(cue\.text/)
  assert.match(renderer, /fontfile=/)
  assert.match(renderer, /enable='between\(t,/)
  assert.match(renderer, /'-map', '0:v:0'/)
  assert.match(renderer, /const burnCallouts = Boolean\(config\.burnCallouts\)/)
  assert.match(renderer, /burnCallouts && config\.cta/)
  assert.match(renderer, /burnCallouts && config\.endCardText/)
  assert.match(renderer, /y=90/)
  assert.doesNotMatch(renderer, /subtitles='/)
  assert.doesNotMatch(renderer, /i \* 3/)
})

test('video provider prompt forbids generated subtitles and precision text', async () => {
  const master = await readFile(new URL('../prompts/video-prompt.md', import.meta.url), 'utf8')
  const assembly = await readFile(new URL('../server/utils/video-prompt-assembly.ts', import.meta.url), 'utf8')
  assert.match(master, /Never ask the provider to draw subtitles/)
  assert.match(assembly, /Jangan meminta provider menggambar subtitle/)
})

test('Publish UI exposes cue timing, split/merge, reading speed, and safe-area preview', async () => {
  const page = await readFile(new URL('../app/pages/publish.vue', import.meta.url), 'utf8')
  for (const token of ['prepareSubtitles', 'setCueTime', 'splitCue', 'mergeCue', 'cueCps', 'preview-subtitle', 'subtitleTimingSource', 'burnCallouts:false', 'Tampilkan CTA dan end card di dalam video']) assert.ok(page.includes(token), token)
})
