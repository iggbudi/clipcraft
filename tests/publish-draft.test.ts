import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { captionWithHashtags, parsePublishDraft } from '../server/utils/publish-draft.ts'

test('publish draft parser accepts bounded editable campaign fields', () => {
  const draft = parsePublishDraft(JSON.stringify({
    caption: 'Konten siap tayang untuk audiens utama.',
    hashtags: ['#Bisnis Indonesia', 'Video_Iklan', 'Video_Iklan'],
    cta: 'Coba sekarang',
    endCardText: 'Mulai hari ini',
    preset: '9:16',
  }))
  assert.deepEqual(draft.hashtags, ['BisnisIndonesia', 'Video_Iklan'])
  assert.equal(captionWithHashtags(draft.caption, draft.hashtags), 'Konten siap tayang untuk audiens utama.\n\n#BisnisIndonesia #Video_Iklan')
})

test('publish draft parser rejects commentary and unknown fields', () => {
  assert.throws(() => parsePublishDraft('Here is your draft'))
  assert.throws(() => parsePublishDraft(JSON.stringify({ caption: 'x', hashtags: ['tag'], cta: 'x', endCardText: 'x', preset: '9:16', extra: true })))
})

test('publish page auto-fills an LLM draft but preserves editable controls', async () => {
  const [page, route, template] = await Promise.all([
    readFile(new URL('../app/pages/publish.vue', import.meta.url), 'utf8'),
    readFile(new URL('../server/routes/api/publish-copy.post.ts', import.meta.url), 'utf8'),
    readFile(new URL('../prompts/publish-draft.md', import.meta.url), 'utf8'),
  ])
  assert.match(page, /await generateCopy\(\{fillOnly:true\}\)/)
  assert.match(page, /v-model="pack\.caption"/)
  assert.match(page, /v-model="pack\.cta"/)
  assert.match(page, /v-model="pack\.endCardText"/)
  assert.match(page, /v-model="pack\.subtitle"/)
  assert.match(page, /Analisis Ulang dengan AI/)
  assert.match(route, /callPromptLlm/)
  assert.match(route, /template_key='publish_draft_v1'/)
  assert.match(route, /fingerprint/)
  assert.match(template, /Return ONLY a valid JSON object/)
})
