import { z } from 'zod'
import { createJob } from '../../../utils/jobs'

const GenerateSceneSchema = z.object({
  projectId: z.string().min(1, 'Project ID required'),
  brief: z.string().optional(),
  targetAudience: z.string().optional(),
  offer: z.string().optional(),
  duration: z.number().optional().default(20),
})

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const parsed = GenerateSceneSchema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      message: `Invalid input: ${parsed.error.issues.map((issue) => issue.message).join(', ')}`,
    })
  }

  const { projectId, brief, targetAudience, offer, duration } = parsed.data
  const job = await createJob({
    projectId,
    kind: 'prompt_scene',
    payload: {
      userInput: `Generate a UGC ad scene.\n\nBrief: ${brief || 'N/A'}\nTarget Audience: ${targetAudience || 'N/A'}\nOffer/CTA: ${offer || 'N/A'}\nDuration: ${duration} seconds`,
      responseFormat: 'json',
    },
  })

  return {
    jobId: job.id,
    status: job.status,
  }
})
