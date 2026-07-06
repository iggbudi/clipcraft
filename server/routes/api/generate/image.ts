import { z } from 'zod'

const GenerateImageSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required'),
  imageType: z.enum(['character', 'product', 'environment', 'storyboard']),
  promptRecordId: z.string().min(1, 'Prompt record ID is required'),
  referenceAssetIds: z.array(z.string()).optional().default([]),
})

export default defineEventHandler(async (event) => {
  const method = getMethod(event)

  if (method !== 'POST') {
    throw createError({ statusCode: 405, message: 'Method not allowed' })
  }

  const body = await readBody(event)

  // Validate input
  const parsed = GenerateImageSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      message: `Invalid input: ${parsed.error.issues.map(i => i.message).join(', ')}`,
    })
  }

  const { projectId, imageType, promptRecordId, referenceAssetIds } = parsed.data

  // Create image job
  const job = await createJob({
    projectId,
    kind: 'image',
    payload: {
      imageType,
      promptRecordId,
      referenceAssetIds,
    },
  })

  return {
    jobId: job.id,
    status: job.status,
    imageType,
  }
})
