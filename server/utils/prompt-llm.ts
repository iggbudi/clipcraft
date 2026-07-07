import { getConfig } from './config'
import { getMockPromptResponse } from './dry-run'

export interface PromptMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface CallPromptLlmParams {
  messages: PromptMessage[]
  model?: string
  temperature?: number
  responseFormat?: 'text' | 'json'
}

export interface PromptLlmResult {
  text: string
  model: string
  provider: string
  usage?: {
    promptTokens?: number
    completionTokens?: number
    totalTokens?: number
  }
}

export async function callPromptLlm(params: CallPromptLlmParams): Promise<PromptLlmResult> {
  const config = getConfig()

  // Dry run mode - return mock response
  if (await isDryRun()) {
    // Extract template key from system message if available
    const systemMsg = params.messages.find(m => m.role === 'system')?.content || ''
    let templateKey = 'unknown'
    
    // Try to detect template type from system message
    if (systemMsg.includes('character') || systemMsg.includes('actor')) {
      templateKey = 'character_sheet_prompt_v1'
    } else if (systemMsg.includes('product')) {
      templateKey = 'product_sheet_prompt_v1'
    } else if (systemMsg.includes('environment') || systemMsg.includes('place')) {
      templateKey = 'environment_sheet_prompt_v1'
    } else if (systemMsg.includes('scene') || systemMsg.includes('UGC')) {
      templateKey = 'scene_generator_v1'
    } else if (systemMsg.includes('audio') || systemMsg.includes('ElevenLabs')) {
      templateKey = 'audio_script_v1'
    } else if (systemMsg.includes('Seedance') || systemMsg.includes('video')) {
      templateKey = 'seedance2_video_prompt_v1'
    }

    return {
      text: getMockPromptResponse(templateKey),
      model: 'dry-run-model',
      provider: 'dry-run',
      usage: { promptTokens: 100, completionTokens: 200, totalTokens: 300 },
    }
  }

  if (!config.promptLlmApiKey) {
    throw new Error('PROMPT_LLM_API_KEY is not configured')
  }

  if (!config.promptLlmBaseUrl) {
    throw new Error('PROMPT_LLM_BASE_URL is not configured')
  }

  const model = params.model || config.promptLlmModel
  if (!model) {
    throw new Error('No model specified and PROMPT_LLM_MODEL is not configured')
  }

  const temperature = params.temperature ?? 0.4

  // Build request body
  const body: any = {
    model,
    messages: params.messages,
    temperature,
    stream: false,
  }

  // Add reasoning effort if configured
  if (config.promptLlmReasoningEffort === 'high') {
    body.reasoning = { effort: 'high' }
  }

  // Add response format if JSON requested
  if (params.responseFormat === 'json') {
    body.response_format = { type: 'json_object' }
  }

  // Make API call
  const url = `${config.promptLlmBaseUrl.replace(/\/$/, '')}/v1/chat/completions`

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.promptLlmApiKey}`,
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const errorText = await response.text().catch(() => 'Unknown error')
    throw new Error(`Prompt LLM API error (${response.status}): ${errorText}`)
  }

  const data = parsePromptLlmResponse(await response.text(), model)

  // Extract response text
  const text = data.choices?.[0]?.message?.content || ''
  const usage = data.usage

  return {
    text,
    model: data.model || model,
    provider: config.promptLlmProvider,
    usage: usage ? {
      promptTokens: usage.prompt_tokens,
      completionTokens: usage.completion_tokens,
      totalTokens: usage.total_tokens,
    } : undefined,
  }
}

function parsePromptLlmResponse(raw: string, fallbackModel: string): any {
  const trimmed = raw.trim()

  if (!trimmed) {
    throw new Error('Prompt LLM API returned an empty response')
  }

  if (!trimmed.startsWith('data:')) {
    return JSON.parse(trimmed)
  }

  let content = ''
  let model = fallbackModel
  let usage: any

  for (const line of trimmed.split(/\r?\n/)) {
    const value = line.trim()

    if (!value.startsWith('data:')) continue

    const payload = value.slice(5).trim()
    if (!payload || payload === '[DONE]') continue

    const chunk = JSON.parse(payload)
    model = chunk.model || model
    usage = chunk.usage || usage

    for (const choice of chunk.choices || []) {
      const deltaContent = choice.delta?.content
      const messageContent = choice.message?.content

      if (typeof deltaContent === 'string') content += deltaContent
      if (typeof messageContent === 'string') content += messageContent
    }
  }

  if (!content) {
    throw new Error('Prompt LLM streaming response did not include message content')
  }

  return {
    model,
    usage,
    choices: [
      {
        message: {
          content,
        },
      },
    ],
  }
}

// Helper to build system + user messages for prompt templates
export function buildPromptMessages(
  systemPrompt: string,
  userInput: string,
  references?: Record<string, string>
): PromptMessage[] {
  const messages: PromptMessage[] = [
    { role: 'system', content: systemPrompt },
  ]

  // Build user message with optional reference context
  let userContent = userInput

  if (references && Object.keys(references).length > 0) {
    const refContext = Object.entries(references)
      .map(([key, value]) => `## ${key}\n${value}`)
      .join('\n\n')

    userContent = `${userInput}\n\n---\n\n## Reference Context\n${refContext}`
  }

  messages.push({ role: 'user', content: userContent })

  return messages
}
