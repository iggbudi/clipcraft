import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import {
  assertProviderMediaUrl,
  buildVideoProviderContract,
  sanitizeProviderSnapshot,
} from '../server/utils/video-provider-contract.ts'

const aliases = [
  'grok-imagine-video-1-5-preview',
  'grok-imagine-video',
  'grok-imagine/text-to-video',
  'grok-imagine/image-to-video',
]

for (const alias of aliases) {
  test(`video provider alias ${alias} resolves explicitly to continuity-safe image mode`, () => {
    const contract = buildVideoProviderContract({
      requestedModel: alias,
      prompt: 'Approved UMKM campaign prompt',
      imageUrls: ['https://cdn.kie.ai/storyboard.png?token=signed-secret'],
      duration: 15,
      aspectRatio: '9:16',
      resolution: '480p',
    })
    assert.equal(contract.normalizedModel, 'grok-imagine/image-to-video')
    assert.equal(contract.mode, 'image-to-video')
    assert.equal(contract.modeReason, 'approved_reference_set_requires_image_to_video')
    assert.equal(contract.payload.input.image_urls?.length, 1)
    assert.equal(contract.payload.input.resolution, '480p')
  })
}

test('identity continuity rejects text-to-video when references are absent', () => {
  assert.throws(() => buildVideoProviderContract({
    requestedModel: 'grok-imagine/text-to-video', prompt: 'Prompt', imageUrls: [], duration: 15, aspectRatio: '9:16',
  }), /requires image-to-video/)
})

test('provider contract rejects oversized prompts before calling Kie', () => {
  assert.throws(() => buildVideoProviderContract({
    requestedModel: 'grok-imagine/image-to-video', prompt: 'x'.repeat(5_001),
    imageUrls: ['https://cdn.kie.ai/storyboard.png'], duration: 15, aspectRatio: '9:16',
  }), /prompt must contain 1-5000 characters/)
})

test('provider contract defaults requests to 480p and rejects unknown resolution', () => {
  const base = { requestedModel: 'grok-imagine/image-to-video', prompt: 'Prompt', imageUrls: ['https://cdn.kie.ai/storyboard.png'], duration: 15, aspectRatio: '9:16' }
  assert.equal(buildVideoProviderContract(base).payload.input.resolution, '480p')
  assert.throws(() => buildVideoProviderContract({ ...base, resolution: '1080p' as any }), /does not support resolution/)
})

test('provider URL boundary blocks local/private URLs and allows only explicit local test origin', () => {
  assert.throws(() => assertProviderMediaUrl('http://localhost:3000/file.png'), /HTTPS|private/)
  assert.throws(() => assertProviderMediaUrl('https://192.168.1.20/file.png'), /private/)
  assert.equal(
    assertProviderMediaUrl('http://127.0.0.1:3222/file.png', 'http://127.0.0.1:3222'),
    'http://127.0.0.1:3222/file.png',
  )
})

test('provider audit snapshot redacts signed URLs, secrets, and raw prompt text', () => {
  const snapshot = sanitizeProviderSnapshot({
    authorization: 'Bearer secret',
    input: { prompt: 'private campaign prompt', image_urls: ['https://cdn.kie.ai/ref.png?token=secret#x'] },
  })
  assert.equal(snapshot.authorization, '[REDACTED]')
  assert.match(snapshot.input.prompt.sha256, /^[a-f0-9]{64}$/)
  assert.equal(snapshot.input.prompt.length, 23)
  assert.equal(snapshot.input.image_urls[0], 'https://cdn.kie.ai/ref.png')
  assert.doesNotMatch(JSON.stringify(snapshot), /private campaign|token=|Bearer secret/)
})

test('runner uploads project media and persists actual provider contract on generation run', async () => {
  const runner = await readFile(new URL('../server/utils/runner.ts', import.meta.url), 'utf8')
  const video = runner.slice(runner.indexOf('export async function processVideoJob'), runner.indexOf('export async function processPublishRenderJob'))
  assert.match(video, /uploadKieFile\(filePath, mime\)/)
  assert.doesNotMatch(video, /localhost:3000/)
  assert.match(video, /provider_request_snapshot/)
  assert.match(video, /provider_response_snapshot/)
  assert.match(video, /provider_submitted/)
  assert.match(video, /redirect: 'error'/)
  assert.match(video, /content type is not video\/mp4/)
  assert.match(video, /genericBinaryTypes = new Set\(\['', 'application\/octet-stream', 'binary\/octet-stream'\]\)/)
  assert.match(video, /provider_output_header_missing/)
  assert.match(video, /videoBuffer\.length > 20 \* 1024 \* 1024/)
  assert.ok(video.indexOf('Buffer.from(await videoResponse.arrayBuffer())') < video.indexOf('getVideoBinaryIssues(videoBuffer)'))
})

test('provider contract migration makes normalized mode and snapshots auditable', async () => {
  const migration = await readFile(new URL('../server/db/migrations/006_video_provider_contracts.sql', import.meta.url), 'utf8')
  for (const column of ['provider_model', 'provider_mode', 'provider_task_id', 'provider_request_snapshot', 'provider_response_snapshot']) {
    assert.ok(migration.includes(column))
  }
})

test('Seedance 2 supports ordered image continuity and no-video-input pricing', () => {
  const contract = buildVideoProviderContract({ requestedModel: 'bytedance/seedance-2', prompt: 'Create a consistent vertical product video with the approved actor and interface.', imageUrls: ['https://cdn.example.com/character.png', 'https://cdn.example.com/storyboard.png'], duration: 10, aspectRatio: '9:16', resolution: '720p' })
  assert.equal(contract.normalizedModel, 'bytedance/seedance-2')
  assert.equal(contract.capability.maxImageReferences, 4)
  assert.equal(contract.capability.creditsPerSecond['480p'], 19)
  assert.equal(contract.capability.creditsPerSecond['720p'], 41)
})
