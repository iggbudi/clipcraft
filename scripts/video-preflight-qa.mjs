import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import initSqlJs from 'sql.js'
import { chromium } from 'playwright'

const root = process.cwd()
const directory = mkdtempSync(join(tmpdir(), 'clipcraft-video-preflight-'))
const dbPath = join(directory, 'preflight.db')
const port = 3221
const llmPort = 3222
const base = `http://127.0.0.1:${port}`
let logs = ''

function statements(filename) {
  const result = []
  let current = ''
  let inTrigger = false
  const sql = readFileSync(join(root, 'server', 'db', 'migrations', filename), 'utf8').replace(/--.*$/gm, '')
  for (const line of sql.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed && !current) continue
    if (!current && /^CREATE\s+TRIGGER\b/i.test(trimmed)) inTrigger = true
    current += `${line}\n`
    const complete = inTrigger ? /^END;\s*$/i.test(trimmed) : /;\s*$/.test(trimmed)
    if (complete) { result.push(current.trim()); current = ''; inTrigger = false }
  }
  if (current.trim()) result.push(current.trim())
  return result
}

const SQL = await initSqlJs({ wasmBinary: readFileSync(join(root, 'public', 'sql-wasm.wasm')) })
const db = new SQL.Database()
for (const filename of ['001_initial.sql', '002_promotion_workflow.sql', '003_creative_control.sql', '004_publish_variations.sql', '005_video_generation_contexts.sql', '006_video_provider_contracts.sql', '007_consistency_invalidation.sql', '008_video_actual_lineage.sql']) {
  for (const sql of statements(filename)) db.run(sql)
}

