import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import {
  getVideoBinaryIssues,
  getVideoOutputIssues,
  getVideoPromptIssues,
  VIDEO_REQUIRED_ACTIVE_STAGES,
} from '../server/utils/video-preflight.ts'

test('video preflight requires the complete approved chain', () => {
  assert.deepEqual(VIDEO_REQUIRED_ACTIVE_STAGES, [
    'character',
    'product',
    'environment',
    'scene',
    'storyboard',
    'audio',
  ])
})

test('video prompt semantic guard rejects short and request-for-input output', () => {
  assert.deepEqual(getVideoPromptIssues('Buat video.').map(issue => issue.key), [
    'prompt_too_short',
    'prompt_missing_sections',
  ])

  const placeholder = `Please provide the approved materials so I can generate the locked video prompt:
  character sheet, product sheet, environment sheet, storyboard, and fitted audio. Once provided, I will return the final prompt.`
  const issueKeys = getVideoPromptIssues(placeholder).map(issue => issue.key)
  assert.deepEqual(issueKeys, ['prompt_requests_input', 'prompt_missing_sections'])
})

test('video prompt semantic guard accepts a substantive final prompt', () => {
  const prompt = `[BRIEF] Iklan aplikasi AI Video Maker untuk UMKM Indonesia, durasi 15 detik, 9:16.
  [SCENE] Pemilik UMKM Indonesia membuka aplikasi AI Video Maker di meja kerja malam hari.
  [CHARACTER] Talent perempuan Indonesia yang sama dengan character sheet approved.
  [PRODUCT] Aplikasi AI Video Maker approved dengan antarmuka pembuatan video.
  [ENVIRONMENT] Home-office approved pada malam hari.
  [STORYBOARD] Ikuti empat shot storyboard approved secara berurutan.
  [ACTION] Shot 1 masalah editing, shot 2 mengetik prompt, shot 3 preview AI, shot 4 CTA.
  [AUDIO] Sinkronkan voice-over approved pada durasi lima belas detik.
  [CTA] Buat video promosimu sekarang.
  [NEGATIVE] Tanpa talent pria, tema fitness, perubahan produk, atau watermark.`
  assert.deepEqual(getVideoPromptIssues(prompt), [])
})

test('project terms mentioned only as negative exclusions cannot satisfy semantic matching', () => {
  const fitPro = `[BRIEF] FitPro workout transformation campaign for 15 seconds.
  [SCENE] A male athlete trains in a premium commercial gym.
  [CHARACTER] Keep the muscular fitness talent consistent.
  [PRODUCT] Show the FitPro calorie tracker and workout application.
  [ENVIRONMENT] Neon gym with energetic lighting.
  [STORYBOARD] Follow four fast-paced workout shots.
  [ACTION] Weightlifting, treadmill sprint, statistics, then subscription.
  [AUDIO] Synchronize the fitness voice-over.
  [CTA] Start your FitPro transformation.
  [NEGATIVE] Do not show UMKM owners or the AI Video Maker product.`
  const issues = getVideoPromptIssues(fitPro, {
    projectTerms: ['umkm', 'maker'],
    productTerms: ['aplikasi', 'maker'],
  })
  assert.deepEqual(issues.map(issue => issue.key), ['prompt_project_mismatch', 'prompt_product_mismatch'])
})

test('video output contract rejects corrupt provider bytes and incomplete metadata', () => {
  const corrupt = new Uint8Array(1024)
  assert.deepEqual(getVideoBinaryIssues(corrupt).map(issue => issue.key), ['invalid_video_container'])

  const validHeader = new Uint8Array(1024)
  validHeader.set(Buffer.from('....ftypisom'), 0)
  assert.deepEqual(getVideoBinaryIssues(validHeader), [])

  assert.deepEqual(
    getVideoOutputIssues({ id: 'video-id', path: 'project/video.mp4', filename: 'video.mp4', mime: 'video/mp4', size: 1024 }),
    [],
  )
  assert.deepEqual(
    getVideoOutputIssues({ filename: 'provider.html', mime: 'text/html', size: 12 }).map(issue => issue.key),
    ['incomplete_video_output', 'invalid_video_mime', 'invalid_video_size', 'invalid_video_extension'],
  )
})

test('runner validates prompt and video output before success statuses', async () => {
  const source = await readFile(new URL('../server/utils/runner.ts', import.meta.url), 'utf8')
  const promptRunner = source.slice(source.indexOf('export async function processPromptJob'), source.indexOf('export async function processImageJob'))
  assert.ok(promptRunner.indexOf('getVideoPromptIssues(outputText)') < promptRunner.indexOf("updateJobStatus(jobId, 'completed'"))
  assert.match(promptRunner, /addJobEvent\(jobId, 'validation_failed'/)

  const videoRunner = source.slice(source.indexOf('export async function processVideoJob'), source.indexOf('export async function processPublishRenderJob'))
  assert.ok(videoRunner.indexOf('getVideoOutputIssues(saveResult)') < videoRunner.indexOf("updateJobStatus(jobId, 'needs_review'"))
  assert.match(videoRunner, /getVideoBinaryIssues\(videoBuffer\)/)
  assert.match(videoRunner, /readMp4Dimensions\(videoBuffer\)/)
  assert.match(videoRunner, /generation_runs SET status='failed'/)
  assert.match(videoRunner, /addJobEvent\(jobId, 'validation_failed'/)
})

test('video routes run fail-closed preflight before creating jobs', async () => {
  for (const path of ['../server/routes/api/video/prompt.post.ts', '../server/routes/api/video/submit.post.ts']) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8')
    assert.ok(source.indexOf('await assertVideoPreflight') > -1)
    assert.ok(source.indexOf('await assertVideoPreflight') < source.indexOf('await createJob'))
  }
})

test('video page disables generation until server preflight passes', async () => {
  const source = await readFile(new URL('../app/pages/video.vue', import.meta.url), 'utf8')
  assert.match(source, /!preflightReady \|\| preflightLoading/)
  assert.match(source, /\/api\/video\/preflight/)
  assert.match(source, /if \(!await refreshPreflight\(\)\) return/)
  assert.match(source, /Generation gagal:/)
  assert.match(source, /job\?\.last_error/)
  assert.match(source, /const resolution = ref<'480p' \| '720p'>\('480p'\)/)
})

test('video API routes default omitted resolution to 480p', async () => {
  for (const path of ['../server/routes/api/video/preflight.post.ts', '../server/routes/api/video/prompt.post.ts', '../server/routes/api/video/submit.post.ts']) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8')
    assert.match(source, /resolution: z\.enum\(\['480p', '720p'\]\)\.optional\(\)\.default\('480p'\)/)
  }
})

test('queue displays full failure reason instead of a generic failure label', async () => {
  const source = await readFile(new URL('../app/pages/queue.vue', import.meta.url), 'utf8')
  assert.match(source, /\{\{ job\.last_error \}\}/)
  assert.match(source, /label: 'Alasan gagal'/)
  assert.match(source, /\{\{ formatStatus\(job\.status\) \}\}/)
  assert.match(source, /failed: 'Gagal'/)
})

test('job poller cannot process the same queued job concurrently', async () => {
  const source = await readFile(new URL('../server/plugins/poller.ts', import.meta.url), 'utf8')
  assert.match(source, /let pollInFlight = false/)
  assert.match(source, /if \(pollInFlight\) return/)
  assert.match(source, /finally \{\s*pollInFlight = false/)
})
