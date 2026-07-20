import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

test('library picker copies an explicit asset into the active project', async () => {
  const picker = await readFile(new URL('../app/components/AssetLibraryPicker.vue', import.meta.url), 'utf8')
  assert.match(picker, /libraryProjectId: props\.projectId/)
  assert.match(picker, /libraryType: props\.type/)
  assert.match(picker, /\/api\/assets\/\$\{encodeURIComponent\(asset\.id\)\}\/copy/)
  assert.match(picker, /targetProjectId: props\.projectId/)
  assert.match(picker, /emit\('selected', copied\)/)
})

test('upload and identity studios expose library reuse without forcing upload', async () => {
  const upload = await readFile(new URL('../app/components/UploadPicker.vue', import.meta.url), 'utf8')
  assert.match(upload, /Unggah baru/)
  assert.match(upload, /Dari pustaka/)
  assert.match(upload, /<AssetLibraryPicker/)

  const studio = await readFile(new URL('../app/components/ReferenceStudio.vue', import.meta.url), 'utf8')
  assert.match(studio, /Gunakan aset lama/)
  assert.match(studio, /<AssetLibraryPicker/)
  assert.match(studio, /selectedRefs\.value=\[asset\.id\]/)
  assert.match(studio, /await persistSelection\(\)/)
})

test('library copy remains project scoped and does not reuse cross-project paths', async () => {
  const route = await readFile(new URL('../server/routes/api/assets/[id]/copy.post.ts', import.meta.url), 'utf8')
  assert.match(route, /await ensureProject\(targetProjectId\)/)
  assert.match(route, /const sourcePath = getFilePath/)
  assert.match(route, /await saveFile\(await readFile\(sourcePath\).*targetProjectId\)/)
  assert.match(route, /librarySourceAssetId/)
  assert.match(route, /librarySourceProjectId/)
  assert.ok(route.indexOf('await saveFile') < route.indexOf('INSERT INTO assets'))
})

test('library listing validates project exclusion and media filters', async () => {
  const route = await readFile(new URL('../server/routes/api/assets/index.ts', import.meta.url), 'utf8')
  assert.match(route, /\(assets\.project_id != \? OR assets\.type != \?\)/)
  assert.match(route, /assets\.mime LIKE \?/)
  assert.match(route, /\['image\/', 'audio\/', 'video\/'\]\.includes\(mimePrefix\)/)
  assert.match(route, /projects\.name AS project_name/)
})