const ids = {
  project: 'qa-video-project', scene: 'qa-scene', character: 'qa-character', product: 'qa-product',
  environment: 'qa-environment', storyboard: 'qa-storyboard', audio: 'qa-audio', validPrompt: 'qa-valid-prompt',
  rawAudio: 'qa-raw-audio', placeholderPrompt: 'qa-placeholder-prompt', audioPrompt: 'qa-audio-prompt',
}
const qaMediaDirectory = join(root, 'storage', 'media', ids.project)
mkdirSync(qaMediaDirectory, { recursive: true })
const verticalPng = Buffer.alloc(24)
Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]).copy(verticalPng)
verticalPng.writeUInt32BE(900, 16)
verticalPng.writeUInt32BE(1600, 20)
writeFileSync(join(qaMediaDirectory, 'audio.mp3'), Buffer.from('ID3qa-fitted-audio'))
writeFileSync(join(qaMediaDirectory, 'storyboard.png'), verticalPng)
db.run("INSERT INTO projects(id,name,brief,duration) VALUES(?,?,?,?)", [ids.project, 'Video Preflight QA', 'Iklan aplikasi AI Video Maker untuk UMKM Indonesia', 15])
db.run("INSERT INTO scenes(id,project_id,concept,timeline,dialogue,selected) VALUES(?,?,?,?,?,1)", [ids.scene, ids.project, 'Pemilik UMKM membuat video dengan AI', JSON.stringify([
  { beat: 1, time: '0-3s', action: 'Masalah editing' },
  { beat: 2, time: '3-7s', action: 'Ketik prompt' },
  { beat: 3, time: '7-12s', action: 'Preview video' },
  { beat: 4, time: '12-15s', action: 'CTA' },
]), 'Buat video promosi tanpa editing'])
for (const [id, filename, imageType] of [[ids.character, 'character.png', 'character'], [ids.product, 'product.png', 'product'], [ids.environment, 'environment.png', 'environment']]) {
  writeFileSync(join(qaMediaDirectory, filename), verticalPng)
  const promptId = `${id}-prompt`
  db.run("INSERT INTO prompt_records(id,project_id,template_key,template_version,input_refs,output_text) VALUES(?,?,?,1,'[]',?)", [promptId, ids.project, `${imageType}_sheet_prompt_v1`, `Approved ${imageType} identity description for the UMKM campaign.`])
  db.run("INSERT INTO assets(id,project_id,type,path,filename,mime,size,metadata) VALUES(?,?,?, ?,?,'image/png',100,?)", [id, ids.project, 'generated', `${ids.project}/${filename}`, filename, JSON.stringify({ imageType, promptRecordId: promptId })])
}
const storyboardPromptId = 'qa-storyboard-prompt'
db.run("INSERT INTO prompt_records(id,project_id,template_key,template_version,input_refs,output_text) VALUES(?,?,'storyboard_prompt_v1',1,'[]',?)", [storyboardPromptId, ids.project, 'Shot 1 (0-3s): masalah editing. Shot 2 (3-7s): ketik prompt. Shot 3 (7-12s): preview video. Shot 4 (12-15s): CTA AI Video Maker.'])
db.run("INSERT INTO assets(id,project_id,type,path,filename,mime,size,metadata) VALUES(?,?, 'generated', ?,?,'image/png',100,?)", [ids.storyboard, ids.project, `${ids.project}/storyboard.png`, 'storyboard.png', JSON.stringify({ imageType: 'storyboard', promptRecordId: storyboardPromptId })])
db.run("INSERT INTO prompt_records(id,project_id,template_key,template_version,input_refs,output_text) VALUES(?,?,'audio_script_v1',1,'[]',?)", [ids.audioPrompt, ids.project, 'Buat video promosi UMKM dengan AI Video Maker sekarang.'])
db.run("INSERT INTO assets(id,project_id,type,path,filename,mime,size,metadata) VALUES(?,?, 'audio_raw', ?,?,'audio/mpeg',100,?)", [ids.rawAudio, ids.project, `${ids.project}/audio-raw.mp3`, 'audio-raw.mp3', JSON.stringify({ promptRecordId: ids.audioPrompt, voice: 'qa-voice', duration: 15 })])
db.run("INSERT INTO assets(id,project_id,type,path,filename,mime,size,metadata) VALUES(?,?, 'audio_fitted', ?,?,'audio/mpeg',100,?)", [ids.audio, ids.project, `${ids.project}/audio.mp3`, 'audio.mp3', JSON.stringify({ rawAudioAssetId: ids.rawAudio, fittedDuration: 15 })])
db.run("INSERT INTO variation_selections(project_id,variation_key,stage,asset_ids) VALUES(?, 'default', 'video', ?)", [ids.project, JSON.stringify([ids.character])])
for (const [stage, versionType, versionId] of [
  ['character', 'asset', ids.character], ['product', 'asset', ids.product], ['environment', 'asset', ids.environment],
  ['scene', 'scene', ids.scene], ['storyboard', 'asset', ids.storyboard], ['audio', 'asset', ids.audio],
]) db.run("INSERT INTO active_stage_versions(project_id,stage,version_type,version_id) VALUES(?,?,?,?)", [ids.project, stage, versionType, versionId])

