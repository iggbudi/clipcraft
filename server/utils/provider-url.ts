export function buildChatCompletionsUrl(baseUrl: string): string {
  const normalizedBaseUrl = baseUrl.trim().replace(/\/+$/, '').replace(/\/v1$/i, '')
  return `${normalizedBaseUrl}/v1/chat/completions`
}

export function applyReasoningEffort(body: Record<string, unknown>, provider: string, effort: string): void {
  if (effort !== 'high') return

  if (provider.trim().toLowerCase() === 'openai') {
    body.reasoning_effort = effort
  } else {
    body.reasoning = { effort }
  }
}

export function applyTemperature(
  body: Record<string, unknown>,
  provider: string,
  reasoningEffort: string,
  temperature: number,
  model = '',
): void {
  const isOpenAi = provider.trim().toLowerCase() === 'openai'
  const normalizedModel = model.trim().toLowerCase()
  const requiresDefaultTemperature = isOpenAi && (
    reasoningEffort === 'high'
    || /^(?:gpt-5(?:[.-]|$)|o[134](?:[.-]|$))/.test(normalizedModel)
  )
  if (!requiresDefaultTemperature) body.temperature = temperature
}
