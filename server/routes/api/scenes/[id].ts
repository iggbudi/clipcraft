import { z } from 'zod'
import { query } from '../../../utils/db'

const UpdateSceneSchema = z.object({
  projectId: z.string().min(1).max(100),
  concept: z.string().max(5000).optional(),
  timeline: z.array(z.object({ time: z.string().max(100), action: z.string().max(5000) }).strict()).max(100).optional(),
  dialogue: z.string().max(10000).optional(),
  hooks: z.array(z.string().max(2000)).max(20).optional(),
  ending: z.string().max(5000).optional(),
  production_notes: z.string().max(10000).optional(),
}).strict()

export default defineEventHandler(async (event) => {
  const method = getMethod(event)
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({ statusCode: 400, message: 'Scene ID required' })
  }

  if (method === 'GET') {
    const projectId = String(getQuery(event).projectId || '')
    if (!projectId || projectId.length > 100) throw createError({ statusCode: 400, message: 'projectId is required' })
    const result = await query('SELECT * FROM scenes WHERE id = ? AND project_id = ?', [id, projectId])
    if (result.rows.length === 0) {
      throw createError({ statusCode: 404, message: 'Scene not found' })
    }

    return normalizeSceneRecord(result.rows[0])
  }

  if (method === 'PATCH') {
    const body = await readBody(event)
    const parsed = UpdateSceneSchema.safeParse(body)

    if (!parsed.success) {
      throw createError({
        statusCode: 400,
        message: `Invalid input: ${parsed.error.issues.map((issue) => issue.message).join(', ')}`,
      })
    }

    const { projectId, ...updates } = parsed.data
    const setClauses: string[] = []
    const args: any[] = []

    if (updates.concept !== undefined) {
      setClauses.push('concept = ?')
        args.push(sanitizeSceneText(updates.concept, 5000))
    }
    if (updates.timeline !== undefined) {
      setClauses.push('timeline = ?')
        args.push(JSON.stringify(updates.timeline.map(beat => ({ time: sanitizeSceneText(beat.time, 100), action: sanitizeSceneText(beat.action, 5000) }))))
    }
    if (updates.dialogue !== undefined) {
      setClauses.push('dialogue = ?')
        args.push(sanitizeSceneText(updates.dialogue))
    }
    if (updates.hooks !== undefined) {
      setClauses.push('hooks = ?')
        args.push(JSON.stringify(updates.hooks.map(value => sanitizeSceneText(value, 2000))))
    }
    if (updates.ending !== undefined) {
      setClauses.push('ending = ?')
        args.push(sanitizeSceneText(updates.ending, 5000))
    }
    if (updates.production_notes !== undefined) {
      setClauses.push('production_notes = ?')
        args.push(sanitizeSceneText(updates.production_notes))
    }

    if (setClauses.length === 0) {
      throw createError({ statusCode: 400, message: 'No valid fields to update' })
    }

    args.push(id, projectId)
    await query(
      `UPDATE scenes SET ${setClauses.join(', ')}, updated_at = datetime('now') WHERE id = ? AND project_id = ?`,
      args,
    )

    const result = await query('SELECT * FROM scenes WHERE id = ? AND project_id = ?', [id, projectId])
    if (result.rows.length === 0) {
      throw createError({ statusCode: 404, message: 'Scene not found' })
    }

    if (Boolean((result.rows[0] as any).selected)) {
      await invalidateDownstreamApprovals(projectId, 'scene', id)
    }

    return normalizeSceneRecord(result.rows[0])
  }

  throw createError({ statusCode: 405, message: 'Method not allowed' })
})
