// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },

  vite: {
    optimizeDeps: {
      include: [
        '@vue/devtools-core',
        '@vue/devtools-kit',
      ]
    }
  },

  // SPA mode
  ssr: false,

  // TypeScript strict mode
  typescript: {
    strict: true
  },

  // Global CSS
  css: ['~/assets/css/tokens.css'],

  // App config
  app: {
    head: {
      title: 'ClipCraft',
      meta: [
        { name: 'description', content: 'Short ad production pipeline' }
      ],
      link: [
        { rel: 'icon', type: 'image/png', href: '/logo.png' }
      ]
    }
  },

  // Runtime config (from .env)
  runtimeConfig: {
    databaseUrl: process.env.DATABASE_URL || 'file:./data/clipcraft.db',
    promptLlmProvider: process.env.PROMPT_LLM_PROVIDER || '9router',
    promptLlmBaseUrl: process.env.PROMPT_LLM_BASE_URL || '',
    promptLlmApiKey: process.env.PROMPT_LLM_API_KEY || '',
    promptLlmModel: process.env.PROMPT_LLM_MODEL || '',
    promptLlmModels: process.env.PROMPT_LLM_MODELS || '',
    promptLlmReasoningEffort: process.env.PROMPT_LLM_REASONING_EFFORT || 'high',
    promptLlmTimeoutSeconds: process.env.PROMPT_LLM_TIMEOUT_SECONDS || '120',
    kieApiKey: process.env.KIE_API_KEY || '',
    kieBaseUrl: process.env.KIE_BASE_URL || 'https://api.kie.ai',
    kieImageModel: process.env.KIE_IMAGE_MODEL || '',
    kieVideoModel: process.env.KIE_VIDEO_MODEL || '',
    kieAudioModel: process.env.KIE_AUDIO_MODEL || '',
    ffmpegPath: process.env.FFMPEG_PATH || 'ffmpeg',
    ffprobePath: process.env.FFPROBE_PATH || 'ffprobe',
    pollIntervalSeconds: process.env.POLL_INTERVAL_SECONDS || '5',
    pollMaxAttempts: process.env.POLL_MAX_ATTEMPTS || '30',
    pollConcurrency: process.env.POLL_CONCURRENCY || '2',
  }
})
