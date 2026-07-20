import { z } from 'zod'
import { createJob } from '../../../utils/jobs'
import { query } from '../../../utils/db'

const GenerateAudioScriptSchema = z.object({
  projectId: z.string().min(1, 'Project ID required').max(100),
  sceneId: z.string().max(100).optional(),
  userInput: z.string().max(8000).optional(),
  creativeVersionId: z.string().max(100).optional(),
}).strict()

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const parsed = GenerateAudioScriptSchema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      message: `Invalid input: ${parsed.error.issues.map((issue) => issue.message).join(', ')}`,
    })
  }

  const { projectId, sceneId, userInput, creativeVersionId } = parsed.data
  await requireActiveStages(projectId, ['scene', 'storyboard'])
  await ensureCreativeVersion(projectId, 'audio', creativeVersionId)
  let dialogue = userInput || ''
  const projectResult = await query('SELECT duration, language FROM projects WHERE id = ?', [projectId])
  if (!projectResult.rows.length) throw createError({ statusCode: 404, message: 'Project not found' })
  const project = projectResult.rows[0] as any
  const targetDuration = Math.max(1, Math.min(120, Number(project.duration || 15)))

  if (sceneId && !userInput) {
    const sceneResult = await query('SELECT dialogue FROM scenes WHERE id = ? AND project_id = ?', [sceneId, projectId])
    if (sceneResult.rows.length > 0) {
      dialogue = String((sceneResult.rows[0] as any).dialogue || '')
    }
  }

  const job = await createJob({
    projectId,
    kind: 'prompt_audio_script',
    payload: {
      userInput: `${dialogue || 'Buat naskah audio untuk scene ini.'}\n\nTarget durasi: ${targetDuration} detik. Bahasa: ${String(project.language || 'Bahasa Indonesia')}. Maksimal ${Math.floor(targetDuration * 2.25)} kata.`,
      creativeVersionId,
      targetDuration,
    },
  })

  return { jobId: job.id, status: job.status }
})
