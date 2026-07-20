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
  await requireActiveStages(projectId, ['scene', 'storyboard'])
  const prompt = await query("SELECT id FROM prompt_records WHERE id = ? AND project_id = ? AND template_key = 'audio_script_v1'", [promptRecordId, projectId])
  if (!prompt.rows.length) throw createError({ statusCode: 400, message: 'Audio prompt does not belong to project' })
  const job = await createJob({
    projectId,
    kind: 'audio',
    payload: { promptRecordId, voice },
  })

  return { jobId: job.id, status: job.status }
})
