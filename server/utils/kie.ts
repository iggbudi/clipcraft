import { getConfig, isDryRun } from './config'

export interface KieImageParams {
  prompt: string
  images?: string[]
  model?: string
}

export interface KieAudioParams {
  script: string
  voice?: string
  model?: string
}

export interface KieVideoParams {
  prompt: string
  images?: string[]
  audio?: string
  duration?: number
  aspectRatio?: string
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

  if (await isDryRun()) {
    return { taskId: `dry-run-image-${Date.now()}`, provider: 'dry-run' }
  }

  if (!config.kieApiKey) {
    throw new Error('KIE_API_KEY is not configured')
  }

  const hasReferenceImages = !!params.images?.length
  const model = normalizeKieImageModel(params.model || config.kieImageModel, hasReferenceImages)
  if (!model) {
    throw new Error('No model specified and KIE_IMAGE_MODEL is not configured')
  }

  const body: any = {
    model,
    input: {
      prompt: params.prompt,
      aspect_ratio: 'auto',
    },
  }

  if (hasReferenceImages) {
    body.input.input_urls = params.images
  }

  const data = await createKieTask(body, 'Kie image')
  const taskId = extractKieTaskId(data)

  if (!taskId) {
    throw new Error(`Kie image API response did not include taskId: ${JSON.stringify(data)}`)
  }

  return { taskId, provider: 'kie' }
}

