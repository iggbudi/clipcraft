import { z } from 'zod'

const QuerySchema = z.object({ projectId: z.string().min(1).max(100) })

export default defineEventHandler(async (event) => {
  const parsed = QuerySchema.safeParse(getQuery(event))
  if (!parsed.success) throw createError({ statusCode: 400, message: 'projectId is required' })
  await ensureProject(parsed.data.projectId)
  const result = await query('SELECT * FROM scenes WHERE project_id = ? ORDER BY created_at DESC', [parsed.data.projectId])
  return result.rows.map(normalizeSceneRecord)
})
