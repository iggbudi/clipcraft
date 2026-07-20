import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { getVideoConsistencyIssues, parseTimelineRanges } from '../server/utils/video-consistency.ts'
import { constrainStoryboardTimeline } from '../server/utils/storyboard-timeline.ts'

const consistentInput = {
  projectDuration: 15,
  audioDuration: 15,
  sceneTimeline: [
    { time: '0-3s' }, { time: '3-8s' }, { time: '8-12s' }, { time: '12-15s' },
  ],
  sceneText: 'Talent bekerja di home-office pada malam hari.',
  characterText: 'A Southeast Asian woman with long black hair wearing a cream t-shirt and blue jeans.',
  productText: 'A mobile app interface shown on a phone screen.',
  environmentText: 'A modern home-office with an oak desk and warm task light.',
  storyboardText: `[CHARACTER]
The same woman with long black hair wears a cream t-shirt and blue jeans.
[PRODUCT]
The mobile app interface remains visible on the phone screen.
[ENVIRONMENT]
The approved home-office and warm task light remain unchanged.
[SHOT SEQUENCE]
Shot 1 (0-3s): hook.
Shot 2 (3-8s): demonstrate.
Shot 3 (8-12s): result.
Shot 4 (12-15s): CTA.`,
}

test('consistency validator accepts aligned 15-second project, audio, scene, and storyboard', () => {
  assert.deepEqual(getVideoConsistencyIssues(consistentInput), [])
})

test('consistency validator rejects a 20-second timeline for a 15-second project without trim', () => {
  const issues = getVideoConsistencyIssues({
    ...consistentInput,
    sceneTimeline: [{ time: '0-5s' }, { time: '5-10s' }, { time: '10-15s' }, { time: '15\u201320s' }],
    storyboardText: consistentInput.storyboardText.replace('12-15s', '12-20s'),
  })
  const keys = issues.map(issue => issue.key)
  assert.ok(keys.includes('scene_duration_overflow_without_trim'))
  assert.ok(keys.includes('storyboard_duration_overflow_without_trim'))
  assert.equal(issues.find(issue => issue.key === 'scene_duration_overflow_without_trim')?.details?.projectDuration, 15)
})

test('an explicit trim decision permits an intentionally longer source timeline', () => {
  const issues = getVideoConsistencyIssues({
    ...consistentInput,
    sceneTimeline: [{ time: '0-15s' }, { time: '15-20s' }],
    storyboardText: consistentInput.storyboardText.replace('12-15s', '12-20s'),
    trimDecision: 'Trim source at 15 seconds',
  })
  assert.ok(!issues.some(issue => issue.key.endsWith('duration_overflow_without_trim')))
})

test('consistency validator detects bedroom versus home-office before video generation', () => {
  const issues = getVideoConsistencyIssues({
    ...consistentInput,
    environmentText: 'A quiet bedroom with a bed and bedside lamp.',
  })
  assert.equal(issues.find(issue => issue.key === 'environment_conflict')?.dependencyStage, 'environment')
})

test('consistency validator detects wardrobe, identity, and product/interface conflicts', () => {
  const issues = getVideoConsistencyIssues({
    ...consistentInput,
    storyboardText: consistentInput.storyboardText
      .replace('same woman with long black hair wears a cream t-shirt and blue jeans', 'man with short blonde hair wears a red dress')
      .replace('mobile app interface remains visible on the phone screen', 'desktop website remains visible in a browser'),
  })
  const keys = issues.map(issue => issue.key)
  assert.ok(keys.includes('character_identity_conflict'))
  assert.ok(keys.includes('wardrobe_conflict'))
  assert.ok(keys.includes('product_interface_conflict'))
})

