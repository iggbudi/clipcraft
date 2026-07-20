import initSqlJs, { type Database } from 'sql.js'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { join, dirname, resolve } from 'path'

let _db: Database | null = null
let _dbPath: string = ''
let _initPromise: Promise<Database> | null = null

export async function getDb(): Promise<Database> {
  if (_db) return _db

  // Prevent multiple simultaneous initializations
  if (_initPromise) return _initPromise

  _initPromise = initDb()
  return _initPromise
}

async function initDb(): Promise<Database> {
  // Try to find WASM file in various locations
  const wasmPaths = [
    join(process.cwd(), 'public', 'sql-wasm.wasm'),
    join(process.cwd(), '.output', 'public', 'sql-wasm.wasm'),
    join(process.cwd(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
  ]

  let wasmBuffer: Buffer | undefined
  for (const wasmPath of wasmPaths) {
    if (existsSync(wasmPath)) {
      wasmBuffer = readFileSync(wasmPath)
      break
    }
  }

  const wasmBinary = wasmBuffer ? Uint8Array.from(wasmBuffer).buffer : undefined
  const SQL = await initSqlJs({ ...(wasmBinary ? { wasmBinary } : {}) })

  // Default database path
  _dbPath = process.env.CLIPCRAFT_DB_PATH ? resolve(process.env.CLIPCRAFT_DB_PATH) : join(process.cwd(), 'data', 'clipcraft.db')

  // Ensure data directory exists
  const dataDir = dirname(_dbPath)
  if (!existsSync(dataDir)) {
    mkdirSync(dataDir, { recursive: true })
  }

  // Load existing database or create new one
  if (existsSync(_dbPath)) {
    const buffer = readFileSync(_dbPath)
    _db = new SQL.Database(buffer)
  } else {
    _db = new SQL.Database()
  }

  // Enable WAL mode for better concurrency
  _db.run('PRAGMA journal_mode=WAL')

  return _db
}

export async function saveDb() {
  if (_db && _dbPath) {
    const data = _db.export()
    const buffer = Buffer.from(data)
    writeFileSync(_dbPath, buffer)
  }
}

export async function query(sql: string, args?: any[]): Promise<{ rows: any[] }> {
  const db = await getDb()

  try {
    // Replace ? placeholders with args
    if (args && args.length > 0) {
      const stmt = db.prepare(sql)
      stmt.bind(args)

      const rows: any[] = []
      while (stmt.step()) {
        const row = stmt.getAsObject()
        rows.push(row)
      }
      stmt.free()

      // Save after write operations
      const upperSql = sql.trim().toUpperCase()
      if (upperSql.startsWith('INSERT') ||
          upperSql.startsWith('UPDATE') ||
          upperSql.startsWith('DELETE') ||
          upperSql.startsWith('CREATE') ||
          upperSql.startsWith('DROP') ||
          upperSql.startsWith('ALTER')) {
        await saveDb()
      }

      return { rows }
    } else {
      const results = db.exec(sql)
      if (results.length === 0) {
        // Save after write operations
        const upperSql = sql.trim().toUpperCase()
        if (upperSql.startsWith('INSERT') ||
            upperSql.startsWith('UPDATE') ||
            upperSql.startsWith('DELETE') ||
            upperSql.startsWith('CREATE') ||
            upperSql.startsWith('DROP') ||
            upperSql.startsWith('ALTER')) {
          await saveDb()
        }
        return { rows: [] }
      }

      const columns = results[0]!.columns
      const rows = results[0]!.values.map(values => {
        const row: any = {}
        columns.forEach((col, i) => {
          row[col] = values[i]
        })
        return row
      })

      return { rows }
    }
  } catch (error: any) {
    console.error('[db] Query error:', error.message, '\nSQL:', sql.substring(0, 200))
    throw error
  }
}

export async function execute(sql: string): Promise<void> {
  const db = await getDb()
  db.run(sql)
  await saveDb()
}
