import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

test('video main flow shows every active input with truthful usage badges', async () => {
  const [page, references] = await Promise.all([
    readFile(new URL('../app/pages/video.vue', import.meta.url), 'utf8'),
    readFile(new URL('../app/components/VideoGenerationReferences.vue', import.meta.url), 'utf8'),
  ])
  assert.match(page, /id="active-inputs-title">Input Aktif/)
  assert.ok(page.indexOf('Input Aktif') < page.indexOf('<details class="advanced">'))
  assert.match(page, /selectedScene\?\.concept/)
  assert.match(page, /fittedAudio\?\.filename/)
  assert.match(page, /hanya untuk prompt/)
  assert.match(page, /audio final dari provider/)
  assert.doesNotMatch(page, /audio digunakan otomatis/i)
  assert.match(references, /v-for="reference in sourceReferences"/)
  assert.match(references, /<img :src="reference\.url"/)
  for (const role of ['Talent', 'Produk', 'Environment', 'Storyboard']) assert.ok(references.includes(role))
  assert.match(references, /akan dikirim/)
  assert.match(references, /hanya untuk prompt/)
})

test('preflight exposes provider capability and Indonesian blockers to the main flow', async () => {
  const [page, preflight, route] = await Promise.all([
    readFile(new URL('../app/pages/video.vue', import.meta.url), 'utf8'),
    readFile(new URL('../server/utils/video-preflight.ts', import.meta.url), 'utf8'),
    readFile(new URL('../server/routes/api/video/preflight.post.ts', import.meta.url), 'utf8'),
  ])
  assert.match(page, /Provider tidak mendukung workflow aktif/)
  assert.match(page, /Preflight lulus:/)
  assert.match(page, /Video belum siap dibuat/)
  assert.match(page, /duration: duration\.value/)
  assert.match(page, /aspectRatio: aspectRatio\.value/)
  assert.match(page, /resolution: resolution\.value/)
  assert.match(page, /resolution\.value === '480p' \? 1\.6 : 3/)
  assert.match(page, /creditsPerSecond/)
  assert.match(preflight, /getVideoModelCapability/)
  assert.match(preflight, /workflowSupported/)
  assert.match(preflight, /Provider aktif tidak mendukung/)
  assert.match(preflight, /Provider video aktif belum memiliki capability contract/)
  assert.match(route, /duration:/)
  assert.match(route, /aspectRatio:/)
})

test('default prompt path has no confirmation while risky overrides require one', async () => {
  const page = await readFile(new URL('../app/pages/video.vue', import.meta.url), 'utf8')
  const preparePrompt = page.slice(page.indexOf('async function prepareVideoPrompt'), page.indexOf('async function createVideo'))
  assert.match(page, /const hasRiskyOverride = computed/)
  assert.match(preparePrompt, /hasRiskyOverride\.value && !window\.confirm/)
  assert.doesNotMatch(preparePrompt, /window\.confirm[\s\S]*hasRiskyOverride/)
})

test('confirmed duration override is propagated to prompt context, preflight, and submit', async () => {
  const [page, promptRoute, context] = await Promise.all([
    readFile(new URL('../app/pages/video.vue', import.meta.url), 'utf8'),
    readFile(new URL('../server/routes/api/video/prompt.post.ts', import.meta.url), 'utf8'),
    readFile(new URL('../server/utils/video-generation-context.ts', import.meta.url), 'utf8'),
  ])
  assert.match(page, /fittedAudioAssetId:fittedAudio\.value\?\.id, duration:duration\.value, aspectRatio/)
  assert.match(promptRoute, /duration: z\.number/)
  assert.match(promptRoute, /operatorInstruction: userInput,\s*duration,/)
  assert.match(context, /const duration = selection\.duration \?\? nullableNumber\(project\.duration\)/)
})

test('video page offers Seedance 2 and propagates the selected model', async () => {
  const page = await readFile(new URL('../app/pages/video.vue', import.meta.url), 'utf8')
  assert.match(page, /value="bytedance\/seedance-2">Seedance 2\.0/)
  assert.match(page, /model:videoModel\.value/)
  assert.match(page, /tarif no video input/)
  assert.match(page, /resolution\.value === '480p' \? 19 : 41/)
})

test('video page requires a current reviewed prompt before submit', async () => {
  const page = await readFile(new URL('../app/pages/video.vue', import.meta.url), 'utf8')
  const preparePrompt = page.slice(page.indexOf('async function prepareVideoPrompt'), page.indexOf('async function createVideo'))
  const createVideo = page.slice(page.indexOf('async function createVideo'), page.indexOf('async function submitVideo'))
  assert.match(page, /const promptReady = computed/)
  assert.match(page, /:disabled="!promptReady \|\| !preflightReady/)
  assert.doesNotMatch(preparePrompt, /submitVideo\(/)
  assert.match(createVideo, /if \(!promptReady\.value/)
  assert.match(createVideo, /await submitVideo\(videoPrompt\.value\.id\)/)
  assert.match(page, /invalidatePreparedPrompt\(\)/)
})

test('video page shows submit failures even before a video job exists', async () => {
  const page = await readFile(new URL('../app/pages/video.vue', import.meta.url), 'utf8')
  assert.match(page, /v-if="videoJobId \|\| failureReason"/)
  assert.match(page, /Generation gagal:/)
})

test('changing the active sidebar project remounts the current page', async () => {
  const [layout, app] = await Promise.all([
    readFile(new URL('../app/layouts/default.vue', import.meta.url), 'utf8'),
    readFile(new URL('../app/app.vue', import.meta.url), 'utf8'),
  ])
  assert.match(layout, /useState<string>\('active-project-id'/)
  assert.match(layout, /activeProjectId\.value = selectedProjectId\.value/)
  assert.match(app, /NuxtPage :page-key="`\$\{route\.fullPath\}:\$\{activeProjectId \|\| 'no-project'\}`"/)
})