const validPrompt = `[BRIEF] Iklan aplikasi AI Video Maker untuk UMKM Indonesia, 15 detik, 9:16, Grok image-to-video.
[SCENE] Pemilik UMKM membuat video promosi dengan aplikasi AI Video Maker.
[CHARACTER] Gunakan talent perempuan Indonesia approved secara konsisten.
[PRODUCT] Tampilkan approved product identity aplikasi AI Video Maker untuk campaign UMKM.
[ENVIRONMENT] Pertahankan meja kerja approved.
[STORYBOARD] Ikuti empat shot approved secara berurutan.
[ACTION] Shot 1 (0-3s) masalah editing; shot 2 (3-7s) ketik prompt; shot 3 (7-12s) preview; shot 4 (12-15s) CTA.
[AUDIO] Sinkronkan fitted audio Bahasa Indonesia selama 15 detik.
[CTA] Buat video promosi UMKM dengan AI sekarang.
[NEGATIVE] Tanpa tema fitness, talent pria, identity drift, atau watermark.`
const placeholderPrompt = `Please provide the approved materials: character sheet, product sheet, environment sheet, storyboard, and fitted audio. Once provided, I will create the complete final video prompt for the provider.`
const incidentPrompt = `[BRIEF] FitPro workout transformation campaign, 15 seconds, 9:16.
[SCENE] A muscular male athlete trains in a premium gym.
[CHARACTER] Keep the approved male fitness talent consistent.
[PRODUCT] Show the FitPro workout and calorie-tracking application.
[ENVIRONMENT] High-energy commercial gym with neon lighting.
[STORYBOARD] Follow four fast-paced workout shots in sequence.
[ACTION] Weightlifting, treadmill sprint, app statistics, and subscription CTA.
[AUDIO] Synchronize an energetic fitness voice-over for fifteen seconds.
[CTA] Start your FitPro transformation today.
[NEGATIVE] No office, no UMKM owner, no AI Video Maker interface.`
for (const [id, text] of [[ids.validPrompt, validPrompt], [ids.placeholderPrompt, placeholderPrompt]]) {
  db.run("INSERT INTO prompt_records(id,project_id,template_key,template_version,input_refs,output_text) VALUES(?,?,'seedance2_video_prompt_v1',1,'[]',?)", [id, ids.project, text])
}
writeFileSync(dbPath, Buffer.from(db.export()))
db.close()

let promptCalls = 0
const promptRequests = []
const videoCreateRequests = []
const fakeLlm = createServer(async (request, response) => {
  if (request.url === '/api/file-stream-upload') {
    for await (const _chunk of request) { /* consume multipart */ }
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ data: { downloadUrl: `http://127.0.0.1:${llmPort}/uploaded/storyboard.png?token=qa-secret` } }))
    return
  }
  if (request.url?.startsWith('/api/v1/jobs/createTask')) {
    let rawBody = ''
    for await (const chunk of request) rawBody += chunk
    videoCreateRequests.push(JSON.parse(rawBody || '{}'))
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ code: 200, data: { taskId: 'qa-corrupt-video-task' } }))
    return
  }
  if (request.url?.startsWith('/api/v1/jobs/recordInfo')) {
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ data: { state: 'success', resultJson: { resultUrls: [`http://127.0.0.1:${llmPort}/corrupt.mp4`] } } }))
    return
  }
  if (request.url === '/corrupt.mp4') {
    response.writeHead(200, { 'content-type': 'video/mp4' })
    response.end(Buffer.alloc(2048))
    return
  }
  let rawBody = ''
  for await (const chunk of request) rawBody += chunk
  promptRequests.push(JSON.parse(rawBody || '{}'))
  response.writeHead(200, { 'content-type': 'application/json' })
  promptCalls++
  const output = rawBody.includes('qa-placeholder-output')
    ? placeholderPrompt
    : rawBody.includes('qa-fitpro-incident') ? incidentPrompt : validPrompt
  response.end(JSON.stringify({
    model: 'qa-placeholder-model',
    choices: [{ message: { content: output } }],
    usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 },
  }))
})
await new Promise(resolve => fakeLlm.listen(llmPort, '127.0.0.1', resolve))

