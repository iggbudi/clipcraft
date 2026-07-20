import { z } from 'zod'
import { createJob } from '../../../utils/jobs'

const FitDurationSchema = z.object({
  projectId: z.string().min(1, 'Project ID required'),
  rawAudioAssetId: z.string().min(1, 'Raw audio asset ID required'),
  targetDuration: z.number().min(1, 'Target duration must be at least 1 second'),
})

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const parsed = FitDurationSchema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      message: `Invalid input: ${parsed.error.issues.map((issue) => issue.message).join(', ')}`,
    })
  }

  const { projectId, rawAudioAssetId, targetDuration } = parsed.data
  const asset = await query("SELECT id FROM assets WHERE id = ? AND project_id = ? AND type = 'audio_raw'", [rawAudioAssetId, projectId])
  if (!asset.rows.length) throw createError({ statusCode: 400, message: 'Raw audio does not belong to project' })
  const job = await createJob({
    projectId,
    kind: 'audio_fit',
    payload: { rawAudioAssetId, targetDuration },
  })

  return { jobId: job.id, status: job.status }
})
