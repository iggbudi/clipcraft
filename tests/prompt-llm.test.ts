import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { applyReasoningEffort, applyTemperature, buildChatCompletionsUrl } from '../server/utils/provider-url.ts'

test('chat completions URL accepts provider base URLs with or without /v1', () => {
  assert.equal(buildChatCompletionsUrl('https://api.openai.com'), 'https://api.openai.com/v1/chat/completions')
  assert.equal(buildChatCompletionsUrl('https://provider.example/v1/'), 'https://provider.example/v1/chat/completions')
})

test('reasoning effort uses the parameter shape supported by each provider', () => {
  const openAiBody: Record<string, unknown> = {}
  applyReasoningEffort(openAiBody, 'OpenAI', 'high')
  assert.deepEqual(openAiBody, { reasoning_effort: 'high' })

  const compatibleBody: Record<string, unknown> = {}
  applyReasoningEffort(compatibleBody, '9router', 'high')
  assert.deepEqual(compatibleBody, { reasoning: { effort: 'high' } })
})

test('temperature is omitted for OpenAI reasoning models and retained otherwise', () => {
  const highReasoningBody: Record<string, unknown> = {}
  applyTemperature(highReasoningBody, 'OpenAI', 'high', 0.4, 'gpt-4.1')
  assert.deepEqual(highReasoningBody, {})

  const gpt5Body: Record<string, unknown> = {}
  applyTemperature(gpt5Body, 'OpenAI', 'medium', 0.4, 'gpt-5.6-sol')
  assert.deepEqual(gpt5Body, {})

  const oSeriesBody: Record<string, unknown> = {}
  applyTemperature(oSeriesBody, 'OpenAI', '', 0.4, 'o3-mini')
  assert.deepEqual(oSeriesBody, {})

  const compatibleBody: Record<string, unknown> = {}
  applyTemperature(compatibleBody, '9router', 'high', 0.4, 'gpt-5.6-sol')
  assert.deepEqual(compatibleBody, { temperature: 0.4 })

  const standardOpenAiBody: Record<string, unknown> = {}
  applyTemperature(standardOpenAiBody, 'OpenAI', '', 0.4, 'gpt-4.1')
  assert.deepEqual(standardOpenAiBody, { temperature: 0.4 })
})

test('prompt LLM request bounds both fetch and response body time', async () => {
  const source = await readFile(new URL('../server/utils/prompt-llm.ts', import.meta.url), 'utf8')
  assert.match(source, /const controller = new AbortController\(\)/)
  assert.match(source, /signal: controller\.signal/)
  assert.ok(source.indexOf('responseText = await response.text()') < source.indexOf('clearTimeout(timeout)'))
  assert.match(source, /Prompt LLM request timed out after/)
})

test('poller fails interrupted prompt jobs and product UI has a monitoring deadline', async () => {
  const runner = await readFile(new URL('../server/utils/runner.ts', import.meta.url), 'utf8')
  const poller = runner.slice(runner.indexOf('export async function failStalePromptJobs'))
  assert.match(poller, /status = 'running' AND kind LIKE 'prompt_%'/)
  assert.match(poller, /stale_prompt_timeout/)
  assert.ok(poller.indexOf('await failStalePromptJobs()') < poller.indexOf("status = 'running' AND kind = 'image'"))

  const tracker = await readFile(new URL('../app/composables/useJobTracker.ts', import.meta.url), 'utf8')
  assert.match(tracker, /timeout\?: number/)
  assert.match(tracker, /callbacks\.timeout \|\| 15 \* 60 \* 1000/)
  assert.match(tracker, /callbacks\.failed\?\./)

  const productStudio = await readFile(new URL('../app/components/ReferenceStudio.vue', import.meta.url), 'utf8')
  assert.match(productStudio, /timeout: 3 \* 60 \* 1000/)
})
