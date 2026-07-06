import { existsSync } from 'fs'
import { join } from 'path'
import { execSync } from 'child_process'

export default defineEventHandler(async () => {
  const config = getConfig()
  const result: Record<string, { ok: boolean; reason?: string; path?: string }> = {}

  // Check database
  try {
    const db = getDb()
    await db.execute('SELECT 1')
    result.database = { ok: true }
  } catch (e: any) {
    result.database = { ok: false, reason: e.message }
  }

  // Check storage folder
  const storagePath = join(process.cwd(), 'storage', 'media')
  try {
    result.storage = {
      ok: existsSync(storagePath),
      path: storagePath,
    }
  } catch (e: any) {
    result.storage = { ok: false, reason: e.message }
  }

  // Check ffmpeg
  try {
    execSync(`${config.ffmpegPath} -version`, { stdio: 'ignore' })
    result.ffmpeg = { ok: true, path: config.ffmpegPath }
  } catch (e: any) {
    result.ffmpeg = { ok: false, reason: 'ffmpeg not found or not executable' }
  }

  // Check Prompt LLM (9router)
  result.promptLlm = {
    ok: !!config.promptLlmApiKey,
    reason: config.promptLlmApiKey ? undefined : 'API key missing',
  }

  // Check Kie
  result.kie = {
    ok: !!config.kieApiKey,
    reason: config.kieApiKey ? undefined : 'API key missing',
  }

  return result
})
