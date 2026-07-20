import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

test('uploaded identity activation is project scoped, role checked, and auto approved', async () => {
  const route = await readFile(new URL('../server/routes/api/assets/[id]/activate.post.ts', import.meta.url), 'utf8')
  assert.match(route, /WHERE id = \? AND project_id = \?/)
  assert.match(route, /EXPECTED_TYPE\[stage\]/)
  assert.match(route, /startsWith\('image\/'\)/)
  assert.match(route, /approvalSource = 'user_upload'/)
  assert.match(route, /setActiveStage\(projectId, stage, 'asset', assetId\)/)
})

test('identity studio offers direct uploaded-photo activation and keeps AI review flow', async () => {
  const [studio, context] = await Promise.all([
    readFile(new URL('../app/components/ReferenceStudio.vue', import.meta.url), 'utf8'),
    readFile(new URL('../server/utils/video-generation-context.ts', import.meta.url), 'utf8'),
  ])
  assert.match(studio, /Gunakan foto ini/)
  assert.match(studio, /\/activate/)
  assert.match(studio, /ReviewPanel v-if="latestImageJobId"/)
  assert.match(context, /metadata\.approvalSource === 'user_upload'/)
  assert.match(context, /!isUserUpload/)
})
