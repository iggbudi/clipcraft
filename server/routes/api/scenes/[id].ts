import { z } from 'zod'
import { query } from '../../../utils/db'

const UpdateSceneSchema = z.object({
  concept: z.string().optional(),
  timeline: z.array(z.any()).optional(),
  dialogue: z.string().optional(),
  hooks: z.array(z.string()).optional(),
  ending: z.string().optional(),
  production_notes: z.string().optional(),
})

export default defineEventHandler(async (event) => {
  const method = getMethod(event)
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({ statusCode: 400, message: 'Scene ID required' })
  }

  if (method === 'GET') {
    const result = await query('SELECT * FROM scenes WHERE id = ?', [id])
    if (result.rows.length === 0) {
      throw createError({ statusCode: 404, message: 'Scene not found' })
    }

    return normalizeScene(result.rows[0])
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

    const updates = parsed.data
    const setClauses: string[] = []
    const args: any[] = []

    if (updates.concept !== undefined) {
      setClauses.push('concept = ?')
      args.push(updates.concept)
    }
    if (updates.timeline !== undefined) {
      setClauses.push('timeline = ?')
      args.push(JSON.stringify(updates.timeline))
    }
    if (updates.dialogue !== undefined) {
      setClauses.push('dialogue = ?')
      args.push(updates.dialogue)
    }
    if (updates.hooks !== undefined) {
      setClauses.push('hooks = ?')
      args.push(JSON.stringify(updates.hooks))
    }
    if (updates.ending !== undefined) {
      setClauses.push('ending = ?')
      args.push(updates.ending)
    }
    if (updates.production_notes !== undefined) {
      setClauses.push('production_notes = ?')
      args.push(updates.production_notes)
    }

    if (setClauses.length === 0) {
      throw createError({ statusCode: 400, message: 'No valid fields to update' })
    }

    args.push(id)
    await query(
      `UPDATE scenes SET ${setClauses.join(', ')}, updated_at = datetime('now') WHERE id = ?`,
      args,
    )

    const result = await query('SELECT * FROM scenes WHERE id = ?', [id])
    if (result.rows.length === 0) {
      throw createError({ statusCode: 404, message: 'Scene not found' })
    }

    return normalizeScene(result.rows[0])
  }

  throw createError({ statusCode: 405, message: 'Method not allowed' })
})

function normalizeScene(row: any) {
  return {
    ...row,
    timeline: safeJsonParse(row.timeline, []),
    hooks: safeJsonParse(row.hooks, []),
    selected: Boolean(row.selected),
  }
}

function safeJsonParse(value: string | null, fallback: any) {
  if (!value) return fallback

  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}
