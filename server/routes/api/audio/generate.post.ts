import { z } from 'zod'
import { createJob } from '../../../utils/jobs'

const GenerateAudioSchema = z.object({
  projectId: z.string().min(1, 'Project ID required'),
  promptRecordId: z.string().min(1, 'Prompt record ID required'),
  voice: z.string().optional().default('alloy'),
})

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const parsed = GenerateAudioSchema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      message: `Invalid input: ${parsed.error.issues.map((issue) => issue.message).join(', ')}`,
    })
  }

  const { projectId, promptRecordId, voice } = parsed.data
  const job = await createJob({
    projectId,
    kind: 'audio',
    payload: { promptRecordId, voice },
  })

  return { jobId: job.id, status: job.status }
})
