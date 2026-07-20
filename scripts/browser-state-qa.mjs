import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import initSqlJs from 'sql.js'
import { chromium } from 'playwright'

const root = process.cwd()
const directory = mkdtempSync(join(tmpdir(), 'clipcraft-states-'))
const dbPath = join(directory, 'states.db')
const projectId = 'browser-state-project'
const failedJobId = 'browser-failed-job'
const reviewJobId = 'browser-review-job'
const SQL = await initSqlJs({ wasmBinary: readFileSync(join(root, 'public', 'sql-wasm.wasm')) })
const db = new SQL.Database()

for (const file of ['001_initial.sql', '002_promotion_workflow.sql', '003_creative_control.sql', '004_publish_variations.sql']) {
  const sql = readFileSync(join(root, 'server/db/migrations', file), 'utf8').replace(/--.*$/gm, '')
  for (const statement of sql.split(';').map(value => value.trim()).filter(Boolean)) db.run(statement)
}

db.run("INSERT INTO projects(id,name,brief,campaign_objective,platforms,status) VALUES(?,?,?,?,?,'active')", [projectId, 'Browser State Campaign', 'Alternative state QA', 'conversion', '["tiktok"]'])
for (const [stage, id] of [['character', 'char'], ['product', 'prod'], ['environment', 'env'], ['scene', 'scene'], ['storyboard', 'story'], ['audio', 'audio'], ['video', 'video']]) {
  db.run('INSERT INTO active_stage_versions(project_id,stage,version_type,version_id) VALUES(?,?,?,?)', [projectId, stage, 'qa', id])
}
db.run("INSERT INTO jobs(id,project_id,kind,status,last_error,payload) VALUES(?,?,'image','failed','Provider timeout','{}')", [failedJobId, projectId])
db.run("INSERT INTO jobs(id,project_id,kind,status,payload) VALUES(?,?,'video','needs_review','{}')", [reviewJobId, projectId])
db.run("INSERT INTO generation_runs(id,project_id,stage,status,input_snapshot,job_id) VALUES('rejected-run',?,'video','needs_review','{}',?)", [projectId, reviewJobId])
db.run("INSERT INTO assets(id,project_id,type,path,filename,mime) VALUES('new-storyboard-reference',?,'generated','qa/reference.png','reference.png','image/png')", [projectId])
writeFileSync(dbPath, Buffer.from(db.export()))

const port = 3221
const base = `http://127.0.0.1:${port}`
const server = spawn(process.execPath, ['.output/server/index.mjs'], { cwd: root, env: { ...process.env, NITRO_HOST: '127.0.0.1', NITRO_PORT: String(port), CLIPCRAFT_DB_PATH: dbPath, DRY_RUN: 'true' }, stdio: 'ignore' })
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
page.on('pageerror', error => errors.push(error.message))

try {
  let ready = false
  for (let attempt = 0; attempt < 60; attempt++) {
    try { if ((await fetch(`${base}/api/projects`)).ok) { ready = true; break } } catch {}
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  assert.ok(ready, 'QA server did not become ready')
  await page.addInitScript(id => localStorage.setItem('clipcraft_selected_project', id), projectId)

  await page.goto(`${base}/queue`, { waitUntil: 'networkidle' })
  await page.locator('.filter-select').nth(1).selectOption('audio')
  await assert.doesNotReject(() => page.getByText('Belum ada proses yang sesuai dengan filter.').waitFor())

  await page.locator('.filter-select').nth(1).selectOption('')
  const failedRow = page.locator(`tr.failed`).filter({ hasText: 'Gambar' })
  await assert.doesNotReject(() => failedRow.getByText('Gagal', { exact: true }).first().waitFor())
  await failedRow.locator('button[title="Retry"]').click()
  const retried = await page.evaluate(async id => await (await fetch(`/api/jobs/${id}`)).json(), failedJobId)
  assert.equal(retried.status, 'queued')
  assert.equal(retried.last_error, null)

  const rejection = await page.evaluate(async id => {
    const response = await fetch(`/api/reviews/${id}/reject`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ projectId: 'browser-state-project', regenerationInstruction: 'Perbaiki opening' }) })
    return { status: response.status, body: await response.json() }
  }, reviewJobId)
  assert.equal(rejection.status, 200)
  assert.equal(rejection.body.decision, 'reject')

  const invalidation = await page.evaluate(async id => {
    const response = await fetch('/api/variation-selections', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ projectId: id, variationKey: 'default', stage: 'storyboard', assetIds: ['new-storyboard-reference'] }) })
    return await response.json()
  }, projectId)
  assert.ok(invalidation.invalidated.includes('video'))
  const pipeline = await page.evaluate(async id => await (await fetch(`/api/projects/${id}/pipeline`)).json(), projectId)
  assert.notEqual(pipeline.steps.find(step => step.key === 'video')?.status, 'approved')
  assert.deepEqual(errors, [])
  console.log('Browser state QA passed: empty, failed, retry, rejected, and stale-version states')
} finally {
  await browser.close()
  server.kill('SIGTERM')
  await new Promise(resolve => setTimeout(resolve, 500))
  rmSync(directory, { recursive: true, force: true })
}
