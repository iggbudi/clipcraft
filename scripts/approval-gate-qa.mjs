import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'

const directory = mkdtempSync(join(tmpdir(), 'clipcraft-gate-'))
const port = 3219
const base = `http://127.0.0.1:${port}`
let logs = ''
const server = spawn(process.execPath, ['.output/server/index.mjs'], {
  cwd: process.cwd(),
  env: { ...process.env, NITRO_HOST: '127.0.0.1', NITRO_PORT: String(port), CLIPCRAFT_DB_PATH: join(directory, 'gate.db'), DRY_RUN: 'true', PROMPT_LLM_API_KEY: '', KIE_API_KEY: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
server.stdout.on('data', chunk => { logs += chunk })
server.stderr.on('data', chunk => { logs += chunk })

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt++) {
    try { const response = await fetch(`${base}/api/projects`); if (response.ok) return } catch {}
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  throw new Error(`Server did not start:\n${logs.slice(-2000)}`)
}

async function post(path, body) {
  const response = await fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  let payload = {}
  try { payload = await response.json() } catch {}
  return { response, payload }
}

function assertGate(result, expectedMissing) {
  assert.equal(result.response.status, 409)
  const missing = result.payload?.data?.missing || result.payload?.data?.data?.missing || []
  assert.deepEqual(missing, expectedMissing)
  assert.match(String(result.payload?.message || result.payload?.statusMessage || ''), /Tahap wajib belum disetujui/)
}

try {
  await waitForServer()
  const created = await post('/api/projects', { name: 'Approval Gate QA', brief: 'Isolated gate test', campaignObjective: 'awareness', platforms: ['tiktok'] })
  assert.equal(created.response.status, 200)
  const projectId = created.payload.id
  assert.ok(projectId)

  assertGate(await post('/api/scenes/generate', { projectId }), ['character', 'product', 'environment'])
  assertGate(await post('/api/video/prompt', { projectId }), ['character', 'product', 'environment', 'scene', 'storyboard', 'audio'])

  const jobsResponse = await fetch(`${base}/api/jobs?projectId=${projectId}`)
  assert.equal(jobsResponse.status, 200)
  assert.deepEqual(await jobsResponse.json(), [])
  console.log('Approval gate QA passed: Scene and Video blocked before job/provider creation')
} finally {
  server.kill('SIGTERM')
  await new Promise(resolve => { server.once('exit', resolve); setTimeout(resolve, 2000) })
  rmSync(directory, { recursive: true, force: true })
}
