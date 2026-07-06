import { query } from '../../utils/db'

export default defineEventHandler(async (event) => {
  const q = getQuery(event)
  const projectId = q.projectId as string

  if (!projectId) {
    throw createError({ statusCode: 400, message: 'projectId is required' })
  }

  const result = await query(
    'SELECT * FROM prompt_records WHERE project_id = ? ORDER BY created_at DESC',
    [projectId]
  )

  return result.rows
})
