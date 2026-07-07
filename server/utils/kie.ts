import { getConfig, isDryRun } from './config'
import { generatePlaceholderImage, generatePlaceholderAudio, generatePlaceholderVideo } from './dry-run'

export interface KieImageParams {
  prompt: string
  images?: string[] // Array of image URLs
  model?: string
}

export interface KieTaskResult {
  taskId: string
  provider: string
}

export interface KieTaskStatus {
  status: 'pending' | 'processing' | 'completed' | 'failed'
  outputUrl?: string
  error?: string
  progress?: number
}

export async function submitKieImageJob(params: KieImageParams): Promise<KieTaskResult> {
  const config = getConfig()

  // Dry run mode - return mock task ID
  if (await isDryRun()) {
    return {
      taskId: `dry-run-image-${Date.now()}`,
      provider: 'dry-run',
    }
  }

  if (!config.kieApiKey) {
    throw new Error('KIE_API_KEY is not configured')
  }

  const hasReferenceImages = !!params.images?.length
  const model = normalizeKieImageModel(params.model || config.kieImageModel, hasReferenceImages)
  if (!model) {
    throw new Error('No model specified and KIE_IMAGE_MODEL is not configured')
  }

  const url = `${config.kieBaseUrl.replace(/\/$/, '')}/api/v1/jobs/createTask`

  const body: any = {
    model,
    input: {
      prompt: params.prompt,
      aspect_ratio: 'auto',
    },
  }

  // Add reference images if provided
  if (hasReferenceImages) {
    body.input.input_urls = params.images
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.kieApiKey}`,
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const errorText = await response.text().catch(() => 'Unknown error')
    throw new Error(`Kie API error (${response.status}): ${errorText}`)
  }

  const data = await response.json() as any
  assertKieCreateTaskSuccess(data, 'Kie image')
  const taskId = extractKieTaskId(data)

  if (!taskId) {
    throw new Error(`Kie image API response did not include a taskId: ${JSON.stringify(data)}`)
  }

  return {
    taskId,
    provider: 'kie',
  }
}

export async function getKieTask(taskId: string): Promise<KieTaskStatus> {
  const config = getConfig()

  // Dry run mode - return mock completed status
  if (taskId.startsWith('dry-run-') || await isDryRun()) {
    // Simulate a short delay for realism
    await new Promise(resolve => setTimeout(resolve, 100))
    
    // Return a placeholder URL that will be handled by the runner
    return {
      status: 'completed',
      outputUrl: `dry-run://placeholder/${taskId}`,
    }
  }

  if (!config.kieApiKey) {
    throw new Error('KIE_API_KEY is not configured')
  }

  const url = `${config.kieBaseUrl.replace(/\/$/, '')}/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${config.kieApiKey}`,
    },
  })

  if (!response.ok) {
    const errorText = await response.text().catch(() => 'Unknown error')
    throw new Error(`Kie task status error (${response.status}): ${errorText}`)
  }

  const data = await response.json() as any
  const record = data.data || data

  // Normalize status
  let status: KieTaskStatus['status'] = 'pending'
  const providerStatus = String(record.state || record.status || '').toLowerCase()

  if (providerStatus === 'success' || providerStatus === 'succeeded' || providerStatus === 'completed') {
    status = 'completed'
  } else if (providerStatus === 'fail' || providerStatus === 'failed' || providerStatus === 'error') {
    status = 'failed'
  } else if (providerStatus === 'generating' || providerStatus === 'processing' || providerStatus === 'in_progress') {
    status = 'processing'
  }

  // Extract output URL
  const outputUrl = extractKieOutputUrl(record)

  return {
    status,
    outputUrl,
    error: formatKieTaskError(taskId, record, data),
    progress: record.progress || undefined,
  }
}

function extractKieTaskId(response: any): string {
  return String(
    response?.data?.taskId ||
    response?.data?.task_id ||
    response?.taskId ||
    response?.task_id ||
    response?.id ||
    '',
  )
}

