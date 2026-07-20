import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import initSqlJs from 'sql.js'

const root = process.cwd()
const files = ['001_initial.sql', '002_promotion_workflow.sql', '003_creative_control.sql', '004_publish_variations.sql', '005_video_generation_contexts.sql', '006_video_provider_contracts.sql', '007_consistency_invalidation.sql', '008_video_actual_lineage.sql']
const expectedInitialTables = ['projects', 'assets', 'prompt_templates', 'prompt_template_versions', 'prompt_records', 'scenes', 'jobs', 'job_events', 'reviews', 'operator_settings'].sort()
const expectedTables = ['projects', 'assets', 'generation_runs', 'active_stage_versions', 'creative_versions', 'variation_selections', 'review_details', 'campaign_variations', 'publish_packs', 'video_generation_contexts']
const expectedProjectColumns = ['campaign_objective', 'platforms', 'creative_format', 'usp', 'pain_points', 'mandatory_claims', 'prohibited_claims', 'cta', 'language', 'destination', 'brand_guidelines']
const expectedProviderColumns = ['provider_model', 'provider_mode', 'provider_task_id', 'provider_request_snapshot', 'provider_response_snapshot']
const expectedLineageColumns = ['planned_input_snapshot', 'prompt_checksum', 'reference_checksums', 'audio_source_checksum', 'provider_output_checksum', 'output_checksum', 'provider_submitted_at', 'lineage_completed_at']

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
    if (complete) {
      result.push(current.trim())
      current = ''
      inTrigger = false
    }
  }
  if (current.trim()) result.push(current.trim())
  return result
}

function migrate(db, selected = files) {
  for (const filename of selected) {
    for (const sql of statements(filename)) {
      try {
        db.run(sql)
      } catch (error) {
        const expectedDuplicate = error.message?.includes('already exists') || error.message?.includes('duplicate column name')
        if (!expectedDuplicate) throw new Error(`${filename}: ${error.message}`)
      }
    }
  }
}

function assertSchema(db) {
  const tables = new Set(db.exec("SELECT name FROM sqlite_master WHERE type='table'")[0].values.flat())
  for (const table of expectedTables) if (!tables.has(table)) throw new Error(`Missing table: ${table}`)
  const columns = new Set(db.exec('PRAGMA table_info(projects)')[0].values.map(row => row[1]))
  for (const column of expectedProjectColumns) if (!columns.has(column)) throw new Error(`Missing projects column: ${column}`)
  const runColumns = new Set(db.exec('PRAGMA table_info(generation_runs)')[0].values.map(row => row[1]))
  for (const column of expectedProviderColumns) if (!runColumns.has(column)) throw new Error(`Missing generation_runs column: ${column}`)
  for (const column of expectedLineageColumns) if (!runColumns.has(column)) throw new Error(`Missing generation_runs lineage column: ${column}`)
}

const SQL = await initSqlJs({ wasmBinary: readFileSync(join(root, 'public', 'sql-wasm.wasm')) })

const initial = new SQL.Database()
migrate(initial, ['001_initial.sql'])
const initialTables = initial.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")[0].values.flat()
if (JSON.stringify(initialTables) !== JSON.stringify(expectedInitialTables)) throw new Error(`Initial table set mismatch: ${initialTables.join(', ')}`)
console.log(`Manual schema query passed: ${initialTables.join(', ')}`)

const fresh = new SQL.Database()
migrate(fresh)
assertSchema(fresh)
fresh.run("INSERT INTO projects(id,name) VALUES('snapshot-project','Snapshot Project')")
fresh.run("INSERT INTO video_generation_contexts(id,project_id,variation_key,context_json,checksum) VALUES('snapshot','snapshot-project','default','{}','hash')")
let immutableSnapshot = false
try {
  fresh.run("UPDATE video_generation_contexts SET context_json='changed' WHERE id='snapshot'")
} catch (error) {
  immutableSnapshot = error.message?.includes('immutable')
}
if (!immutableSnapshot) throw new Error('Video generation context snapshot must reject updates')
fresh.run("INSERT INTO generation_runs(id,project_id,stage,status,input_snapshot,planned_input_snapshot,provider_request_snapshot) VALUES('run','snapshot-project','video','running','{}','{\"version\":1}','{\"model\":\"sent\"}')")
let immutableLineage = false
try {
  fresh.run("UPDATE generation_runs SET provider_request_snapshot='{\"model\":\"changed\"}' WHERE id='run'")
} catch (error) {
  immutableLineage = error.message?.includes('immutable')
}
if (!immutableLineage) throw new Error('Generation run lineage must reject rewrites')
migrate(fresh)
assertSchema(fresh)

const existing = new SQL.Database()
migrate(existing, ['001_initial.sql'])
existing.run("INSERT INTO projects(id,name,brief) VALUES('legacy-project','Legacy Campaign','Existing brief')")
migrate(existing)
assertSchema(existing)
const legacy = existing.exec("SELECT name,brief FROM projects WHERE id='legacy-project'")[0]?.values[0]
if (legacy?.[0] !== 'Legacy Campaign' || legacy?.[1] !== 'Existing brief') throw new Error('Legacy project data was not preserved')
migrate(existing)
assertSchema(existing)

console.log('Migration QA passed: fresh, existing-data upgrade, and idempotent rerun')
