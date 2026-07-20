import { query } from '../../../../utils/db'
import { z } from 'zod'

export default defineEventHandler(async (event) => {
  const sceneId = getRouterParam(event, 'id')

  if (!sceneId) {
    throw createError({ statusCode: 400, message: 'Scene ID required' })
  }
  const parsed = z.object({ projectId: z.string().min(1).max(100) }).strict().safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, message: 'projectId is required' })

  const sceneResult = await query('SELECT project_id FROM scenes WHERE id = ? AND project_id = ?', [sceneId, parsed.data.projectId])
  if (sceneResult.rows.length === 0) {
    throw createError({ statusCode: 404, message: 'Scene not found' })
  }

  const projectId = String((sceneResult.rows[0] as any).project_id || '')
  await query(
    "UPDATE scenes SET selected = 0, updated_at = datetime('now') WHERE project_id = ?",
    [projectId],
  )
  await query(
    "UPDATE scenes SET selected = 1, updated_at = datetime('now') WHERE id = ?",
    [sceneId],
  )
  await setActiveStage(projectId, 'scene', 'scene', sceneId)

  return { success: true, sceneId, projectId }
})
