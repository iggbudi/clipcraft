import { z } from 'zod'

const GenerateAudioScriptSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required'),
  sceneId: z.string().optional(),
  userInput: z.string().optional(),
})

const GenerateAudioSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required'),
  promptRecordId: z.string().min(1, 'Prompt record ID is required'),
  voice: z.string().optional().default('alloy'),
})

const FitDurationSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required'),
  rawAudioAssetId: z.string().min(1, 'Raw audio asset ID is required'),
  targetDuration: z.number().min(1, 'Target duration must be at least 1 second'),
})

export default defineEventHandler(async (event) => {
  const method = getMethod(event)
  const path = getRequestURL(event).pathname

  // POST /api/audio/script — Generate audio script
  if (method === 'POST' && path === '/api/audio/script') {
    const body = await readBody(event)
    const parsed = GenerateAudioScriptSchema.safeParse(body)

    if (!parsed.success) {
      throw createError({
        statusCode: 400,
        message: `Invalid input: ${parsed.error.issues.map(i => i.message).join(', ')}`,
      })
    }

    const { projectId, sceneId, userInput } = parsed.data

    // If sceneId provided, get scene dialogue
    let dialogue = userInput || ''
    if (sceneId && !userInput) {
      const sceneResult = await query('SELECT dialogue FROM scenes WHERE id = ?', [sceneId])
      if (sceneResult.rows.length > 0) {
        dialogue = String((sceneResult.rows[0] as any).dialogue || '')
      }
    }

    // Create prompt job
    const job = await createJob({
      projectId,
      kind: 'prompt_audio_script',
      payload: {
        userInput: dialogue || 'Generate an audio script for the scene.',
      },
    })

    return { jobId: job.id, status: job.status }
  }

  // POST /api/audio/generate — Generate raw audio
  if (method === 'POST' && path === '/api/audio/generate') {
    const body = await readBody(event)
    const parsed = GenerateAudioSchema.safeParse(body)

    if (!parsed.success) {
      throw createError({
        statusCode: 400,
        message: `Invalid input: ${parsed.error.issues.map(i => i.message).join(', ')}`,
      })
    }

    const { projectId, promptRecordId, voice } = parsed.data

    // Create audio job
    const job = await createJob({
      projectId,
      kind: 'audio',
      payload: { promptRecordId, voice },
    })

    return { jobId: job.id, status: job.status }
  }

  // POST /api/audio/fit-duration — Fit audio to target duration
  if (method === 'POST' && path === '/api/audio/fit-duration') {
    const body = await readBody(event)
    const parsed = FitDurationSchema.safeParse(body)

    if (!parsed.success) {
      throw createError({
        statusCode: 400,
        message: `Invalid input: ${parsed.error.issues.map(i => i.message).join(', ')}`,
      })
    }

    const { projectId, rawAudioAssetId, targetDuration } = parsed.data

    // Create audio_fit job
    const job = await createJob({
      projectId,
      kind: 'audio_fit',
      payload: { rawAudioAssetId, targetDuration },
    })

    return { jobId: job.id, status: job.status }
  }

  throw createError({ statusCode: 400, message: 'Invalid audio endpoint' })
})
