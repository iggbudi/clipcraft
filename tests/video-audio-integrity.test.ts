import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import {
  AUDIO_CORRELATION_THRESHOLD,
  buildAudioFingerprint,
  buildFittedAudioMuxArgs,
  maxFingerprintCorrelation,
  assertAudioCorrelation,
} from '../server/utils/video-audio-policy.ts'
import { getVideoModelCapability, VIDEO_MODEL_CAPABILITIES } from '../server/utils/video-capabilities.ts'

function pcmFromEnvelope(envelope: number[]) {
  const buffer = Buffer.alloc(envelope.length * 800 * 2)
  envelope.forEach((amplitude, window) => {
    for (let index = 0; index < 800; index++) {
      const sample = Math.round(Math.sin(index / 10) * amplitude * 20_000)
      buffer.writeInt16LE(sample, (window * 800 + index) * 2)
    }
  })
  return buffer
}

test('Grok capability preserves provider-generated audio', () => {
  assert.deepEqual(Object.keys(VIDEO_MODEL_CAPABILITIES).filter(model => model.startsWith('grok-imagine/')), [
    'grok-imagine/text-to-video',
    'grok-imagine/image-to-video',
  ])
  const capability = getVideoModelCapability('grok-imagine-video-1-5-preview', true)
  assert.equal(capability.nativeAudioInput, false)
  assert.equal(capability.outputMayContainGeneratedAudio, true)
  assert.equal(capability.finalAudioStrategy, 'provider_audio')
  assert.equal(capability.maxImageReferences, 1)
})

test('mux maps only provider video and approved fitted audio with explicit normalization and duration', () => {
  const args = buildFittedAudioMuxArgs('provider.mp4', 'approved.mp3', 'final.mp4', 15)
  assert.deepEqual(args.slice(args.indexOf('-map'), args.indexOf('-c:v')), ['-map', '0:v:0', '-map', '1:a:0'])
  assert.ok(args.includes('loudnorm=I=-16:LRA=11:TP=-1.5'))
  assert.ok(args.includes('192k'))
  assert.ok(args.includes('48000'))
  assert.ok(args.includes('15'))
  assert.ok(!args.includes('-shortest'))
})

test('audio fingerprint correlation survives loudness scaling and rejects unrelated dynamics', () => {
  const source = buildAudioFingerprint(pcmFromEnvelope([.1, .4, .8, .2, .6, .9, .3, .7]))
  const scaled = buildAudioFingerprint(pcmFromEnvelope([.05, .2, .4, .1, .3, .45, .15, .35]))
  const unrelated = buildAudioFingerprint(pcmFromEnvelope([.9, .1, .2, .8, .3, .1, .7, .2]))
  assert.ok(maxFingerprintCorrelation(source.values, scaled.values, 0) >= AUDIO_CORRELATION_THRESHOLD)
  const unrelatedCorrelation = maxFingerprintCorrelation(source.values, unrelated.values, 0)
  assert.ok(unrelatedCorrelation < AUDIO_CORRELATION_THRESHOLD)
  assert.throws(() => assertAudioCorrelation(unrelatedCorrelation), /gagal fingerprint verification/)
  assert.match(source.hash, /^[a-f0-9]{64}$/)
})

test('video runner preserves provider audio and never sends fitted audio to the provider', async () => {
  const runner = await readFile(new URL('../server/utils/runner.ts', import.meta.url), 'utf8')
  const audioRuntime = await readFile(new URL('../server/utils/video-audio.ts', import.meta.url), 'utf8')
  const video = runner.slice(runner.indexOf('export async function processVideoJob'), runner.indexOf('export async function processPublishRenderJob'))
  assert.doesNotMatch(video, /muxAndVerifyFittedAudio/)
  assert.ok(video.indexOf('provider_audio_preserved') < video.indexOf("updateJobStatus(jobId, 'needs_review'"))
  assert.doesNotMatch(video.slice(video.indexOf('submitKieVideoJob'), video.indexOf('// Update job with Kie task ID')), /audio:/)
  assert.match(video, /strategy: 'provider_generated_audio'/)
  assert.match(video, /audioVerification/)
  assert.match(audioRuntime, /finalAudioChecksum/)
})

test('provider capability documentation matches runtime verification contract', async () => {
  const docs = await readFile(new URL('../docs/video-provider-capabilities.md', import.meta.url), 'utf8')
  assert.match(docs, /grok-imagine\/image-to-video/)
  assert.match(docs, /Native audio input/)
  assert.match(docs, /I=-16/)
  assert.match(docs, /0\.90/)
})
