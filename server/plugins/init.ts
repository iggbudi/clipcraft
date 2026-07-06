import { copyFileSync, existsSync, mkdirSync } from 'fs'
import { join } from 'path'

export default defineNitroPlugin(() => {
  // Copy sql-wasm.wasm to public directory if not exists
  const publicDir = join(process.cwd(), 'public')
  const wasmSource = join(process.cwd(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm')
  const wasmDest = join(publicDir, 'sql-wasm.wasm')

  if (existsSync(wasmSource) && !existsSync(wasmDest)) {
    try {
      copyFileSync(wasmSource, wasmDest)
      console.log('[init] Copied sql-wasm.wasm to public directory')
    } catch (e) {
      console.warn('[init] Failed to copy sql-wasm.wasm:', e)
    }
  }
})
