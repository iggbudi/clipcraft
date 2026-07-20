import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

test('app restores the active project before the first page render', async () => {
  const app = await readFile(new URL('../app/app.vue', import.meta.url), 'utf8')
  const layout = await readFile(new URL('../app/layouts/default.vue', import.meta.url), 'utf8')

  assert.match(app, /useState<string>\('active-project-id',[\s\S]*localStorage\.getItem\('clipcraft_selected_project'\)/)
  assert.match(app, /<NuxtPage :page-key="`\$\{route\.fullPath\}:\$\{activeProjectId \|\| 'no-project'\}`" \/>/)
  assert.doesNotMatch(app, /<NuxtPage :key=/)
  assert.match(layout, /const selectedProjectId = ref\(activeProjectId\.value\)/)
})

test('changing projects updates the page key before waiting for pipeline data', async () => {
  const layout = await readFile(new URL('../app/layouts/default.vue', import.meta.url), 'utf8')
  const updateState = layout.indexOf('activeProjectId.value = selectedProjectId.value', layout.indexOf('async function onProjectChange'))
  const fetchPipeline = layout.indexOf('await fetchPipeline()', layout.indexOf('async function onProjectChange'))

  assert.ok(updateState > -1)
  assert.ok(fetchPipeline > updateState)
})

test('opening a project card synchronizes the active sidebar selection', async () => {
  const [layout, projectList] = await Promise.all([
    readFile(new URL('../app/layouts/default.vue', import.meta.url), 'utf8'),
    readFile(new URL('../app/pages/projects/index.vue', import.meta.url), 'utf8'),
  ])

  assert.match(projectList, /@click="selectProject\(project\.id\)"/)
  assert.match(projectList, /activeProjectId\.value = projectId/)
  assert.match(layout, /watch\(activeProjectId, projectId =>/)
  assert.match(layout, /selectedProjectId\.value = projectId/)
})
