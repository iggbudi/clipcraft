import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { constrainAudioScript, normalizeIndonesianPronunciation, sanitizeTurboTtsScript } from '../server/utils/audio-script.ts'

test('image runner uploads local references before submitting to Kie', async () => {
  const source = await readFile(new URL('../server/utils/runner.ts', import.meta.url), 'utf8')
  assert.match(source, /uploadKieFile\(filePath, mime\)/)
  assert.doesNotMatch(source.slice(source.indexOf('export async function processImageJob'), source.indexOf('export async function processAudioJob')), /localhost:3000/)
})

test('character image generation remains locked until the tracked job ends', async () => {
  const source = await readFile(new URL('../app/components/ReferenceStudio.vue', import.meta.url), 'utf8')
  const generateImage = source.slice(source.indexOf('async function generateImage'), source.indexOf('async function pollJob'))
  assert.match(generateImage, /if \(generatingImage\.value\) return/)
  assert.doesNotMatch(generateImage, /generatingImage\.value = false\s*\n\s*trackJob/)
  assert.match(generateImage, /completed:[\s\S]*finishImageGeneration/)
  assert.match(generateImage, /failed:\(\)=>finishImageGeneration/)
})

test('image runner resumes an interrupted Kie task without submitting a duplicate', async () => {
  const source = await readFile(new URL('../server/utils/runner.ts', import.meta.url), 'utf8')
  const imageRunner = source.slice(source.indexOf('export async function processImageJob'), source.indexOf('export async function processAudioJob'))
  const poller = source.slice(source.indexOf('export async function runJobPoller'))

  assert.match(imageRunner, /existingMetadata\.kieTaskId/)
  assert.match(imageRunner, /canResume[\s\S]*\? \{ taskId: resumableTaskId, provider: 'kie' \}[\s\S]*: await submitKieImageJob/)
  assert.match(imageRunner, /addJobEvent\(jobId, 'resumed'/)
  assert.match(poller, /status = 'running' AND kind = 'image'/)
  assert.match(poller, /CASE WHEN status = 'running' THEN 0 ELSE 1 END/)
})

test('creative editor autofills identity stages and hides storyboard-only fields', async () => {
  const source = await readFile(new URL('../app/components/CreativeEditor.vue', import.meta.url), 'utf8')
  assert.match(source, /function fillFromAi\(\)/)
  assert.match(source, /v-if="!isIdentityStage"/)
  assert.match(source, /Isi dari hasil AI/)
})

test('audio page is limited to script creation and editing', async () => {
  const source = await readFile(new URL('../app/pages/audio.vue', import.meta.url), 'utf8')
  const template = source.slice(0, source.indexOf('<script setup'))
  assert.match(template, /Buat Naskah Suara/)
  assert.match(template, /Edit Naskah Suara/)
  assert.doesNotMatch(template, /Buat Audio|Audio Mentah|Sesuaikan Durasi|ReviewPanel/)
})

test('audio script button stays disabled with a progress label until the tracked job settles', async () => {
  const source = await readFile(new URL('../app/pages/audio.vue', import.meta.url), 'utf8')
  const generateScript = source.slice(source.indexOf('async function generateAudioScript'), source.indexOf('function getRequestErrorMessage'))
  assert.match(source, /generatingScript \? 'Membuat naskah Audio\.\.\.'/)
  assert.match(source, /:disabled="!stageAllowed \|\| !selectedSceneId \|\| generatingScript"/)
  assert.match(generateScript, /if \(!selectedSceneId\.value \|\| generatingScript\.value\) return/)
  assert.doesNotMatch(generateScript, /generatingScript\.value=false\s*\n\s*trackJob/)
  assert.match(generateScript, /completed:async\(\)=>[\s\S]*generatingScript\.value=false/)
  assert.match(generateScript, /failed:\(\)=>\{ generatingScript\.value=false \}/)
})

test('audio script explains a missing storyboard approval before submitting', async () => {
  const source = await readFile(new URL('../app/pages/audio.vue', import.meta.url), 'utf8')
  const generateScript = source.slice(source.indexOf('async function generateAudioScript'), source.indexOf('async function generateAudio()'))
  assert.match(source, /stageBlocker/)
  assert.match(generateScript, /await refreshStageGate\(\)/)
  assert.match(generateScript, /if \(!stageAllowed\.value\) throw new Error\(stageBlocker\.value\)/)
  assert.match(source, /Setujui tahap \$\{missing\.join\(', '\)\} terlebih dahulu/)
})

test('audio page lets the operator save an edited script before TTS', async () => {
  const page = await readFile(new URL('../app/pages/audio.vue', import.meta.url), 'utf8')
  const route = await readFile(new URL('../server/routes/api/audio/script-edit.post.ts', import.meta.url), 'utf8')
  assert.match(page, /v-model="editableScript"/)
  assert.match(page, /\/api\/audio\/script-edit/)
  assert.match(page, /Simpan perubahan naskah terlebih dahulu/)
  assert.match(page, /fetchProjectDuration\(\)/)
  assert.match(route, /sourcePromptRecordId/)
  assert.match(route, /sanitizeTurboTtsScript\(outputText\)/)
  assert.match(route, /model, provider[\s\S]*'user-edited', 'operator'/)
})

test('Kie turbo audio alias is normalized to the supported full model name', async () => {
  const source = await readFile(new URL('../server/utils/kie.ts', import.meta.url), 'utf8')
  assert.match(source, /trimmed === 'text-to-speech-turbo-2-5'/)
  assert.match(source, /return 'elevenlabs\/text-to-speech-turbo-2-5'/)
})

test('Turbo TTS strips performance tags instead of speaking them', () => {
  const script = '[warm] Jujur, aku tuh paling males. [pause 0.3s] [serious] Lama dan ribet. [normal pace] Lanjut.'
  assert.equal(sanitizeTurboTtsScript(script), 'Jujur, aku tuh paling males. Lama dan ribet. Lanjut.')
})

test('15-second audio is capped at 33 words', () => {
  const longScript = Array.from({ length: 60 }, (_, index) => `kata${index + 1}`).join(' ')
  assert.equal(constrainAudioScript(longScript, 15).split(/\s+/).length, 33)
})

test('Indonesian pronunciation expands UMKM before TTS', () => {
  assert.equal(
    normalizeIndonesianPronunciation('Solusi untuk UMKM Indonesia.'),
    'Solusi untuk usaha mikro, kecil, dan menengah Indonesia.',
  )
})

test('video page separates prompt review from credit-consuming video generation', async () => {
  const source = await readFile(new URL('../app/pages/video.vue', import.meta.url), 'utf8')
  assert.match(source, /@click="prepareVideoPrompt"/)
  assert.match(source, /@click="createVideo"/)
  assert.match(source, /Prompt yang akan dikirim ke provider/)
  assert.match(source, /Buat Video dengan Prompt Ini/)
  assert.match(source, /<details class="advanced">/)
  assert.doesNotMatch(source, /<CreativeEditor/)
  assert.match(source, /failed:\(job\) => finishPromptWithError\(job\?\.last_error/)
  assert.match(source, /creatingVideo\.value = false/)
})

test('Grok video uses current Kie model names and required payload fields', async () => {
  const source = await readFile(new URL('../server/utils/kie.ts', import.meta.url), 'utf8')
  const contract = await readFile(new URL('../server/utils/video-provider-contract.ts', import.meta.url), 'utf8')
  const capability = await readFile(new URL('../server/utils/video-capabilities.ts', import.meta.url), 'utf8')
  assert.match(capability, /'grok-imagine\/text-to-video'/)
  assert.match(capability, /'grok-imagine\/image-to-video'/)
  assert.match(contract, /mode: 'normal'/)
  assert.match(contract, /const resolution = params\.resolution \|\| '480p'/)
  assert.match(contract, /resolution,\s*nsfw_checker/)
  assert.match(contract, /image_urls: params\.imageUrls/)
  assert.match(source, /buildVideoProviderContract/)
})