function assertKieCreateTaskSuccess(response: any, label: string) {
  if (response?.code && response.code !== 200) {
    throw new Error(`${label} API error (${response.code}): ${response.msg || JSON.stringify(response)}`)
  }
}

function normalizeKieImageModel(model: string, hasReferenceImages: boolean): string {
  if (hasReferenceImages && model.includes('text-to-image')) {
    return model.replace('text-to-image', 'image-to-image')
  }

  if (!hasReferenceImages && model.includes('image-to-image')) {
    return model.replace('image-to-image', 'text-to-image')
  }

  return model
}

function normalizeKieAudioModel(model: string): string {
  const trimmed = model.trim()

  if (!trimmed || trimmed === 'elevenlabs-v3') {
    return 'elevenlabs/text-to-speech-multilingual-v2'
  }

  if (trimmed === 'elevenlabs-v2') {
    return 'elevenlabs/text-to-speech-multilingual-v2'
  }

  if (trimmed === 'elevenlabs-dialogue-v3') {
    return 'elevenlabs/text-to-dialogue-v3'
  }

  return trimmed
}

function normalizeKieVoice(voice: string | undefined, model: string): string {
  if (model.includes('text-to-dialogue')) {
    const dialogueVoiceMap: Record<string, string> = {
      alloy: 'EkK5I93UQWFDigLMpZcX',
      echo: 'Z3R5wn05IrDiVCyEkUrK',
      fable: 'NNl6r8mD7vthiJatiJt1',
      onyx: 'EkK5I93UQWFDigLMpZcX',
      nova: 'Z3R5wn05IrDiVCyEkUrK',
      shimmer: 'NNl6r8mD7vthiJatiJt1',
    }

    return dialogueVoiceMap[voice || ''] || voice || 'EkK5I93UQWFDigLMpZcX'
  }

  const voiceMap: Record<string, string> = {
    alloy: '21m00Tcm4TlvDq8ikWAM',
    echo: 'pNInz6obpgDQGcFmaJgB',
    fable: 'ErXwobaYiN019PkySvjV',
    onyx: 'VR6AewLTigWG4xSOukaG',
    nova: 'EXAVITQu4vr4xnSDxMaL',
    shimmer: 'MF3mGyEYCl7XYWbV9V6O',
  }

  return voiceMap[voice || ''] || voice || '21m00Tcm4TlvDq8ikWAM'
}

function detectKieLanguageCode(text: string): string {
  const normalized = ` ${text.toLowerCase()} `
  const indonesianSignals = [
    ' aku ',
    ' kamu ',
    ' saya ',
    ' kita ',
    ' ini ',
    ' itu ',
    ' yang ',
    ' dan ',
    ' dengan ',
    ' untuk ',
    ' karena ',
    ' banget ',
    ' nih ',
    ' dong ',
    ' ya ',
    ' sih ',
    ' kulit ',
    ' cerah ',
    ' lembap ',
  ]

  return indonesianSignals.some((signal) => normalized.includes(signal)) ? 'id' : ''
}

function formatKieTaskError(taskId: string, record: any, response: any): string | undefined {
  const failMessage = record?.failMsg || record?.error
  const failCode = record?.failCode

  if (failMessage) {
    return `taskId=${taskId}${failCode ? ` failCode=${failCode}` : ''} ${failMessage}`
  }

  if (response?.code && response.code !== 200) {
    return `taskId=${taskId} code=${response.code} ${response.msg || 'Kie task query failed'}`
  }

  return undefined
}

function extractKieOutputUrl(record: any): string | undefined {
  const directUrl =
    record?.output?.[0] ||
    record?.data?.[0]?.url ||
    record?.url ||
    undefined

  if (directUrl) return directUrl

  const resultJson = record?.resultJson
  if (!resultJson) return undefined

  try {
    const parsed = typeof resultJson === 'string' ? JSON.parse(resultJson) : resultJson
    return (
      parsed.resultUrls?.[0] ||
      parsed.result_urls?.[0] ||
      parsed.urls?.[0] ||
      parsed.url ||
      undefined
    )
  } catch {
    return undefined
  }
}

