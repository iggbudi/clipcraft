import { getConfig } from './config'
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

  const model = params.model || config.kieImageModel
  if (!model) {
    throw new Error('No model specified and KIE_IMAGE_MODEL is not configured')
  }

  const url = `${config.kieBaseUrl.replace(/\/$/, '')}/v1/images/generations`

  const body: any = {
    model,
    prompt: params.prompt,
    n: 1,
    size: '1024x1024',
  }

  // Add reference images if provided
  if (params.images && params.images.length > 0) {
    body.image = params.images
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

  return {
    taskId: data.id || data.task_id || '',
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

  const url = `${config.kieBaseUrl.replace(/\/$/, '')}/v1/images/generations/${taskId}`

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

  // Normalize status
  let status: KieTaskStatus['status'] = 'pending'
  if (data.status === 'succeeded' || data.status === 'completed') {
    status = 'completed'
  } else if (data.status === 'failed' || data.status === 'error') {
    status = 'failed'
  } else if (data.status === 'processing' || data.status === 'in_progress') {
    status = 'processing'
  }

  // Extract output URL
  const outputUrl = data.output?.[0] || data.data?.[0]?.url || data.url || undefined

  return {
    status,
    outputUrl,
    error: data.error || undefined,
    progress: data.progress || undefined,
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

  const model = params.model || config.kieAudioModel
  if (!model) {
    throw new Error('No model specified and KIE_AUDIO_MODEL is not configured')
  }

  const url = `${config.kieBaseUrl.replace(/\/$/, '')}/v1/audio/speech`

  const body: any = {
    model,
    input: params.script,
    voice: params.voice || 'alloy',
    response_format: 'mp3',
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

  return {
    taskId: data.id || data.task_id || '',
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
