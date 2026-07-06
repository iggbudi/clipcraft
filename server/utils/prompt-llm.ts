import { getConfig } from './config'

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

  const data = await response.json() as any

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