export interface KieAudioParams {
  script: string
  voice?: string
  model?: string
}

export interface KieVideoParams {
  prompt: string
  images?: string[] // Reference images ordered by priority
  audio?: string // Fitted audio URL
  duration?: number
  aspectRatio?: string
  model?: string
}

export async function submitKieAudioJob(params: KieAudioParams): Promise<KieTaskResult> {
  const config = getConfig()

  // Dry run mode - return mock task ID
  if (await isDryRun()) {
    return {
      taskId: `dry-run-audio-${Date.now()}`,
      provider: 'dry-run',
    }
  }

  if (!config.kieApiKey) {
    throw new Error('KIE_API_KEY is not configured')
  }

  const model = normalizeKieAudioModel(params.model || config.kieAudioModel)
  if (!model) {
    throw new Error('No model specified and KIE_AUDIO_MODEL is not configured')
  }

  const url = `${config.kieBaseUrl.replace(/\/$/, '')}/api/v1/jobs/createTask`

  const voice = normalizeKieVoice(params.voice, model)
  const languageCode = detectKieLanguageCode(params.script)
  const body: any = {
    model,
    input: model.includes('text-to-dialogue')
      ? {
          dialogue: [
            {
              text: params.script,
              voice,
            },
          ],
          stability: 0.5,
        }
      : {
          text: params.script,
          voice,
          stability: 0.5,
          similarity_boost: 0.75,
          style: 0,
          speed: 1,
          timestamps: false,
          previous_text: '',
          next_text: '',
          language_code: languageCode,
        },
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.kieApiKey}`,
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const errorText = await response.text().catch(() => 'Unknown error')
    throw new Error(`Kie audio API error (${response.status}): ${errorText}`)
  }

  const data = await response.json() as any
  assertKieCreateTaskSuccess(data, 'Kie audio')

  const taskId = extractKieTaskId(data)

  if (!taskId) {
    throw new Error(`Kie audio API response did not include a taskId: ${JSON.stringify(data)}`)
  }

  return {
    taskId,
    provider: 'kie',
  }
}

export async function submitKieVideoJob(params: KieVideoParams): Promise<KieTaskResult> {
  const config = getConfig()

  // Dry run mode - return mock task ID
  if (await isDryRun()) {
    return {
      taskId: `dry-run-video-${Date.now()}`,
      provider: 'dry-run',
    }
  }

  if (!config.kieApiKey) {
    throw new Error('KIE_API_KEY is not configured')
  }

  const model = params.model || config.kieVideoModel
  if (!model) {
    throw new Error('No model specified and KIE_VIDEO_MODEL is not configured')
  }

  const url = `${config.kieBaseUrl.replace(/\/$/, '')}/v1/videos/generations`

  const body: any = {
    model,
    prompt: params.prompt,
    duration: params.duration || 20,
    aspect_ratio: params.aspectRatio || '9:16',
  }

  // Add reference images if provided (ordered by priority)
  if (params.images && params.images.length > 0) {
    body.image = params.images
  }

  // Add audio if provided
  if (params.audio) {
    body.audio = params.audio
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.kieApiKey}`,
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const errorText = await response.text().catch(() => 'Unknown error')
    throw new Error(`Kie video API error (${response.status}): ${errorText}`)
  }

  const data = await response.json() as any
  assertKieCreateTaskSuccess(data, 'Kie video')

  return {
    taskId: data.id || data.task_id || '',
    provider: 'kie',
  }
}

export function extractKieMediaUrls(response: any): string[] {
  const urls: string[] = []

  // Handle different response formats
  if (Array.isArray(response.output)) {
    urls.push(...response.output.filter(Boolean))
  }

  if (Array.isArray(response.data)) {
    for (const item of response.data) {
      if (item.url) urls.push(item.url)
    }
  }

  if (response.url) {
    urls.push(response.url)
  }

  return urls
}
