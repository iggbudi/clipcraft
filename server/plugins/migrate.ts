import { readFileSync } from 'fs'
import { join } from 'path'
import { getDb, saveDb } from '../utils/db'

export default defineNitroPlugin(async () => {
  try {
    console.log('[migrate] Running database migrations...')

    // Read and execute the initial migration
    const migrationPath = join(process.cwd(), 'server/db/migrations/001_initial.sql')
    const migrationSQL = readFileSync(migrationPath, 'utf-8')

    // Execute the entire migration as one statement
    const db = await getDb()
    
    // Split by semicolons more carefully
    const statements = migrationSQL
      .replace(/--.*$/gm, '') // Remove comments
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && s.toUpperCase().startsWith('CREATE'))

    for (const statement of statements) {
      try {
        db.run(statement)
      } catch (e: any) {
        // Ignore "table already exists" errors
        if (!e.message?.includes('already exists')) {
          console.error('[migrate] Statement failed:', e.message)
        }
      }
    }

    // Save the database
    await saveDb()

    console.log('[migrate] Database migrations completed successfully')
  } catch (error) {
    console.error('[migrate] Migration failed:', error)
  }
})
