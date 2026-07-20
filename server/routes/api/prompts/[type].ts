import { z } from 'zod'

const PromptRequestSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required').max(100),
  userInput: z.string().max(8000).optional(),
  references: z.record(z.string().max(100), z.string().max(4000)).refine(value => Object.keys(value).length <= 20, 'Maximum 20 references').optional(),
  referenceIds: z.array(z.string().min(1).max(100)).max(20).optional(),
  responseFormat: z.enum(['text', 'json']).optional(),
  creativeVersionId: z.string().max(100).optional(),
}).strict()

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

  const { projectId, userInput, references, referenceIds, responseFormat, creativeVersionId } = parsed.data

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
  await ensureProject(projectId)
  if (kind === 'prompt_storyboard') await requireActiveStages(projectId, ['scene', 'character', 'product', 'environment'])
  if (kind === 'prompt_audio_script') await requireActiveStages(projectId, ['scene', 'storyboard'])
  if (kind === 'prompt_video') await requireActiveStages(projectId, ['scene', 'storyboard', 'audio'])
  const stageMap: Record<string,string> = { prompt_character:'character', prompt_product:'product', prompt_environment:'environment', prompt_storyboard:'storyboard', prompt_audio_script:'audio', prompt_video:'video' }
  if (creativeVersionId) await ensureCreativeVersion(projectId, stageMap[kind] || kind, creativeVersionId)
  if (referenceIds?.length) {
    const placeholders = referenceIds.map(() => '?').join(',')
    const refs = await query(`SELECT id FROM assets WHERE project_id = ? AND id IN (${placeholders})`, [projectId, ...referenceIds])
    if (refs.rows.length !== referenceIds.length) throw createError({ statusCode: 400, message: 'One or more references do not belong to project' })
  }

  let storyboardTimeline: unknown
  let promptReferences = references
  if (kind === 'prompt_storyboard') {
    const activeScene = await query(
      `SELECT scenes.timeline FROM active_stage_versions
       JOIN scenes ON scenes.id = active_stage_versions.version_id
       WHERE active_stage_versions.project_id = ? AND active_stage_versions.stage = 'scene'
         AND active_stage_versions.version_type = 'scene' AND scenes.project_id = ?`,
      [projectId, projectId],
    )
    if (!activeScene.rows.length) throw createError({ statusCode: 409, message: 'Scene aktif tidak ditemukan' })
    storyboardTimeline = safeJson((activeScene.rows[0] as any).timeline, [])
    promptReferences = { ...(references || {}), ...(await loadApprovedStoryboardReferences(projectId)) }
  }

  // Create job
  const job = await createJob({
    projectId,
    kind: kind as any,
    payload: {
      userInput,
      references: promptReferences,
      referenceIds,
      responseFormat,
      creativeVersionId,
      storyboardTimeline,
    },
  })

  return {
    jobId: job.id,
    status: job.status,
  }
})

async function loadApprovedStoryboardReferences(projectId: string) {
  const result = await query(
    `SELECT av.stage, a.metadata FROM active_stage_versions av
     JOIN assets a ON a.id = av.version_id AND a.project_id = av.project_id
     WHERE av.project_id = ? AND av.version_type = 'asset'
       AND av.stage IN ('character', 'product', 'environment')`,
    [projectId],
  )
  const references: Record<string, string> = {}
  for (const row of result.rows as any[]) {
    const metadata = safeJson(row.metadata, {}) as Record<string, unknown>
    const promptRecordId = String(metadata.promptRecordId || '')
    let description = String(metadata.description || '')
    if (promptRecordId) {
      const prompt = await query('SELECT output_text FROM prompt_records WHERE id = ? AND project_id = ?', [promptRecordId, projectId])
      description = String((prompt.rows[0] as any)?.output_text || description)
    }
    if (description) references[`APPROVED_${String(row.stage).toUpperCase()}_SHEET`] = description
  }
  return references
}

function safeJson(value: unknown, fallback: unknown) {
  try { return typeof value === 'string' ? JSON.parse(value) : (value ?? fallback) } catch { return fallback }
}