export async function getKieTask(taskId: string): Promise<KieTaskStatus> {
  const config = getConfig()

  if (taskId.startsWith('dry-run-') || await isDryRun()) {
    await new Promise(resolve => setTimeout(resolve, 100))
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
  const providerStatus = String(record.state || record.status || '').toLowerCase()

  let status: KieTaskStatus['status'] = 'pending'
  if (['success', 'succeeded', 'completed'].includes(providerStatus)) {
    status = 'completed'
  } else if (['fail', 'failed', 'error'].includes(providerStatus)) {
    status = 'failed'
  } else if (['generating', 'processing', 'in_progress'].includes(providerStatus)) {
    status = 'processing'
  }

  return {
    status,
    outputUrl: extractKieOutputUrl(record),
    error: formatKieTaskError(taskId, record, data),
    progress: record.progress || undefined,
  }
}

export async function submitKieAudioJob(params: KieAudioParams): Promise<KieTaskResult> {
  const config = getConfig()

  if (await isDryRun()) {
    return { taskId: `dry-run-audio-${Date.now()}`, provider: 'dry-run' }
  }

  if (!config.kieApiKey) {
    throw new Error('KIE_API_KEY is not configured')
  }

  const model = normalizeKieAudioModel(params.model || config.kieAudioModel)
  if (!model) {
    throw new Error('No model specified and KIE_AUDIO_MODEL is not configured')
  }

  const voiceCandidates = normalizeKieVoiceCandidates(params.voice, model)
  const languageCode = detectKieLanguageCode(params.script)
  let lastVoiceError = ''

  for (const voice of voiceCandidates) {
    const body: any = {
      model,
      input: model.includes('text-to-dialogue')
        ? {
            dialogue: [{ text: params.script, voice }],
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

    const data = await createKieTask(body, 'Kie audio', { allowVoiceError: true })

    if (data?.code && data.code !== 200 && isKieVoiceAllowedError(data)) {
      lastVoiceError = String(data.msg || 'This voice is not within the range of allowed options')
      continue
    }

    assertKieCreateTaskSuccess(data, 'Kie audio')
    const taskId = extractKieTaskId(data)

    if (!taskId) {
      throw new Error(`Kie audio API response did not include taskId: ${JSON.stringify(data)}`)
    }

    return { taskId, provider: 'kie' }
  }

  throw new Error(
    `Kie audio API error (500): ${lastVoiceError || 'This voice is not within the range of allowed options'}; tried voices: ${voiceCandidates.join(', ')}`,
  )
}

export async function submitKieVideoJob(params: KieVideoParams): Promise<KieTaskResult> {
  const config = getConfig()

  if (await isDryRun()) {
    return { taskId: `dry-run-video-${Date.now()}`, provider: 'dry-run' }
  }

  if (!config.kieApiKey) {
    throw new Error('KIE_API_KEY is not configured')
  }

  const model = params.model || config.kieVideoModel
  if (!model) {
    throw new Error('No model specified and KIE_VIDEO_MODEL is not configured')
  }

  const data = await createKieTask({
    model,
    input: {
      prompt: params.prompt,
      images: params.images,
      audio: params.audio,
      duration: params.duration || 20,
      aspect_ratio: params.aspectRatio || '9:16',
    },
  }, 'Kie video')

  const taskId = extractKieTaskId(data)
  if (!taskId) {
    throw new Error(`Kie video API response did not include taskId: ${JSON.stringify(data)}`)
  }

  return { taskId, provider: 'kie' }
}

export function extractKieMediaUrls(response: any): string[] {
  const urls: string[] = []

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

async function createKieTask(body: any, label: string, options?: { allowVoiceError?: boolean }) {
  const config = getConfig()
  const url = `${config.kieBaseUrl.replace(/\/$/, '')}/api/v1/jobs/createTask`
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
    throw new Error(`${label} API error (${response.status}): ${errorText}`)
  }

  const data = await response.json() as any
  if (!options?.allowVoiceError) {
    assertKieCreateTaskSuccess(data, label)
  }

  return data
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

function isKieVoiceAllowedError(response: any): boolean {
  return String(response?.msg || '').toLowerCase().includes('voice')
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

  if (!trimmed || trimmed === 'elevenlabs-v3' || trimmed === 'elevenlabs-v2') {
    return 'elevenlabs/text-to-speech-multilingual-v2'
  }

  if (trimmed === 'elevenlabs-dialogue-v3') {
    return 'elevenlabs/text-to-dialogue-v3'
  }

  return trimmed
}

function normalizeKieVoiceCandidates(voice: string | undefined, model: string): string[] {
  const selectedVoice = (voice || '').trim()
  const selectedKey = selectedVoice.toLowerCase()

  if (model.includes('text-to-dialogue')) {
    const dialogueVoiceMap: Record<string, string> = {
      alloy: 'EkK5I93UQWFDigLMpZcX',
      rachel: 'EkK5I93UQWFDigLMpZcX',
      echo: 'Z3R5wn05IrDiVCyEkUrK',
      adam: 'Z3R5wn05IrDiVCyEkUrK',
      fable: 'NNl6r8mD7vthiJatiJt1',
      antoni: 'NNl6r8mD7vthiJatiJt1',
      onyx: 'EkK5I93UQWFDigLMpZcX',
      arnold: 'EkK5I93UQWFDigLMpZcX',
      nova: 'Z3R5wn05IrDiVCyEkUrK',
      bella: 'Z3R5wn05IrDiVCyEkUrK',
      shimmer: 'NNl6r8mD7vthiJatiJt1',
      elli: 'NNl6r8mD7vthiJatiJt1',
    }

    return uniqueStrings([dialogueVoiceMap[selectedKey], selectedVoice, 'EkK5I93UQWFDigLMpZcX'])
  }

  const voiceMap: Record<string, string> = {
    alloy: '21m00Tcm4TlvDq8ikWAM',
    rachel: '21m00Tcm4TlvDq8ikWAM',
    echo: 'pNInz6obpgDQGcFmaJgB',
    adam: 'pNInz6obpgDQGcFmaJgB',
    fable: 'ErXwobaYiN019PkySvjV',
    antoni: 'ErXwobaYiN019PkySvjV',
    onyx: 'VR6AewLTigWG4xSOukaG',
    arnold: 'VR6AewLTigWG4xSOukaG',
    nova: 'EXAVITQu4vr4xnSDxMaL',
    bella: 'EXAVITQu4vr4xnSDxMaL',
    shimmer: 'MF3mGyEYCl7XYWbV9V6O',
    elli: 'MF3mGyEYCl7XYWbV9V6O',
  }
  const nameFallbacks: Record<string, string> = {
    '21m00Tcm4TlvDq8ikWAM': 'Rachel',
    pNInz6obpgDQGcFmaJgB: 'Adam',
    ErXwobaYiN019PkySvjV: 'Antoni',
    VR6AewLTigWG4xSOukaG: 'Arnold',
    EXAVITQu4vr4xnSDxMaL: 'Bella',
    MF3mGyEYCl7XYWbV9V6O: 'Elli',
  }
  const voiceId = voiceMap[selectedKey] || selectedVoice || '21m00Tcm4TlvDq8ikWAM'

  return uniqueStrings([voiceId, nameFallbacks[voiceId], selectedVoice, '21m00Tcm4TlvDq8ikWAM', 'Rachel'])
}

function uniqueStrings(values: Array<string | undefined>): string[] {
  return Array.from(new Set(values.filter(Boolean) as string[]))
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

  return indonesianSignals.some(signal => normalized.includes(signal)) ? 'id' : ''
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
