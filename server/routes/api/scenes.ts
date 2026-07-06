import { z } from 'zod'
import { randomUUID } from 'crypto'

const GenerateSceneSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required'),
  brief: z.string().optional(),
  targetAudience: z.string().optional(),
  offer: z.string().optional(),
  duration: z.number().optional().default(20),
})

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
  const path = getRequestURL(event).pathname

  // GET /api/scenes?projectId=X — List scenes
  if (method === 'GET' && path === '/api/scenes') {
    const q = getQuery(event)
    const projectId = q.projectId as string

    if (!projectId) {
      throw createError({ statusCode: 400, message: 'projectId is required' })
    }

    const result = await query(
      'SELECT * FROM scenes WHERE project_id = ? ORDER BY created_at DESC',
      [projectId]
    )

    // Parse JSON fields
    return result.rows.map((row: any) => ({
      ...row,
      timeline: safeJsonParse(row.timeline, []),
      hooks: safeJsonParse(row.hooks, []),
      selected: Boolean(row.selected),
    }))
  }

  // POST /api/scenes/generate — Generate scene
  if (method === 'POST' && path === '/api/scenes/generate') {
    const body = await readBody(event)
    const parsed = GenerateSceneSchema.safeParse(body)

    if (!parsed.success) {
      throw createError({
        statusCode: 400,
        message: `Invalid input: ${parsed.error.issues.map(i => i.message).join(', ')}`,
      })
    }

    const { projectId, brief, targetAudience, offer, duration } = parsed.data

    // Create a prompt job for scene generation
    const job = await createJob({
      projectId,
      kind: 'prompt_scene',
      payload: {
        userInput: `Generate a UGC ad scene.\n\nBrief: ${brief || 'N/A'}\nTarget Audience: ${targetAudience || 'N/A'}\nOffer/CTA: ${offer || 'N/A'}\nDuration: ${duration} seconds`,
        responseFormat: 'json',
      },
    })

    return {
      jobId: job.id,
      status: job.status,
    }
  }

  // Single scene operations: /api/scenes/:id
  const sceneMatch = path.match(/^\/api\/scenes\/([^/]+)$/)
  if (sceneMatch) {
    const sceneId = sceneMatch[1]

    // GET /api/scenes/:id — Get single scene
    if (method === 'GET') {
      const result = await query('SELECT * FROM scenes WHERE id = ?', [sceneId])
      if (result.rows.length === 0) {
        throw createError({ statusCode: 404, message: 'Scene not found' })
      }
      const row = result.rows[0] as any
      return {
        ...row,
        timeline: safeJsonParse(row.timeline, []),
        hooks: safeJsonParse(row.hooks, []),
        selected: Boolean(row.selected),
      }
    }

    // PATCH /api/scenes/:id — Update scene
    if (method === 'PATCH') {
      const body = await readBody(event)
      const parsed = UpdateSceneSchema.safeParse(body)

      if (!parsed.success) {
        throw createError({
          statusCode: 400,
          message: `Invalid input: ${parsed.error.issues.map(i => i.message).join(', ')}`,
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

      if (setClauses.length > 0) {
        setClauses.push("updated_at = datetime('now')")
        args.push(sceneId)
        await query(
          `UPDATE scenes SET ${setClauses.join(', ')} WHERE id = ?`,
          args
        )
      }

      const result = await query('SELECT * FROM scenes WHERE id = ?', [sceneId])
      if (result.rows.length === 0) {
        throw createError({ statusCode: 404, message: 'Scene not found' })
      }
      const row = result.rows[0] as any
      return {
        ...row,
        timeline: safeJsonParse(row.timeline, []),
        hooks: safeJsonParse(row.hooks, []),
        selected: Boolean(row.selected),
      }
    }

    throw createError({ statusCode: 405, message: 'Method not allowed' })
  }

  // POST /api/scenes/:id/select — Select scene
  const selectMatch = path.match(/^\/api\/scenes\/([^/]+)\/select$/)
  if (selectMatch && method === 'POST') {
    const sceneId = selectMatch[1]

    // Get scene to find project_id
    const sceneResult = await query('SELECT project_id FROM scenes WHERE id = ?', [sceneId])
    if (sceneResult.rows.length === 0) {
      throw createError({ statusCode: 404, message: 'Scene not found' })
    }

    const projectId = String((sceneResult.rows[0] as any).project_id || '')

    // Deselect all scenes in project
    await query(
      'UPDATE scenes SET selected = 0, updated_at = datetime(\'now\') WHERE project_id = ?',
      [projectId]
    )

    // Select this scene
    await query(
      'UPDATE scenes SET selected = 1, updated_at = datetime(\'now\') WHERE id = ?',
      [sceneId]
    )

    return { success: true, sceneId, projectId }
  }

  throw createError({ statusCode: 400, message: 'Invalid scene endpoint' })
})

function safeJsonParse(str: string | null, fallback: any): any {
  if (!str) return fallback
  try {
    return JSON.parse(str)
  } catch {
    return fallback
  }
}
