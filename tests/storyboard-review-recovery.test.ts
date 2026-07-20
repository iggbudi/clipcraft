import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

test('storyboard restores the generating job so review remains available after reload', async () => {
  const page = await readFile(new URL('../app/pages/storyboard.vue', import.meta.url), 'utf8')
  const fetchLatestImage = page.slice(
    page.indexOf('async function fetchLatestImage'),
    page.indexOf('async function createStoryboard'),
  )

  assert.match(page, /<ReviewPanel v-if="latestImageJobId"/)
  assert.match(fetchLatestImage, /\/api\/jobs\?projectId=/)
  assert.match(fetchLatestImage, /newestJob\?\.status==='needs_review'/)
  assert.match(fetchLatestImage, /reviewCandidate\|\|images\.find\(asset=>asset\.is_active\)/)
  assert.match(fetchLatestImage, /displayedJob\?\.status==='needs_review'/)
  assert.match(fetchLatestImage, /fetchLatestPrompt\(String\(metadata\.promptRecordId\|\|''\)\)/)
})

test('storyboard hard refresh prefers only the newest pending review over the approved version', async () => {
  const page = await readFile(new URL('../app/pages/storyboard.vue', import.meta.url), 'utf8')
  assert.match(page, /const newestJob=storyboardJobs\[0\]/)
  assert.match(page, /Versi terbaru menunggu review/)
  assert.doesNotMatch(page, /Promise\.all\(\[fetchScenes\(\),fetchLatestPrompt\(\),fetchLatestImage\(\)\]\)/)
})

test('storyboard image uses the prompt record produced by the just-completed job', async () => {
  const page = await readFile(new URL('../app/pages/storyboard.vue', import.meta.url), 'utf8')
  assert.match(page, /fetchLatestPrompt\(preferredPromptId=''\)/)
  assert.match(page, /prompts\.find\(prompt=>prompt\.id===preferredPromptId\)/)
  assert.match(page, /metadata\.promptRecordId/)
  assert.match(page, /await fetchLatestPrompt\(String\(metadata\.promptRecordId\|\|''\)\)/)
})
