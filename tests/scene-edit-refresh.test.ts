import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

test('scene editor immediately replaces the active recommendation with the authoritative PATCH response', async () => {
  const page = await readFile(new URL('../app/pages/scene.vue', import.meta.url), 'utf8')
  assert.match(page, /const updated = await \$fetch<any>/)
  assert.match(page, /scenes\.value = scenes\.value\.map/)
  assert.match(page, /scene\.id === updated\.id \? \{ \.\.\.scene, \.\.\.updated \} : scene/)
  assert.ok(page.indexOf('scenes.value = scenes.value.map') < page.indexOf('editingScene.value = null'))
})

test('scene editor lets the user edit and persist the primary opening', async () => {
  const page = await readFile(new URL('../app/pages/scene.vue', import.meta.url), 'utf8')
  const route = await readFile(new URL('../server/routes/api/scenes/[id].ts', import.meta.url), 'utf8')
  assert.match(page, /v-model="editForm\.opening"/)
  assert.match(page, /opening: Array\.isArray\(scene\.hooks\)/)
  assert.match(page, /const hooks = opening \? \[opening\] : \[\]/)
  assert.match(page, /body: \{[\s\S]*hooks,[\s\S]*timeline:/)
  assert.match(route, /hooks: z\.array\(z\.string\(\)\.max\(2000\)\)/)
  assert.match(route, /setClauses\.push\('hooks = \?'\)/)
})

test('scene editor exposes and persists every timeline action shown in the active recommendation', async () => {
  const page = await readFile(new URL('../app/pages/scene.vue', import.meta.url), 'utf8')
  const route = await readFile(new URL('../server/routes/api/scenes/[id].ts', import.meta.url), 'utf8')
  assert.match(page, /v-for="\(beat, i\) in editForm\.timeline"/)
  assert.match(page, /v-model="beat\.action"/)
  assert.match(page, /timeline: Array\.isArray\(scene\.timeline\)/)
  assert.match(route, /timeline: z\.array\(z\.object/)
  assert.match(route, /sanitizeSceneText\(beat\.action, 5000\)/)
})

test('editing the active scene invalidates stale storyboard, audio, and video approvals', async () => {
  const route = await readFile(new URL('../server/routes/api/scenes/[id].ts', import.meta.url), 'utf8')
  const workflow = await readFile(new URL('../server/utils/workflow.ts', import.meta.url), 'utf8')
  assert.match(route, /if \(Boolean\(\(result\.rows\[0\] as any\)\.selected\)\)/)
  assert.match(route, /invalidateDownstreamApprovals\(projectId, 'scene', id\)/)
  assert.match(workflow, /export async function invalidateDownstreamApprovals/)
})

test('video page hides an inactive technical prompt but can use the prompt created by the current run', async () => {
  const page = await readFile(new URL('../app/pages/video.vue', import.meta.url), 'utf8')
  const records = await readFile(new URL('../server/routes/api/prompt-records.ts', import.meta.url), 'utf8')
  assert.match(page, /fetchLatestVideoPrompt\(allowLatest = false\)/)
  assert.match(page, /allowLatest \? prompts\[0\] : null/)
  assert.match(page, /fetchLatestVideoPrompt\(true\)/)
  assert.match(records, /active_scene_updated_at/)
  assert.match(records, /sceneChangedAfterApproval/)
})