const server = spawn(process.execPath, ['.output/server/index.mjs'], {
  cwd: root,
  env: {
    ...process.env,
    NITRO_HOST: '127.0.0.1', NITRO_PORT: String(port), CLIPCRAFT_DB_PATH: dbPath,
    DRY_RUN: 'false', POLL_INTERVAL_SECONDS: '0.2', NUXT_POLL_INTERVAL_SECONDS: '0.2',
    PROMPT_LLM_PROVIDER: '9router', PROMPT_LLM_BASE_URL: `http://127.0.0.1:${llmPort}/v1`,
    PROMPT_LLM_API_KEY: 'qa-only-key', PROMPT_LLM_MODEL: 'qa-placeholder-model',
    KIE_API_KEY: 'qa-only-key', KIE_BASE_URL: `http://127.0.0.1:${llmPort}`,
    KIE_UPLOAD_URL: `http://127.0.0.1:${llmPort}/api/file-stream-upload`,
    KIE_VIDEO_MODEL: 'grok-imagine/image-to-video',
  },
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

function issueKeys(result) {
  const issues = result.payload?.data?.issues || result.payload?.data?.data?.issues || []
  return issues.map(issue => issue.key)
}

async function waitForJob(jobId, expectedStatus) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const response = await fetch(`${base}/api/jobs/${jobId}`)
    if (response.ok) {
      const job = await response.json()
      if (job.status === expectedStatus) return job
    }
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  throw new Error(`Job ${jobId} did not reach ${expectedStatus}`)
}

let semanticJobId = ''
let incidentJobId = ''
let validContextJobId = ''
let completedPromptRecordId = ''
let outputJobId = ''
try {
  await waitForServer()
  const baseInput = { projectId: ids.project, sceneId: ids.scene, fittedAudioAssetId: ids.audio }

  const browser = await chromium.launch({ headless: true })
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const browserErrors = []
    page.on('pageerror', error => browserErrors.push(error.message))
    await page.addInitScript(projectId => localStorage.setItem('clipcraft_selected_project', projectId), ids.project)
    await page.goto(`${base}/video`, { waitUntil: 'networkidle' })
    const activeInputs = page.locator('.active-inputs')
    await activeInputs.getByText('Input Aktif', { exact: true }).waitFor()
    assert.match(await activeInputs.innerText(), /Pemilik UMKM membuat video dengan AI/)
    assert.match(await activeInputs.innerText(), /audio\.mp3/)
    for (const role of ['Talent', 'Produk', 'Environment', 'Storyboard']) {
      await activeInputs.getByText(role, { exact: true }).waitFor()
    }
    assert.equal(await activeInputs.locator('.reference-card').count(), 4)
    assert.equal(await activeInputs.locator('.reference-card.sent').count(), 1)
    assert.match(await activeInputs.innerText(), /audio final dari provider/)
    assert.match(await activeInputs.innerText(), /Preflight lulus/)
    assert.equal(await page.getByRole('button', { name: 'Buat Video', exact: true }).isEnabled(), true)

    await page.setViewportSize({ width: 375, height: 812 })
    const mobileLayout = await page.evaluate(() => ({
      viewport: innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      referenceColumns: getComputedStyle(document.querySelector('.source-grid')).gridTemplateColumns.split(' ').length,
      actionWidth: document.querySelector('.primary-action')?.getBoundingClientRect().width || 0,
    }))
    assert.ok(mobileLayout.documentWidth <= mobileLayout.viewport, `mobile /video overflows: ${JSON.stringify(mobileLayout)}`)
    assert.equal(mobileLayout.referenceColumns, 1)
    assert.ok(mobileLayout.actionWidth <= mobileLayout.viewport)

    await page.route('**/api/video/preflight', route => route.fulfill({
      status: 200, contentType: 'application/json', body: JSON.stringify({
        ready: false,
        issues: [{ key: 'unsupported_provider_model', message: 'Provider fixture tidak mendukung continuity workflow.' }],
        provider: { model: 'unsupported/model', mode: null, nativeAudioInput: false, workflowSupported: false, issues: [{ key: 'unsupported_provider_model', message: 'Capability contract tidak tersedia.' }] },
      }),
    }))
    await page.reload({ waitUntil: 'networkidle' })
    await page.getByText('Provider tidak mendukung workflow aktif', { exact: true }).waitFor()
    assert.equal(await page.getByRole('button', { name: 'Lengkapi input video', exact: true }).isDisabled(), true)
    assert.deepEqual(browserErrors, [])
  } finally {
    await browser.close()
  }

  const resolvedReferences = await post('/api/video/references/resolve', { projectId: ids.project, variationKey: 'default' })
  assert.equal(resolvedReferences.response.status, 200)
  assert.equal(resolvedReferences.payload.strategy, 'ordered_multi_reference')
  assert.deepEqual(resolvedReferences.payload.sourceReferences.map(reference => reference.role), ['character', 'product', 'environment', 'storyboard'])
  assert.deepEqual(resolvedReferences.payload.selectedAssetIds, [ids.storyboard])

  const ready = await post('/api/video/preflight', { ...baseInput, variationKey: 'default', referenceAssetIds: [ids.storyboard] })
  assert.equal(ready.response.status, 200)
  assert.equal(ready.payload.ready, true, `Expected ready preflight, received: ${JSON.stringify(ready.payload)}`)
  assert.equal(ready.payload.provider.workflowSupported, true)
  assert.equal(ready.payload.provider.model, 'grok-imagine/image-to-video')
  assert.equal(ready.payload.provider.nativeAudioInput, false)
  assert.equal(ready.payload.provider.finalAudioStrategy, 'provider_audio')

  const emptyPromptInput = await post('/api/video/prompt', { ...baseInput, referenceAssetIds: [] })
  assert.equal(emptyPromptInput.response.status, 422)
  assert.ok(issueKeys(emptyPromptInput).includes('video_reference_order_mismatch'))

  const emptySubmitInput = await post('/api/video/submit', { ...baseInput, promptRecordId: ids.validPrompt, referenceAssetIds: [], duration: 15, aspectRatio: '9:16' })
  assert.equal(emptySubmitInput.response.status, 422)
  assert.ok(issueKeys(emptySubmitInput).includes('video_reference_order_mismatch'))

  const placeholderSubmit = await post('/api/video/submit', { ...baseInput, promptRecordId: ids.placeholderPrompt, referenceAssetIds: [ids.storyboard], duration: 15, aspectRatio: '9:16' })
  assert.equal(placeholderSubmit.response.status, 422)
  assert.ok(issueKeys(placeholderSubmit).includes('prompt_requests_input'))

  const jobs = await fetch(`${base}/api/jobs?projectId=${ids.project}`)
  assert.equal(jobs.status, 200)
  assert.deepEqual(await jobs.json(), [])
  assert.equal(videoCreateRequests.length, 0, 'invalid preflight must not call the video provider')

  const semanticPrompt = await post('/api/video/prompt', { ...baseInput, referenceAssetIds: [ids.storyboard], userInput: 'qa-placeholder-output' })
  assert.equal(semanticPrompt.response.status, 200)
  semanticJobId = semanticPrompt.payload.jobId
  assert.ok(semanticJobId)
  const failedJob = await waitForJob(semanticJobId, 'failed')
  assert.match(String(failedJob.last_error || ''), /Prompt video ditolak/)

  const promptRecords = await fetch(`${base}/api/prompt-records?projectId=${ids.project}`)
  assert.equal(promptRecords.status, 200)
  assert.equal((await promptRecords.json()).length, 7)

  const incidentPromptJob = await post('/api/video/prompt', { ...baseInput, referenceAssetIds: [ids.storyboard], userInput: 'qa-fitpro-incident' })
  assert.equal(incidentPromptJob.response.status, 200)
  incidentJobId = incidentPromptJob.payload.jobId
  const rejectedIncident = await waitForJob(incidentJobId, 'failed')
  assert.match(String(rejectedIncident.last_error || ''), /Prompt video ditolak/)
  assert.equal(videoCreateRequests.length, 0, 'FitPro regression fixture must not reach the video provider')

  const validContextPrompt = await post('/api/video/prompt', { ...baseInput, referenceAssetIds: [ids.storyboard] })
  assert.equal(validContextPrompt.response.status, 200)
  validContextJobId = validContextPrompt.payload.jobId
  const completedPromptJob = await waitForJob(validContextJobId, 'completed')
  const completedMetadata = JSON.parse(String(completedPromptJob.metadata || '{}'))
  assert.ok(completedMetadata.promptRecordId)
  completedPromptRecordId = completedMetadata.promptRecordId
  const sentPromptInput = JSON.stringify(promptRequests.find(request => !JSON.stringify(request).includes('qa-placeholder-output') && !JSON.stringify(request).includes('qa-fitpro-incident'))?.messages || [])
  assert.match(sentPromptInput, /<approved_video_context>/)
  assert.match(sentPromptInput, /AI Video Maker/)
  assert.match(sentPromptInput, /UMKM/)
  assert.match(sentPromptInput, /grok-imagine\\?\/image-to-video/)
  assert.match(sentPromptInput, /\\?"duration\\?":15/)
  assert.match(sentPromptInput, /\\?"aspectRatio\\?":\\?"9:16/)
  assert.doesNotMatch(sentPromptInput, /Generate a Seedance 2 video prompt for the scene/)

  const corruptVideo = await post('/api/video/submit', {
    ...baseInput,
    promptRecordId: completedMetadata.promptRecordId,
    referenceAssetIds: [ids.storyboard],
    duration: 15,
    aspectRatio: '9:16',
    model: 'grok-imagine/text-to-video',
  })
  assert.equal(corruptVideo.response.status, 200)
  outputJobId = corruptVideo.payload.jobId
  assert.ok(outputJobId)
  const failedOutput = await waitForJob(outputJobId, 'failed')
  assert.match(String(failedOutput.last_error || ''), /Output video provider ditolak/)
  assert.equal(failedOutput.result_asset_id, null)
  assert.equal(videoCreateRequests.length, 1)
  assert.deepEqual(videoCreateRequests[0].input.image_urls, [`http://127.0.0.1:${llmPort}/uploaded/storyboard.png?token=qa-secret`])
  console.log('Video status QA passed: placeholder prompt and corrupt provider video both become failed')
} finally {
  server.kill('SIGTERM')
  await new Promise(resolve => { server.once('exit', resolve); setTimeout(resolve, 2000) })
  fakeLlm.closeAllConnections?.()
  await new Promise(resolve => fakeLlm.close(resolve))
  if (semanticJobId) {
    const persisted = new SQL.Database(readFileSync(dbPath))
    const jobStatus = persisted.exec(`SELECT status,last_error FROM jobs WHERE id='${semanticJobId}'`)[0]?.values[0]
    const runStatus = persisted.exec(`SELECT status FROM generation_runs WHERE job_id='${semanticJobId}'`)[0]?.values[0]?.[0]
    const validationEvents = persisted.exec(`SELECT COUNT(*) FROM job_events WHERE job_id='${semanticJobId}' AND event_type='validation_failed'`)[0]?.values[0]?.[0]
    assert.equal(jobStatus?.[0], 'failed')
    assert.match(String(jobStatus?.[1] || ''), /Prompt video ditolak/)
    assert.equal(runStatus, 'failed')
    assert.equal(validationEvents, 1)
    persisted.close()
  }
  if (incidentJobId) {
    const persisted = new SQL.Database(readFileSync(dbPath))
    const incidentStatus = persisted.exec(`SELECT status,last_error FROM jobs WHERE id='${incidentJobId}'`)[0]?.values[0]
    const incidentEvents = persisted.exec(`SELECT COUNT(*) FROM job_events WHERE job_id='${incidentJobId}' AND event_type='validation_failed'`)[0]?.values[0]?.[0]
    assert.equal(incidentStatus?.[0], 'failed')
    assert.match(String(incidentStatus?.[1] || ''), /Prompt video ditolak/)
    assert.equal(incidentEvents, 1)
    persisted.close()
  }
  if (validContextJobId) {
    const persisted = new SQL.Database(readFileSync(dbPath))
    const snapshotCount = persisted.exec(`SELECT COUNT(*) FROM video_generation_contexts WHERE project_id='${ids.project}'`)[0]?.values[0]?.[0]
    const snapshotRef = persisted.exec(`SELECT input_snapshot FROM generation_runs WHERE job_id='${validContextJobId}'`)[0]?.values[0]?.[0]
    const parsedSnapshotRef = JSON.parse(String(snapshotRef || '{}'))
    assert.ok(Number(snapshotCount) >= 2)
    assert.ok(parsedSnapshotRef.contextSnapshotId)
    assert.match(String(parsedSnapshotRef.contextSnapshotHash || ''), /^[a-f0-9]{64}$/)
    const inputRefsValue = persisted.exec(`SELECT input_refs FROM prompt_records WHERE id='${completedPromptRecordId}'`)[0]?.values[0]?.[0]
    const inputRefs = JSON.parse(String(inputRefsValue || '[]'))
    for (const expectedId of [ids.project, ids.scene, ids.character, ids.product, ids.environment, ids.storyboard, ids.audio, ids.rawAudio, ids.audioPrompt, parsedSnapshotRef.contextSnapshotId]) {
      assert.ok(inputRefs.includes(expectedId), `prompt input_refs missing ${expectedId}`)
    }
    persisted.close()
  }
  if (outputJobId) {
    const persisted = new SQL.Database(readFileSync(dbPath))
    const jobStatus = persisted.exec(`SELECT status,result_asset_id,last_error FROM jobs WHERE id='${outputJobId}'`)[0]?.values[0]
    const runContract = persisted.exec(`SELECT status,provider_model,provider_mode,provider_task_id,provider_request_snapshot,provider_response_snapshot,planned_input_snapshot,prompt_checksum,reference_checksums,audio_source_checksum,provider_submitted_at FROM generation_runs WHERE job_id='${outputJobId}'`)[0]?.values[0]
    const validationEvents = persisted.exec(`SELECT COUNT(*) FROM job_events WHERE job_id='${outputJobId}' AND event_type='validation_failed'`)[0]?.values[0]?.[0]
    const videoAssets = persisted.exec("SELECT COUNT(*) FROM assets WHERE project_id='qa-video-project' AND type='video'")[0]?.values[0]?.[0]
    assert.equal(jobStatus?.[0], 'failed')
    assert.equal(jobStatus?.[1], null)
    assert.match(String(jobStatus?.[2] || ''), /Output video provider ditolak/)
    assert.equal(runContract?.[0], 'failed')
    assert.equal(runContract?.[1], 'grok-imagine/image-to-video')
    assert.equal(runContract?.[2], 'image-to-video')
    assert.equal(runContract?.[3], 'qa-corrupt-video-task')
    const providerRequest = JSON.parse(String(runContract?.[4] || '{}'))
    const providerResponse = JSON.parse(String(runContract?.[5] || '{}'))
    const plannedInput = JSON.parse(String(runContract?.[6] || '{}'))
    assert.equal(providerRequest.input.image_urls[0], `http://127.0.0.1:${llmPort}/uploaded/storyboard.png`)
    assert.doesNotMatch(JSON.stringify(providerRequest), /qa-secret/)
    assert.equal(providerRequest.actualUsage.references.assets[0].id, ids.storyboard)
    assert.equal(providerRequest.actualUsage.audio.sent, false)
    assert.equal(plannedInput.audio.usage, 'reference_only')
    assert.match(String(runContract?.[7] || ''), /^[a-f0-9]{64}$/)
    assert.equal(JSON.parse(String(runContract?.[8] || '[]'))[0].id, ids.storyboard)
    assert.match(String(runContract?.[9] || ''), /^[a-f0-9]{64}$/)
    assert.ok(runContract?.[10])
    assert.match(JSON.stringify(providerResponse), /qa-corrupt-video-task/)
    const completedEvent = persisted.exec(`SELECT payload FROM job_events WHERE job_id='${outputJobId}' AND event_type='provider_completed'`)[0]?.values[0]?.[0]
    assert.match(String(completedEvent || ''), /corrupt\.mp4/)
    const providerEvents = persisted.exec(`SELECT COUNT(*) FROM job_events WHERE job_id='${outputJobId}' AND event_type='provider_submitted'`)[0]?.values[0]?.[0]
    assert.equal(providerEvents, 1)
    assert.equal(validationEvents, 1)
    assert.equal(videoAssets, 0)
    persisted.close()
  }
  rmSync(directory, { recursive: true, force: true })
  rmSync(qaMediaDirectory, { recursive: true, force: true })
}
