import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { buildActualProviderRequestSnapshot } from '../server/utils/video-provider-contract.ts'

const planned: any = {
  version: 1,
  capturedAt: '2026-07-12T00:00:00.000Z',
  projectId: 'project',
  variationKey: 'default',
  contextSnapshot: { id: 'context', sha256: 'c'.repeat(64) },
  prompt: { id: 'prompt', sha256: 'p'.repeat(64), usage: 'provider_request' },
  references: [{ id: 'storyboard', filename: 'storyboard.png', mime: 'image/png', sha256: 'r'.repeat(64), usage: 'provider_request' }],
  audio: { id: 'audio', filename: 'fitted.mp3', mime: 'audio/mpeg', sha256: 'a'.repeat(64), usage: 'mux_after_generation' },
  parameters: { duration: 20, aspectRatio: '9:16', resolution: '720p' },
}

test('actual provider snapshot claims only fields present in normalized adapter payload', () => {
  const snapshot = buildActualProviderRequestSnapshot({
    model: 'grok-imagine/image-to-video',
    input: { prompt: { sha256: 'p'.repeat(64), length: 100 }, image_urls: ['https://cdn.example/storyboard.png'] },
  }, planned)
  assert.equal(snapshot.actualUsage.prompt.sent, true)
  assert.deepEqual(snapshot.actualUsage.references.assets, [{ id: 'storyboard', sha256: 'r'.repeat(64) }])
  assert.equal(snapshot.actualUsage.audio.sent, false)
  assert.equal(snapshot.actualUsage.audio.strategy, 'mux_after_generation')
})

test('lineage migration makes each captured phase write-once', async () => {
  const migration = await readFile(new URL('../server/db/migrations/008_video_actual_lineage.sql', import.meta.url), 'utf8')
  for (const field of ['planned_input_snapshot', 'provider_request_snapshot', 'provider_response_snapshot', 'prompt_checksum', 'reference_checksums', 'audio_source_checksum', 'provider_output_checksum', 'output_checksum']) {
    assert.match(migration, new RegExp(`OLD\\.${field}`))
  }
  assert.match(migration, /generation run lineage is immutable/)
})

test('video runner compares planned bytes before submission and stores output checksums', async () => {
  const runner = await readFile(new URL('../server/utils/runner.ts', import.meta.url), 'utf8')
  const video = runner.slice(runner.indexOf('export async function processVideoJob'), runner.indexOf('export async function processPublishRenderJob'))
  assert.match(video, /plannedLineage\.prompt\.sha256/)
  assert.match(video, /berubah setelah planned lineage dicatat/)
  assert.match(video, /buildActualProviderRequestSnapshot/)
  assert.match(video, /provider_output_checksum/)
  assert.match(video, /lineage_completed_at/)
  assert.doesNotMatch(video, /UPDATE generation_runs SET provider_response_snapshot=/)
})

test('lineage API exposes planned, sent, post-process, and exact checksum comparison', async () => {
  const route = await readFile(new URL('../server/routes/api/assets/[id]/lineage.get.ts', import.meta.url), 'utf8')
  for (const marker of ['planned', 'sent', 'postProcess', 'sent_exact', 'post_process_verified', 'providerOutput', 'finalOutput']) {
    assert.ok(route.includes(marker), `missing lineage marker ${marker}`)
  }
})
