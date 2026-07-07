import { z } from 'zod'
import { createJob } from '../../../utils/jobs'
import { query } from '../../../utils/db'

const GenerateAudioScriptSchema = z.object({
  projectId: z.string().min(1, 'Project ID required'),
  sceneId: z.string().optional(),
  userInput: z.string().optional(),
})

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const parsed = GenerateAudioScriptSchema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      message: `Invalid input: ${parsed.error.issues.map((issue) => issue.message).join(', ')}`,
    })
  }

  const { projectId, sceneId, userInput } = parsed.data
  let dialogue = userInput || ''

  if (sceneId && !userInput) {
    const sceneResult = await query('SELECT dialogue FROM scenes WHERE id = ?', [sceneId])
    if (sceneResult.rows.length > 0) {
      dialogue = String((sceneResult.rows[0] as any).dialogue || '')
    }
  }

  const job = await createJob({
    projectId,
    kind: 'prompt_audio_script',
    payload: {
      userInput: dialogue || 'Generate an audio script for this scene.',
    },
  })

  return { jobId: job.id, status: job.status }
})
