import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import initSqlJs from 'sql.js'
import { chromium } from 'playwright'

const root = process.cwd(), directory = mkdtempSync(join(tmpdir(), 'clipcraft-browser-')), dbPath = join(directory, 'browser.db')
const projectId = 'browser-new-project', jobId = 'browser-video-job', assetId = 'browser-video-asset'
const SQL = await initSqlJs({ wasmBinary: readFileSync(join(root, 'public', 'sql-wasm.wasm')) })
const db = new SQL.Database()
for (const file of ['001_initial.sql','002_promotion_workflow.sql','003_creative_control.sql','004_publish_variations.sql']) {
  for (const statement of readFileSync(join(root, 'server/db/migrations', file), 'utf8').replace(/--.*$/gm,'').split(';').map(x=>x.trim()).filter(Boolean)) db.run(statement)
}
db.run("INSERT INTO projects(id,name,brief,campaign_objective,platforms,duration,status) VALUES(?,?,?,?,?,15,'active')", [projectId,'Browser QA Campaign','Fresh project through video review','awareness','["tiktok"]'])
for (const [stage,id] of [['character','char'],['product','prod'],['environment','env'],['scene','scene'],['storyboard','story'],['audio','audio']]) db.run("INSERT INTO active_stage_versions(project_id,stage,version_type,version_id) VALUES(?,?,?,?)",[projectId,stage,'qa',id])
db.run("INSERT INTO assets(id,project_id,type,path,filename,mime) VALUES(?,?, 'video', ?, 'qa-video.mp4','video/mp4')",[assetId,projectId,`${projectId}/qa-video.mp4`])
db.run("INSERT INTO jobs(id,project_id,kind,status,result_asset_id,payload) VALUES(?,?, 'video','needs_review',?,'{}')",[jobId,projectId,assetId])
writeFileSync(dbPath, Buffer.from(db.export()))

const port=3220, base=`http://127.0.0.1:${port}`, server=spawn(process.execPath,['.output/server/index.mjs'],{cwd:root,env:{...process.env,NITRO_HOST:'127.0.0.1',NITRO_PORT:String(port),CLIPCRAFT_DB_PATH:dbPath,DRY_RUN:'true'},stdio:'ignore'})
const browser=await chromium.launch({headless:true}); const page=await browser.newPage({viewport:{width:1440,height:900}}); const errors=[]
page.on('console',message=>{if(message.type()==='error'&&!/Failed to load resource/.test(message.text()))errors.push(message.text())}); page.on('pageerror',error=>errors.push(error.message))
try {
  for(let i=0;i<60;i++){try{if((await fetch(`${base}/api/projects`)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
  await page.addInitScript(id=>localStorage.setItem('clipcraft_selected_project',id),projectId)
  await page.goto(`${base}/projects/${projectId}`,{waitUntil:'networkidle'}); assert.match(await page.locator('body').innerText(),/Browser QA Campaign/)
  await page.goto(`${base}/video`,{waitUntil:'networkidle'}); assert.match(await page.locator('body').innerText(),/Video/)
  const unauthorized=await fetch(`${base}/api/reviews/${jobId}/approve`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({projectId:'foreign-project'})})
  assert.equal(unauthorized.status,404)
  const approval=await page.evaluate(async ({id,projectId})=>{const r=await fetch(`/api/reviews/${id}/approve`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({projectId})});return{status:r.status,body:await r.json()}},{id:jobId,projectId})
  assert.equal(approval.status,200,JSON.stringify(approval.body))
  await page.goto(`${base}/projects/${projectId}`,{waitUntil:'networkidle'}); const pipeline=await page.evaluate(async id=>await (await fetch(`/api/projects/${id}/pipeline`)).json(),projectId)
  assert.equal(pipeline.steps.find(step=>step.key==='video')?.status,'approved')
  assert.deepEqual(errors,[])
  console.log('Browser QA passed: fresh project fixture reached Video approval with no browser errors')
} finally {await browser.close();server.kill('SIGTERM');await new Promise(r=>setTimeout(r,500));rmSync(directory,{recursive:true,force:true})}
