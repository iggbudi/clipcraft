import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import {
  buildVideoPromptContract,
  compactVideoProviderPrompt,
  formatVideoContextForPrompt,
  getVideoContextInputRefs,
} from '../server/utils/video-prompt-assembly.ts'
import { getVideoPromptIssues } from '../server/utils/video-preflight.ts'

const context = {
  projectId: 'project-ai-video',
  project: { id: 'project-ai-video', name: 'AI Video Maker', brief: 'Iklan AI Video Maker untuk UMKM Indonesia', cta: 'Buat video sekarang' },
  variation: { key: 'default' },
  videoSettings: { provider: 'kie', model: 'grok-imagine/image-to-video', duration: 15, aspectRatio: '9:16', resolution: '480p' },
  scene: { id: 'scene-1', concept: 'Pemilik UMKM membuat iklan dengan AI', timeline: [{ time: '0-3s', action: 'Hook' }], dialogue: 'Buat iklan lebih cepat', ending: 'CTA', productionNotes: 'Talent perempuan', activeVersion: {} },
  identities: {
    character: { id: 'character-1', description: 'Talent perempuan Indonesia', prompt: { id: 'character-prompt', outputText: 'Talent perempuan Indonesia' } },
    product: { id: 'product-1', description: 'Aplikasi AI Video Maker', prompt: { id: 'product-prompt', outputText: 'Antarmuka AI Video Maker' } },
    environment: { id: 'environment-1', description: 'Home-office UMKM', prompt: { id: 'environment-prompt', outputText: 'Meja kerja UMKM' } },
  },
  storyboard: { id: 'storyboard-1', description: 'Empat shot approved', prompt: { id: 'storyboard-prompt', outputText: 'Urutan hook, demo, hasil, CTA' } },
  audio: { fitted: { id: 'audio-fitted' }, source: { id: 'audio-raw' }, script: { id: 'audio-prompt', outputText: 'Buat video promosimu sekarang' }, actualDuration: 15, voice: 'voice-id' },
  creativeVersion: null,
  regeneration: null,
  requestedInputs: { referenceAssetIds: ['character-1', 'storyboard-1'], operatorInstruction: null },
} as any

test('video prompt assembly exposes approved data and provider settings behind a trust boundary', () => {
  const input = formatVideoContextForPrompt(context)
  assert.match(input, /<approved_video_context>/)
  assert.match(input, /grok-imagine\/image-to-video/)
  assert.match(input, /"duration":15/)
  assert.match(input, /"aspectRatio":"9:16"/)
  assert.match(input, /"resolution":"480p"/)
  assert.match(input, /AI Video Maker/)
  assert.doesNotMatch(input, /Generate a Seedance 2 video prompt for the scene/)
})

test('oversized video prompts are compacted while preserving every required section', () => {
  const headings = ['BRIEF', 'SCENE', 'CHARACTER', 'PRODUCT', 'ENVIRONMENT', 'STORYBOARD', 'ACTION', 'AUDIO', 'CTA', 'NEGATIVE']
  const oversized = headings.map(heading => `[${heading}]\n${`${heading} detail `.repeat(90)}`).join('\n\n')
  const compacted = compactVideoProviderPrompt(oversized)

  assert.ok(compacted.length <= 4_800)
  for (const heading of headings) assert.ok(compacted.includes(`[${heading}]`))
})

test('video prompt lineage contains all source records and immutable snapshot', () => {
  assert.deepEqual(getVideoContextInputRefs(context, 'snapshot-1'), [
    'project-ai-video', 'scene-1', 'character-1', 'character-prompt', 'product-1', 'product-prompt',
    'environment-1', 'environment-prompt', 'storyboard-1', 'storyboard-prompt', 'audio-fitted', 'audio-raw',
    'audio-prompt', 'snapshot-1',
  ])
})

test('video prompt assembly supports an approved audio script before fitted audio exists', () => {
  const scriptOnlyContext = {
    ...context,
    audio: { ...context.audio, fitted: null, source: null, actualDuration: null, voice: null },
  }

  assert.doesNotThrow(() => formatVideoContextForPrompt(scriptOnlyContext))
  assert.deepEqual(getVideoContextInputRefs(scriptOnlyContext, 'snapshot-1'), [
    'project-ai-video', 'scene-1', 'character-1', 'character-prompt', 'product-1', 'product-prompt',
    'environment-1', 'environment-prompt', 'storyboard-1', 'storyboard-prompt', 'audio-prompt', 'snapshot-1',
  ])
})

test('semantic contract rejects missing sections and unrelated FitPro output', () => {
  const contract = buildVideoPromptContract(context)
  const unrelated = `[BRIEF] FitPro workout app [SCENE] Pria berolahraga [CHARACTER] Atlet pria [PRODUCT] FitPro [ENVIRONMENT] Gym [STORYBOARD] Workout [ACTION] Angkat beban [AUDIO] Musik [CTA] Join FitPro [NEGATIVE] None`
  const keys = getVideoPromptIssues(unrelated, contract).map(issue => issue.key)
  assert.ok(keys.includes('prompt_project_mismatch'))
  assert.ok(keys.includes('prompt_product_mismatch'))
})

test('runtime template is provider-aware while retaining only the legacy database key', async () => {
  const template = await readFile(new URL('../prompts/video-prompt.md', import.meta.url), 'utf8')
  const seed = await readFile(new URL('../server/plugins/seed-prompts.ts', import.meta.url), 'utf8')
  assert.match(template, /active model is Grok Imagine/)
  assert.doesNotMatch(template, /specialist for Seedance|structured Seedance/)
  assert.match(seed, /Legacy key retained/)
})
