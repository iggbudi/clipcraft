import { randomUUID } from 'crypto'
import { z } from 'zod'

const EditAudioScriptSchema = z.object({
  projectId: z.string().min(1).max(100),
  sourcePromptRecordId: z.string().min(1).max(100),
  outputText: z.string().trim().min(1, 'Naskah tidak boleh kosong').max(8000),
}).strict()

export default defineEventHandler(async (event) => {
  const parsed = EditAudioScriptSchema.safeParse(await readBody(event))
  if (!parsed.success) {
    throw createError({ statusCode: 400, message: `Invalid input: ${parsed.error.issues.map(issue => issue.message).join(', ')}` })
  }

  const { projectId, sourcePromptRecordId, outputText } = parsed.data
  await requireActiveStages(projectId, ['scene', 'storyboard'])
  const [sourceResult, projectResult] = await Promise.all([
    query("SELECT * FROM prompt_records WHERE id = ? AND project_id = ? AND template_key = 'audio_script_v1'", [sourcePromptRecordId, projectId]),
    query('SELECT duration FROM projects WHERE id = ?', [projectId]),
  ])
  if (!sourceResult.rows.length) throw createError({ statusCode: 404, message: 'Naskah sumber tidak ditemukan pada project.' })
  if (!projectResult.rows.length) throw createError({ statusCode: 404, message: 'Project not found' })

  const source = sourceResult.rows[0] as any
  const duration = Math.max(1, Math.min(120, Number((projectResult.rows[0] as any).duration || 15)))
  const sanitized = sanitizeTurboTtsScript(outputText)
  const maxWords = Math.floor(duration * 2.25)
  const wordCount = sanitized.split(/\s+/).filter(Boolean).length
  if (!sanitized) throw createError({ statusCode: 400, message: 'Naskah tidak boleh kosong setelah dibersihkan.' })
  if (wordCount > maxWords) {
    throw createError({ statusCode: 400, message: `Naskah maksimal ${maxWords} kata untuk durasi ${duration} detik (saat ini ${wordCount} kata).` })
  }

  const id = randomUUID()
  await query(
    `INSERT INTO prompt_records (id, project_id, template_key, template_version, input_refs, output_text, model, provider, created_at)
     VALUES (?, ?, 'audio_script_v1', ?, ?, ?, 'user-edited', 'operator', datetime('now'))`,
    [id, projectId, source.template_version || 1, JSON.stringify({ sourcePromptRecordId }), sanitized],
  )
  await setActiveStage(projectId, 'audio', 'prompt', id)
  return { id, project_id: projectId, template_key: 'audio_script_v1', output_text: sanitized, model: 'user-edited', provider: 'operator', created_at: new Date().toISOString() }
})
