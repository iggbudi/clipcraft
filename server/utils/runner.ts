import { query } from './db'
import { getJob, updateJobStatus, updateJobError, addJobEvent, incrementJobAttempts } from './jobs'
import { callPromptLlm, buildPromptMessages } from './prompt-llm'
import { randomUUID } from 'crypto'

// Template key mapping for job kinds
const TEMPLATE_KEY_MAP: Record<string, string> = {
  'prompt_character': 'character_sheet_prompt_v1',
  'prompt_product': 'product_sheet_prompt_v1',
  'prompt_environment': 'environment_sheet_prompt_v1',
  'prompt_scene': 'scene_generator_v1',
  'prompt_storyboard': 'storyboard_prompt_v1',
  'prompt_audio_script': 'audio_script_v1',
  'prompt_video': 'seedance2_video_prompt_v1',
}

export async function processPromptJob(jobId: string) {
  const job = await getJob(jobId)
  if (!job) {
    throw new Error(`Job ${jobId} not found`)
  }

  const jobKind = String(job.kind || '')
  const templateKey = TEMPLATE_KEY_MAP[jobKind]
  if (!templateKey) {
    throw new Error(`Unknown prompt job kind: ${jobKind}`)
  }

  // Update status to running
  await updateJobStatus(jobId, 'running')
  await addJobEvent(jobId, 'started')

  try {
    // Get template content
    const templateResult = await query(
      'SELECT content, version FROM prompt_template_versions WHERE key = ? ORDER BY version DESC LIMIT 1',
      [templateKey]
    )

    if (templateResult.rows.length === 0) {
      throw new Error(`Template "${templateKey}" not found`)
    }

    const template = templateResult.rows[0]
    const templateContent = String(template.content || '')
    const templateVersion = Number(template.version || 1)

    const payload = JSON.parse(String(job.payload || '{}'))

    // Build messages for LLM
    const messages = buildPromptMessages(
      templateContent,
      payload.userInput || '',
      payload.references
    )

    // Call LLM
    const result = await callPromptLlm({
      messages,
      responseFormat: payload.responseFormat,
    })

    // Save to prompt_records
    const recordId = randomUUID()
    await query(
      `INSERT INTO prompt_records (id, project_id, template_key, template_version, input_refs, output_text, model, provider, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
      [
        recordId,
        String(job.project_id || ''),
        templateKey,
        templateVersion,
        JSON.stringify(payload.referenceIds || []),
        result.text,
        result.model,
        result.provider,
      ]
    )

    // Update job status to completed
    await updateJobStatus(jobId, 'completed', {
      promptRecordId: recordId,
      model: result.model,
      provider: result.provider,
      usage: result.usage,
    })

    await addJobEvent(jobId, 'completed', {
      promptRecordId: recordId,
      model: result.model,
    })

    return { recordId, text: result.text }

  } catch (error: any) {
    const errorMessage = error.message || 'Unknown error'

    await updateJobError(jobId, errorMessage)
    await addJobEvent(jobId, 'failed', { error: errorMessage })
    await incrementJobAttempts(jobId)

    throw error
  }
}

// Poll for queued jobs and process them
export async function runJobPoller() {
  try {
    // Get queued jobs
    const result = await query(
      `SELECT id FROM jobs WHERE status = 'queued' ORDER BY created_at ASC LIMIT 1`
    )

    if (result.rows.length === 0) {
      return // No jobs to process
    }

    const jobId = String(result.rows[0].id || '')
    if (!jobId) return

    const job = await getJob(jobId)
    if (!job) return

    const kind = String(job.kind || '')

    // Process based on job kind
    if (kind.startsWith('prompt_')) {
      await processPromptJob(jobId)
    }
    // Other job kinds (image, audio, video) will be handled in later sprints

  } catch (error) {
    console.error('[runner] Job processing error:', error)
  }
}
