import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

test('video context builder captures every approved dependency from project-scoped records', async () => {
  const source = await readFile(new URL('../server/utils/video-generation-context.ts', import.meta.url), 'utf8')

  assert.match(source, /export async function buildVideoGenerationContext/)
  assert.match(source, /FROM projects WHERE id = \?/)
  assert.match(source, /FROM active_stage_versions WHERE project_id = \?/)
  assert.match(source, /FROM scenes WHERE id = \? AND project_id = \?/)
  assert.match(source, /type = 'audio_fitted'/)
  assert.match(source, /type = 'audio_raw'/)
  assert.match(source, /FROM prompt_records WHERE id = \? AND project_id = \?/)
  assert.match(source, /FROM creative_versions WHERE id = \? AND project_id = \? AND stage = 'video'/)
  assert.match(source, /variation_reference_mismatch/)

  for (const field of ['campaignObjective', 'claims', 'productionNotes', 'identities', 'storyboard', 'actualDuration', 'voice', 'creativeVersion', 'regeneration']) {
    assert.ok(source.includes(field), `missing context field: ${field}`)
  }
})

test('context snapshot is persisted before prompt job creation and cannot be updated', async () => {
  const route = await readFile(new URL('../server/routes/api/video/prompt.post.ts', import.meta.url), 'utf8')
  const migration = await readFile(new URL('../server/db/migrations/005_video_generation_contexts.sql', import.meta.url), 'utf8')

  assert.ok(route.indexOf('buildVideoGenerationContext') < route.indexOf('saveVideoGenerationContextSnapshot'))
  assert.ok(route.indexOf('saveVideoGenerationContextSnapshot') < route.indexOf('createJob'))
  assert.match(route, /contextSnapshotHash: snapshot\.checksum/)
  assert.match(migration, /context_json TEXT NOT NULL/)
  assert.match(migration, /checksum TEXT NOT NULL/)
  assert.match(migration, /BEFORE UPDATE ON video_generation_contexts/)
})

test('video submit links the verified prompt snapshot instead of rebuilding latest state', async () => {
  const route = await readFile(new URL('../server/routes/api/video/submit.post.ts', import.meta.url), 'utf8')

  assert.match(route, /output_type = 'prompt' AND output_id = \?/)
  assert.match(route, /FROM video_generation_contexts/)
  assert.match(route, /checksum = \?/)
  assert.doesNotMatch(route, /buildVideoGenerationContext/)
  assert.match(route, /contextSnapshotId: promptSnapshot\.contextSnapshotId/)
  assert.match(route, /normalizeVideoReferenceModel\(model, referenceAssetIds\.length > 0\)/)
  assert.match(route, /model: contextModel/)
})

test('video page submits the same persisted variation key for prompt and video', async () => {
  const page = await readFile(new URL('../app/pages/video.vue', import.meta.url), 'utf8')
  assert.match(page, /clipcraft_selected_variation/)
  assert.equal((page.match(/variationKey:variationKey\.value/g) || []).length, 2)
})
