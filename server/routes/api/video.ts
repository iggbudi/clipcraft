import { z } from 'zod'

const GenerateVideoPromptSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required'),
  sceneId: z.string().optional(),
  userInput: z.string().optional(),
})

const SubmitVideoSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required'),
  promptRecordId: z.string().min(1, 'Prompt record ID is required'),
  referenceAssetIds: z.array(z.string()).optional().default([]),
  fittedAudioAssetId: z.string().optional(),
  duration: z.number().optional().default(20),
  aspectRatio: z.enum(['9:16', '16:9', '1:1']).optional().default('9:16'),
})

export default defineEventHandler(async (event) => {
  const method = getMethod(event)
  const path = getRequestURL(event).pathname

  // POST /api/video/prompt — Generate video prompt
  if (method === 'POST' && path === '/api/video/prompt') {
    const body = await readBody(event)
    const parsed = GenerateVideoPromptSchema.safeParse(body)

    if (!parsed.success) {
      throw createError({
        statusCode: 400,
        message: `Invalid input: ${parsed.error.issues.map(i => i.message).join(', ')}`,
      })
    }

    const { projectId, sceneId, userInput } = parsed.data

    // Create prompt job
    const job = await createJob({
      projectId,
      kind: 'prompt_video',
      payload: {
        userInput: userInput || 'Generate a Seedance 2 video prompt for the scene.',
        sceneId,
      },
    })

    return { jobId: job.id, status: job.status }
  }

  // POST /api/video/submit — Submit video generation job
  if (method === 'POST' && path === '/api/video/submit') {
    const body = await readBody(event)
    const parsed = SubmitVideoSchema.safeParse(body)

    if (!parsed.success) {
      throw createError({
        statusCode: 400,
        message: `Invalid input: ${parsed.error.issues.map(i => i.message).join(', ')}`,
      })
    }

    const { projectId, promptRecordId, referenceAssetIds, fittedAudioAssetId, duration, aspectRatio } = parsed.data

    // Create video job
    const job = await createJob({
      projectId,
      kind: 'video',
      payload: {
        promptRecordId,
        referenceAssetIds,
        fittedAudioAssetId,
        duration,
        aspectRatio,
      },
    })

    return { jobId: job.id, status: job.status }
  }

  throw createError({ statusCode: 400, message: 'Invalid video endpoint' })
})
