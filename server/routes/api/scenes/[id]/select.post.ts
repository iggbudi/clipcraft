import { query } from '../../../../utils/db'

export default defineEventHandler(async (event) => {
  const sceneId = getRouterParam(event, 'id')

  if (!sceneId) {
    throw createError({ statusCode: 400, message: 'Scene ID required' })
  }

  const sceneResult = await query('SELECT project_id FROM scenes WHERE id = ?', [sceneId])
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

  return { success: true, sceneId, projectId }
})
