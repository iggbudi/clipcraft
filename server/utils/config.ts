import { z } from 'zod'

const envBoolean = z.preprocess((value) => {
  if (typeof value !== 'string') return value

  const normalized = value.trim().toLowerCase()
  if (['true', '1', 'yes', 'on'].includes(normalized)) return true
  if (['false', '0', 'no', 'off', ''].includes(normalized)) return false

  return value
}, z.boolean())

const envSchema = z.object({
  // Database
  databaseUrl: z.string().default('file:./data/clipcraft.db'),

  // App
  appBaseUrl: z.string().default('http://localhost:3000'),

  // Prompt LLM
  promptLlmProvider: z.string().default('9router'),
  promptLlmBaseUrl: z.string().default(''),
  promptLlmApiKey: z.string().default(''),
  promptLlmModel: z.string().default(''),
  promptLlmModels: z.string().default(''),
  promptLlmReasoningEffort: z.string().default('high'),
  promptLlmTimeoutSeconds: z.coerce.number().int().min(10).max(600).default(120),

  // Kie
  kieApiKey: z.string().default(''),
  kieBaseUrl: z.string().default('https://api.kie.ai'),
  kieUploadUrl: z.string().default('https://kieai.redpandaai.co/api/file-stream-upload'),
  kieImageModel: z.string().default(''),
  kieVideoModel: z.string().default(''),
  kieAudioModel: z.string().default(''),

  // R2 (optional)
  r2AccountId: z.string().default(''),
  r2AccessKeyId: z.string().default(''),
  r2SecretAccessKey: z.string().default(''),
  r2Bucket: z.string().default(''),
  r2PublicBaseUrl: z.string().default(''),

  // Audio
  ffmpegPath: z.string().default('ffmpeg'),
  ffprobePath: z.string().default('ffprobe'),

  // Job Runner
  pollIntervalSeconds: z.coerce.number().default(5),
  pollMaxAttempts: z.coerce.number().default(30),
  pollConcurrency: z.coerce.number().default(2),

  // Dry Run
  dryRun: envBoolean.default(false),
})

export type Config = z.infer<typeof envSchema>

let _config: Config | null = null

export function getConfig(): Config {
  if (_config) return _config

  _config = envSchema.parse({
    databaseUrl: process.env.DATABASE_URL,
    appBaseUrl: process.env.APP_BASE_URL,
    promptLlmProvider: process.env.PROMPT_LLM_PROVIDER,
    promptLlmBaseUrl: process.env.PROMPT_LLM_BASE_URL,
    promptLlmApiKey: process.env.PROMPT_LLM_API_KEY,
    promptLlmModel: process.env.PROMPT_LLM_MODEL,
    promptLlmModels: process.env.PROMPT_LLM_MODELS,
    promptLlmReasoningEffort: process.env.PROMPT_LLM_REASONING_EFFORT,
    promptLlmTimeoutSeconds: process.env.PROMPT_LLM_TIMEOUT_SECONDS,
    kieApiKey: process.env.KIE_API_KEY,
    kieBaseUrl: process.env.KIE_BASE_URL,
    kieUploadUrl: process.env.KIE_UPLOAD_URL,
    kieImageModel: process.env.KIE_IMAGE_MODEL,
    kieVideoModel: process.env.KIE_VIDEO_MODEL,
    kieAudioModel: process.env.KIE_AUDIO_MODEL,
    r2AccountId: process.env.R2_ACCOUNT_ID,
    r2AccessKeyId: process.env.R2_ACCESS_KEY_ID,
    r2SecretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    r2Bucket: process.env.R2_BUCKET,
    r2PublicBaseUrl: process.env.R2_PUBLIC_BASE_URL,
    ffmpegPath: process.env.FFMPEG_PATH,
    ffprobePath: process.env.FFPROBE_PATH,
    pollIntervalSeconds: process.env.POLL_INTERVAL_SECONDS,
    pollMaxAttempts: process.env.POLL_MAX_ATTEMPTS,
    pollConcurrency: process.env.POLL_CONCURRENCY,
    dryRun: process.env.DRY_RUN,
  })

  return _config
}

// Get dry run status from database (overrides env)
export async function isDryRun(): Promise<boolean> {
  try {
    const result = await query(
      "SELECT value FROM operator_settings WHERE key = 'dry_run'"
    )
    if (result.rows.length > 0) {
      return String(result.rows[0].value || '') === 'true'
    }
  } catch (e) {
    // Fallback to env config
  }
  return getConfig().dryRun
}

// Set dry run status in database
export async function setDryRun(enabled: boolean): Promise<void> {
  await query(
    `INSERT OR REPLACE INTO operator_settings (key, value, description, updated_at)
     VALUES ('dry_run', ?, 'Dry run mode - skip API calls and use mock responses', datetime('now'))`,
    [enabled ? 'true' : 'false']
  )
}

// Safe config for API response (no secrets)
export function getPublicConfig() {
  const config = getConfig()
  return {
    database: { configured: !!config.databaseUrl },
    promptLlm: {
      provider: config.promptLlmProvider,
      configured: !!config.promptLlmApiKey,
      model: config.promptLlmModel,
    },
    kie: {
      configured: !!config.kieApiKey,
      baseUrl: config.kieBaseUrl,
    },
    ffmpeg: { configured: !!config.ffmpegPath },
    dryRun: config.dryRun,
  }
}
