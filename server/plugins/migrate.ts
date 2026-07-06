import { readFileSync } from 'fs'
import { join } from 'path'
import { execute } from '../utils/db'

export default defineNitroPlugin(async () => {
  try {
    console.log('[migrate] Running database migrations...')

    // Read and execute the initial migration
    const migrationPath = join(process.cwd(), 'server/db/migrations/001_initial.sql')
    const migrationSQL = readFileSync(migrationPath, 'utf-8')

    // Split by semicolons and execute each statement
    const statements = migrationSQL
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'))

    for (const statement of statements) {
      await execute(statement)
    }

    console.log('[migrate] Database migrations completed successfully')
  } catch (error) {
    console.error('[migrate] Migration failed:', error)
  }
})
