import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { resolveVideoReferencePolicy } from '../server/utils/video-reference-policy.ts'

const shuffled = [
  { id: 'storyboard', role: 'storyboard' as const },
  { id: 'environment', role: 'environment' as const },
  { id: 'character', role: 'character' as const },
  { id: 'product', role: 'product' as const },
]

test('Grok uses the approved storyboard as its supported image-to-video reference', () => {
  const result = resolveVideoReferencePolicy('grok-imagine-video-1-5-preview', shuffled)
  assert.equal(result.model, 'grok-imagine/image-to-video')
  assert.equal(result.strategy, 'ordered_multi_reference')
  assert.equal(result.maxReferences, 1)
  assert.deepEqual(result.sourceReferences.map(reference => reference.id), ['character', 'product', 'environment', 'storyboard'])
  assert.deepEqual(result.selectedReferences.map(reference => reference.id), ['storyboard'])
})

test('multi-reference providers preserve role priority and require the storyboard', () => {
  const result = resolveVideoReferencePolicy('provider/multi-image-video', shuffled)
  assert.equal(result.strategy, 'ordered_multi_reference')
  assert.deepEqual(result.selectedReferences.map(reference => reference.role), ['character', 'product', 'environment', 'storyboard'])
})

test('reference policy fails closed when any active role is absent', () => {
  assert.throws(() => resolveVideoReferencePolicy('grok-imagine/image-to-video', shuffled.slice(0, 3)), /Missing active video reference roles/)
})

test('server resolution validates role and ownership, persists order, and invalidates video approval', async () => {
  const source = await readFile(new URL('../server/utils/video-references.ts', import.meta.url), 'utf8')
  assert.match(source, /FROM active_stage_versions/)
  assert.match(source, /FROM assets WHERE project_id = \? AND id IN/)
  assert.match(source, /reference_role_mismatch_/)
  assert.match(source, /stage, asset_ids, updated_at/)
  assert.match(source, /sameOrderedReferenceIds/)
  assert.match(source, /stage IN \('video','publish'\)/)
  assert.match(source, /storyboard_reference_required/)
})

test('prompt persists deterministic selection before preflight and runner restores provider order', async () => {
  const promptRoute = await readFile(new URL('../server/routes/api/video/prompt.post.ts', import.meta.url), 'utf8')
  const runner = await readFile(new URL('../server/utils/runner.ts', import.meta.url), 'utf8')
  assert.ok(promptRoute.indexOf('resolveVideoReferences') < promptRoute.indexOf('assertVideoPreflight'))
  assert.ok(promptRoute.indexOf('resolveVideoReferences') < promptRoute.indexOf('createJob'))
  assert.match(runner, /const byId = new Map/)
  assert.match(runner, /for \(const id of referenceAssetIds\)/)
})

test('video page previews the exact resolved provider references', async () => {
  const page = await readFile(new URL('../app/pages/video.vue', import.meta.url), 'utf8')
  const preview = await readFile(new URL('../app/components/VideoGenerationReferences.vue', import.meta.url), 'utf8')
  assert.match(page, /<VideoGenerationReferences/)
  assert.match(preview, /\/api\/video\/references\/resolve/)
  assert.match(preview, /akan dikirim/)
  assert.match(preview, /hanya untuk prompt/)
  assert.match(preview, /prompt_only/)
  assert.match(preview, /Referensi terpilih dikirim ke provider/)
})

test('changing an active dependency clears video selection and every downstream approval', async () => {
  const workflow = await readFile(new URL('../server/utils/workflow.ts', import.meta.url), 'utf8')
  assert.match(workflow, /character: \['scene', 'storyboard', 'audio', 'video', 'publish'\]/)
  assert.match(workflow, /scene: \['storyboard', 'audio', 'video', 'publish'\]/)
  assert.match(workflow, /DELETE FROM variation_selections WHERE project_id = \? AND stage = 'video'/)
  assert.match(workflow, /DELETE FROM active_stage_versions WHERE project_id = \? AND stage IN/)
  assert.match(workflow, /status = 'invalidated'/)
})
