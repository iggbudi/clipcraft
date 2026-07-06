import { createClient } from '@libsql/client'
import { useRuntimeConfig } from '#imports'

let _db: ReturnType<typeof createClient> | null = null

export function getDb() {
  if (_db) return _db

  const config = useRuntimeConfig()
  const url = config.databaseUrl || 'file:./data/clipcraft.db'

  _db = createClient({ url })
  return _db
}

export async function query(sql: string, args?: any[]) {
  const db = getDb()
  return db.execute({ sql, args: args || [] })
}

export async function execute(sql: string) {
  const db = getDb()
  return db.execute(sql)
}
