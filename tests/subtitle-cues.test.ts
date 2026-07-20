import assert from 'node:assert/strict'
import test from 'node:test'
import { prepareEstimatedSubtitleCues, segmentSubtitleText, toAss, toSrt, toWebVtt, validateSubtitleCues } from '../server/utils/subtitle-cues.ts'

test('long Indonesian subtitle is split into readable two-line cues', () => {
  const result = prepareEstimatedSubtitleCues('Kalau habis wudu terus buru-buru ngampus, ujung rambut aku suka terasa kering. Jadi aku pakai Azalea Zaitun Oil supaya tetap lembap dan tidak lengket.', 15)
  assert.equal(result.timingSource, 'estimated_project_duration')
  assert.ok(result.cues.length >= 3)
  assert.deepEqual(result.issues, [])
  for (const cue of result.cues) {
    const lines = cue.text.split('\\N')
    assert.ok(lines.length <= 2)
    assert.ok(lines.every(line => line.length <= 36))
    assert.ok((cue.endMs - cue.startMs) >= 1_000)
    assert.ok(cue.text.replace(/\\N/g, ' ').length / ((cue.endMs - cue.startMs) / 1000) <= 17)
  }
})

test('product names remain intact across subtitle line boundaries', () => {
  const chunks = segmentSubtitleText('Jadi aku pakai Azalea Zaitun Oil supaya tetap lembap dan tidak lengket.')
  const productChunk = chunks.find(chunk => chunk.includes('Azalea'))
  assert.ok(productChunk)
  assert.match(productChunk!, /Azalea Zaitun Oil/)
  assert.doesNotMatch(productChunk!, /Azalea\\N|Zaitun\\N/)
})

test('subtitle validation fails closed on overlap, overflow, and reading speed', () => {
  const issues = validateSubtitleCues([
    { id: 'one', startMs: 0, endMs: 900, text: 'Teks yang terlalu cepat untuk dibaca dengan nyaman' },
    { id: 'two', startMs: 800, endMs: 12_000, text: 'Cue kedua' },
  ], 10)
  const keys = issues.map(issue => issue.key)
  assert.ok(keys.includes('subtitle_too_brief'))
  assert.ok(keys.includes('subtitle_reading_speed'))
  assert.ok(keys.includes('subtitle_overlap'))
  assert.ok(keys.includes('subtitle_out_of_range'))
})

test('ASS, SRT, and WebVTT share the approved cue timing and text', () => {
  const cues = [{ id: 'cue-1', startMs: 250, endMs: 2_500, text: 'Cepat meresap\\Ntidak lengket' }]
  const ass = toAss(cues, '9:16'), srt = toSrt(cues), vtt = toWebVtt(cues)
  assert.match(ass, /PlayResX: 1080/)
  assert.match(ass, /PlayResY: 1920/)
  assert.match(ass, /0:00:00\.25,0:00:02\.50/)
  assert.match(srt, /00:00:00,250 --> 00:00:02,500/)
  assert.match(vtt, /00:00:00\.250 --> 00:00:02\.500/)
  for (const output of [ass, srt, vtt]) assert.match(output, /Cepat meresap/)
})

test('subtitle text is escaped so ASS override tags cannot execute', () => {
  const ass = toAss([{ id: 'x', startMs: 0, endMs: 2_000, text: '{\\pos(0,0)}Aman' }], '1:1')
  assert.doesNotMatch(ass, /\{\\pos/)
  assert.match(ass, /\\pos\(0,0\)Aman/)
})