test('product consistency recognizes web dashboards and ignores negated packaging', () => {
  const issues = getVideoConsistencyIssues({
    ...consistentInput,
    productText: 'A portrait-oriented web dashboard interface. No physical packaging or box.',
    storyboardText: consistentInput.storyboardText.replace(
      '[PRODUCT]\nThe mobile app interface remains visible on the phone screen.',
      '[PRODUCT]\nDashboard web yang sama terlihat pada layar ponsel; tanpa kemasan fisik.',
    ),
  })
  assert.ok(!issues.some(issue => issue.key === 'product_interface_conflict'))
})

test('storyboard prompt route injects authoritative approved sheet descriptions', async () => {
  const route = await readFile(new URL('../server/routes/api/prompts/[type].ts', import.meta.url), 'utf8')
  const template = await readFile(new URL('../prompts/storyboard-prompt.md', import.meta.url), 'utf8')
  assert.match(route, /loadApprovedStoryboardReferences\(projectId\)/)
  assert.match(route, /APPROVED_\$\{String\(row\.stage\)\.toUpperCase\(\)\}_SHEET/)
  assert.match(route, /SELECT output_text FROM prompt_records WHERE id = \? AND project_id = \?/)
  assert.match(template, /binding constraints/)
})

test('timeline parser supports decimal and en-dash ranges', () => {
  assert.deepEqual(parseTimelineRanges('Shot 1 0\u20133,5 detik; Shot 2 3,5-15s'), [
    { start: 0, end: 3.5 }, { start: 3.5, end: 15 },
  ])
})

test('storyboard timeline is deterministically aligned to the active scene', () => {
  const overlapping = `[SHOT SEQUENCE]
Shot 1 (0-3s): hook.
Shot 2 (2-8s): demonstrate with a 24-70mm zoom lens.
Shot 3 (8-12s): result.
Shot 4 (12-15s): CTA.
[STYLE]
UGC.`
  const constrained = constrainStoryboardTimeline(overlapping, consistentInput.sceneTimeline)

  assert.deepEqual(parseTimelineRanges(constrained.match(/\[SHOT SEQUENCE\]([\s\S]*?)\[STYLE\]/)?.[1]), [
    { start: 0, end: 3 }, { start: 3, end: 8 }, { start: 8, end: 12 }, { start: 12, end: 15 },
  ])
  assert.ok(!getVideoConsistencyIssues({ ...consistentInput, storyboardText: constrained }).some(issue => issue.key === 'storyboard_timeline_overlap'))
})

test('timeline parser ignores non-time numeric ranges such as focal length', () => {
  assert.deepEqual(parseTimelineRanges('Shot 1 (0-3s), use a 24-70mm lens and f/2.8-4 aperture.'), [
    { start: 0, end: 3 },
  ])
})

test('storyboard timeline rejects a provider response with a different shot count', () => {
  assert.throws(
    () => constrainStoryboardTimeline('[SHOT SEQUENCE]\nShot 1 (0-15s): one shot.', consistentInput.sceneTimeline),
    /Jumlah shot Storyboard \(1\) tidak sama dengan timeline Scene \(4\)/,
  )
})

test('consistency checks are wired before approval and video generation', async () => {
  const [preflight, review, panel, workflow] = await Promise.all([
    readFile(new URL('../server/utils/video-preflight.ts', import.meta.url), 'utf8'),
    readFile(new URL('../server/routes/api/reviews/[jobId]/[action].post.ts', import.meta.url), 'utf8'),
    readFile(new URL('../app/components/ReviewPanel.vue', import.meta.url), 'utf8'),
    readFile(new URL('../server/utils/workflow.ts', import.meta.url), 'utf8'),
  ])
  assert.match(preflight, /inspectProjectVideoConsistency/)
  assert.match(review, /CONSISTENCY_ACKNOWLEDGEMENT_REQUIRED/)
  assert.match(panel, /Warning consistency sebelum approval/)
  assert.match(workflow, /status = 'invalidated'/)
  assert.match(workflow, /invalidated_at = datetime\('now'\)/)
})
