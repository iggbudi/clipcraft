import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parseSceneOutput, safeJsonArray, sanitizeSceneText } from '../server/utils/scene-security.ts'

test('scene text strips markup and control characters', () => {
  assert.equal(sanitizeSceneText('<script>alert(1)</script>Hi\u0000'), 'alert(1)Hi')
})

test('structured scene output is validated and sanitized', () => {
  const scene = parseSceneOutput(JSON.stringify({ concept: '<b>Sale</b>', timeline: [{ shot: '<img src=x>' }], dialogue: '<script>x</script>Hello', hooks: ['<em>Buy</em>'] }))
  assert.equal(scene.concept, 'Sale')
  assert.equal(scene.dialogue, 'xHello')
  assert.deepEqual(scene.timeline, [{ shot: '' }])
  assert.deepEqual(scene.hooks, ['Buy'])
})

test('invalid scene JSON and non-array stored JSON fail safely', () => {
  assert.throws(() => parseSceneOutput('{broken'), /invalid JSON/)
  assert.deepEqual(safeJsonArray('{"not":"array"}'), [])
  assert.deepEqual(safeJsonArray('not-json'), [])
})

test('scene generation uses the persisted project duration instead of a 20-second request default', async () => {
  const route = await readFile(new URL('../server/routes/api/scenes/generate.post.ts', import.meta.url), 'utf8')
  assert.doesNotMatch(route, /duration: z\.number\(\)[^\n]+default\(20\)/)
  assert.match(route, /const storedProjectDuration = Number\(project\.duration\)/)
  assert.match(route, /Duration: \$\{effectiveDuration\} seconds/)
  assert.match(route, /targetDuration: effectiveDuration/)
})
