import { z } from 'zod'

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

  // Kie
  kieApiKey: z.string().default(''),
  kieBaseUrl: z.string().default('https://api.kie.ai'),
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
  dryRun: z.coerce.boolean().default(false),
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
    kieApiKey: process.env.KIE_API_KEY,
    kieBaseUrl: process.env.KIE_BASE_URL,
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
