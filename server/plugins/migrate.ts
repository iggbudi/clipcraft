import { readFileSync } from 'fs'
import { join } from 'path'
import { getDb, saveDb } from '../utils/db'

export default defineNitroPlugin(async () => {
  try {
    console.log('[migrate] Running database migrations...')

    const db = await getDb()
    const migrationFiles = ['001_initial.sql', '002_promotion_workflow.sql', '003_creative_control.sql', '004_publish_variations.sql', '005_video_generation_contexts.sql', '006_video_provider_contracts.sql', '007_consistency_invalidation.sql', '008_video_actual_lineage.sql']

    for (const filename of migrationFiles) {
      const migrationPath = join(process.cwd(), 'server/db/migrations', filename)
      const migrationSQL = readFileSync(migrationPath, 'utf-8')
      const statements = splitMigrationStatements(migrationSQL)

      for (const statement of statements) {
        try {
          db.run(statement)
        } catch (e: any) {
          const expectedDuplicate = e.message?.includes('already exists') || e.message?.includes('duplicate column name')
          if (!expectedDuplicate) {
            console.error(`[migrate] ${filename} statement failed:`, e.message)
            throw e
          }
        }
      }
    }

    // Save the database
    await saveDb()

    console.log('[migrate] Database migrations completed successfully')
  } catch (error) {
    console.error('[migrate] Migration failed:', error)
    throw error
  }
})

function splitMigrationStatements(sql: string) {
  const statements: string[] = []
  let current = ''
  let inTrigger = false
  for (const line of sql.replace(/--.*$/gm, '').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed && !current) continue
    if (!current && /^CREATE\s+TRIGGER\b/i.test(trimmed)) inTrigger = true
    current += `${line}\n`
    const complete = inTrigger ? /^END;\s*$/i.test(trimmed) : /;\s*$/.test(trimmed)
    if (complete) {
      statements.push(current.trim())
      current = ''
      inTrigger = false
    }
  }
  if (current.trim()) statements.push(current.trim())
  return statements
}
