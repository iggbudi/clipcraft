import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

test('storyboard request requires and forwards an explicit aspect ratio', async () => {
  const route = await readFile(new URL('../server/routes/api/generate/image.ts', import.meta.url), 'utf8')
  const runner = await readFile(new URL('../server/utils/runner.ts', import.meta.url), 'utf8')
  const kie = await readFile(new URL('../server/utils/kie.ts', import.meta.url), 'utf8')
  const page = await readFile(new URL('../app/pages/storyboard.vue', import.meta.url), 'utf8')

  assert.match(route, /aspectRatio: z\.enum\(\['9:16', '16:9', '1:1'\]\)/)
  assert.match(route, /imageType === 'storyboard' && !aspectRatio/)
  assert.match(runner, /aspectRatio: imageType === 'storyboard' \? aspectRatio : undefined/)
  assert.match(kie, /aspect_ratio: params\.aspectRatio \|\| 'auto'/)
  assert.match(page, /aspectRatio:aspectRatio\.value/)
})

test('storyboard and video outputs are dimension-checked before acceptance', async () => {
  const runner = await readFile(new URL('../server/utils/runner.ts', import.meta.url), 'utf8')
  const videoRunner = runner.slice(runner.indexOf('export async function processVideoJob'), runner.indexOf('export async function processPublishRenderJob'))
  const preflight = await readFile(new URL('../server/utils/video-preflight.ts', import.meta.url), 'utf8')
  assert.match(runner, /phase: 'storyboard_dimensions'/)
  assert.match(runner, /phase: 'provider_output_dimensions'/)
  assert.match(runner, /outputCapability\.aspectRatioTolerance\[outputResolution\]/)
  assert.match(runner, /aspectRatioMatches\(videoDimensions, aspectRatio as SupportedAspectRatio, aspectRatioTolerance\)/)
  assert.match(preflight, /storyboard_aspect_ratio_mismatch/)
  assert.ok(videoRunner.indexOf("phase: 'provider_output_dimensions'") < videoRunner.indexOf("updateJobStatus(jobId, 'needs_review'"))
})
