import { getConfig, isDryRun } from './config'
import { redactSensitiveText } from './prompt-security'
import { basename } from 'path'
import { readFile } from 'fs/promises'
import { normalizeIndonesianPronunciation, sanitizeTurboTtsScript } from './audio-script'
import { assertProviderMediaUrl, buildVideoProviderContract, sanitizeProviderSnapshot, type VideoProviderMode } from './video-provider-contract'

export interface KieImageParams {
  prompt: string
  images?: string[]
  model?: string
  aspectRatio?: '9:16' | '16:9' | '1:1'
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
  resolution?: '480p' | '720p'
  model?: string
}

export interface KieTaskResult {
  taskId: string
  provider: string
  requestedModel?: string
  normalizedModel?: string
  mode?: VideoProviderMode
  modeReason?: string
  requestSnapshot?: any
  responseSnapshot?: any
}

export interface KieTaskStatus {
  status: 'pending' | 'processing' | 'completed' | 'failed'
  outputUrl?: string
  error?: string
  progress?: number
  responseSnapshot?: any
}

export async function uploadKieFile(filePath: string, mime: string): Promise<string> {
  const config = getConfig()
  if (await isDryRun()) return `https://dry-run.invalid/reference/${encodeURIComponent(basename(filePath))}`
  if (!config.kieApiKey) throw new Error('KIE_API_KEY is not configured')

  const form = new FormData()
  const bytes = await readFile(filePath)
  form.append('file', new Blob([bytes], { type: mime }), basename(filePath))
  form.append('uploadPath', 'clipcraft/references')

  const response = await fetch(config.kieUploadUrl, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${config.kieApiKey}` },
    body: form,
  })
  const text = await response.text()
  if (!response.ok) {
    throw new Error(`Kie file upload error (${response.status}): ${redactSensitiveText(text, [config.kieApiKey])}`)
  }

  let data: any
  try { data = JSON.parse(text) } catch { throw new Error('Kie file upload returned an invalid response') }
  const url = data?.data?.downloadUrl || data?.data?.url || data?.downloadUrl || data?.url
  if (!url) throw new Error(`Kie file upload response did not include a URL: ${redactSensitiveText(text, [config.kieApiKey])}`)
  return assertProviderMediaUrl(String(url), config.kieBaseUrl)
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
      aspect_ratio: params.aspectRatio || 'auto',
    },
  }

  if (hasReferenceImages) {
    body.input.input_urls = params.images
  }

  const data = await createKieTask(body, 'Kie image')
  const taskId = extractKieTaskId(data)

  if (!taskId) {
    throw new Error(`Kie image API response did not include taskId: ${redactSensitiveText(JSON.stringify(data), [config.kieApiKey])}`)
  }

  return { taskId, provider: 'kie' }
}

export async function getKieTask(taskId: string): Promise<KieTaskStatus> {
  const config = getConfig()
  if (!/^[A-Za-z0-9._:-]{1,200}$/.test(taskId)) throw new Error('Kie task ID is invalid')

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
    throw new Error(`Kie task status error (${response.status}): ${redactSensitiveText(errorText, [config.kieApiKey])}`)
  }

  let data: any
  try { data = await response.json() } catch { throw new Error('Kie task status returned invalid JSON') }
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

  const outputUrl = extractKieOutputUrl(record)
  if (status === 'completed' && !outputUrl) {
    return { status: 'failed', error: 'Kie completed response did not include an output URL', responseSnapshot: sanitizeProviderSnapshot(data) }
  }
  const validatedOutputUrl = outputUrl ? assertProviderMediaUrl(String(outputUrl), config.kieBaseUrl) : undefined
  return {
    status,
    outputUrl: validatedOutputUrl,
    error: formatKieTaskError(taskId, record, data),
    progress: record.progress || undefined,
    responseSnapshot: sanitizeProviderSnapshot(data),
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
  const spokenText = model.includes('text-to-dialogue')
    ? params.script
    : normalizeIndonesianPronunciation(params.script)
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
            text: spokenText,
            voice,
            stability: 0.5,
            similarity_boost: 0.75,
            style: 0,
            speed: 1,
            timestamps: false,
            previous_text: '',
            next_text: '',
            // ClipCraft's audio workflow is Indonesian-first. Turbo v2.5 supports
            // explicit language enforcement, so do not leave pronunciation to
            // provider auto-detection (which is unreliable for short copy).
            language_code: 'id',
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
      throw new Error(`Kie audio API response did not include taskId: ${redactSensitiveText(JSON.stringify(data), [config.kieApiKey])}`)
    }

    return { taskId, provider: 'kie' }
  }

  throw new Error(
    `Kie audio API error (500): ${lastVoiceError || 'This voice is not within the range of allowed options'}; tried voices: ${voiceCandidates.join(', ')}`,
  )
}

export async function submitKieVideoJob(params: KieVideoParams): Promise<KieTaskResult> {
  const config = getConfig()
  const requestedModel = params.model || config.kieVideoModel
  if (!requestedModel) {
    throw new Error('No model specified and KIE_VIDEO_MODEL is not configured')
  }
  const contract = buildVideoProviderContract({
    requestedModel,
    prompt: params.prompt,
    imageUrls: params.images || [],
    duration: params.duration || 20,
    aspectRatio: params.aspectRatio || '9:16',
    resolution: params.resolution || '480p',
    continuityRequired: (params.images || []).length > 0,
    providerBaseUrl: config.kieBaseUrl,
  })
  if (await isDryRun()) {
    return {
      taskId: `dry-run-video-${Date.now()}`, provider: 'dry-run',
      requestedModel: contract.requestedModel, normalizedModel: contract.normalizedModel,
      mode: contract.mode, modeReason: contract.modeReason, requestSnapshot: contract.sanitizedPayload,
      responseSnapshot: { dryRun: true },
    }
  }
  if (!config.kieApiKey) throw new Error('KIE_API_KEY is not configured')

  const data = await createKieTask(contract.payload, 'Kie video')

  const taskId = extractKieTaskId(data)
  if (!taskId) {
    throw new Error(`Kie video API response did not include taskId: ${redactSensitiveText(JSON.stringify(data), [config.kieApiKey])}`)
  }

  return {
    taskId, provider: 'kie', requestedModel: contract.requestedModel,
    normalizedModel: contract.normalizedModel, mode: contract.mode, modeReason: contract.modeReason,
    requestSnapshot: contract.sanitizedPayload, responseSnapshot: sanitizeProviderSnapshot(data),
  }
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
    throw new Error(`${label} API error (${response.status}): ${redactSensitiveText(errorText, [config.kieApiKey])}`)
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
    throw new Error(`${label} API error (${response.code}): ${redactSensitiveText(String(response.msg || JSON.stringify(response)))}`)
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

  if (trimmed === 'text-to-speech-turbo-2-5') {
    return 'elevenlabs/text-to-speech-turbo-2-5'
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

function formatKieTaskError(taskId: string, record: any, response: any): string | undefined {
  const failMessage = record?.failMsg || record?.error
  const failCode = record?.failCode

  if (failMessage) {
    return `${failCode ? `failCode=${failCode} ` : ''}${redactSensitiveText(String(failMessage))}`
  }

  if (response?.code && response.code !== 200) {
    return `code=${response.code} ${redactSensitiveText(String(response.msg || 'Kie task query failed'))}`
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
