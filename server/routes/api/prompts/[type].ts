import { z } from 'zod'

const PromptRequestSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required'),
  userInput: z.string().optional(),
  references: z.record(z.string()).optional(),
  referenceIds: z.array(z.string()).optional(),
  responseFormat: z.enum(['text', 'json']).optional(),
})

export default defineEventHandler(async (event) => {
  const body = await readBody(event)

  // Validate input
  const parsed = PromptRequestSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      message: `Invalid input: ${parsed.error.issues.map(i => i.message).join(', ')}`,
    })
  }

  const { projectId, userInput, references, referenceIds, responseFormat } = parsed.data

  // Determine job kind from route path
  const path = getRequestURL(event).pathname
  const kindMap: Record<string, string> = {
    '/api/prompts/character': 'prompt_character',
    '/api/prompts/product': 'prompt_product',
    '/api/prompts/environment': 'prompt_environment',
    '/api/prompts/scene': 'prompt_scene',
    '/api/prompts/storyboard': 'prompt_storyboard',
    '/api/prompts/audio-script': 'prompt_audio_script',
    '/api/prompts/video': 'prompt_video',
  }

  const kind = kindMap[path]
  if (!kind) {
    throw createError({
      statusCode: 400,
      message: `Unknown prompt endpoint: ${path}`,
    })
  }

  // Create job
  const job = await createJob({
    projectId,
    kind: kind as any,
    payload: {
      userInput,
      references,
      referenceIds,
      responseFormat,
    },
  })

  return {
    jobId: job.id,
    status: job.status,
  }
})
