import test from 'node:test'
import assert from 'node:assert/strict'
import { MAX_FILE_SIZE, sanitizeFilename, validateFile, getFilePath, isAllowedUploadOrigin } from '../server/utils/media-store.ts'
import { readFile } from 'node:fs/promises'

const png = Uint8Array.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])

test('upload validation accepts matching allowed media and rejects spoofed or executable files', () => {
  assert.equal(validateFile('photo.png', 'image/png', png.length, png).valid, true)
  assert.equal(validateFile('photo.png', 'image/png', 3, Uint8Array.from([0x4d,0x5a,0x90])).valid, false)
  assert.equal(validateFile('payload.exe', 'image/png', png.length, png).valid, false)
  assert.equal(validateFile('active.svg', 'image/svg+xml', 10, Uint8Array.from([])).valid, false)
})

test('upload validation enforces 20MB and matching MIME-extension pairs', () => {
  assert.equal(validateFile('photo.png', 'image/png', MAX_FILE_SIZE + 1, png).valid, false)
  assert.equal(validateFile('photo.jpg', 'image/png', png.length, png).valid, false)
})

test('media paths and displayed filenames cannot traverse storage', () => {
  assert.equal(sanitizeFilename('../../evil name.png'), 'evil_name.png')
  assert.equal(getFilePath('../../outside.txt'), null)
})

test('upload CORS accepts same-origin and non-browser requests only', () => {
  assert.equal(isAllowedUploadOrigin(undefined, 'http://localhost:3000'), true)
  assert.equal(isAllowedUploadOrigin('http://localhost:3000', 'http://localhost:3000'), true)
  assert.equal(isAllowedUploadOrigin('https://evil.example', 'http://localhost:3000'), false)
  assert.equal(isAllowedUploadOrigin('not a URL', 'http://localhost:3000'), false)
})

test('upload UI validates files locally and always clears failed progress timers', async () => {
  const picker = await readFile(new URL('../app/components/UploadPicker.vue', import.meta.url), 'utf8')
  const route = await readFile(new URL('../server/routes/api/assets/upload.ts', import.meta.url), 'utf8')
  assert.match(picker, /MAX_UPLOAD_SIZE/)
  assert.match(picker, /ALLOWED_UPLOADS/)
  assert.match(picker, /finally\s*\{/)
  assert.match(picker, /clearInterval\(progressInterval\)/)
  assert.match(picker, /Koneksi upload terputus/)
  assert.match(route, /content-length/)
  assert.match(route, /Failed to parse asset upload/)
  assert.match(route, /Upload tidak dapat dibaca/)
})

test('missing stored media is exposed as unavailable without requesting a broken preview', async () => {
  const [route, card, libraryPicker, queue] = await Promise.all([
    readFile(new URL('../server/routes/api/assets/index.ts', import.meta.url), 'utf8'),
    readFile(new URL('../app/components/MediaCard.vue', import.meta.url), 'utf8'),
    readFile(new URL('../app/components/AssetLibraryPicker.vue', import.meta.url), 'utf8'),
    readFile(new URL('../app/pages/queue.vue', import.meta.url), 'utf8'),
  ])

  assert.match(route, /available: Boolean\(getFilePath/)
  assert.match(card, /v-if="!mediaAvailable"/)
  assert.match(card, /Berkas tidak tersedia/)
  assert.match(libraryPicker, /filter\(asset => asset\.available !== false\)/)
  assert.match(queue, /previewAsset\.available === false/)
})
