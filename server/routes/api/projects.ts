import { query } from '../../utils/db'
import { randomUUID } from 'crypto'
import { z } from 'zod'

const CreateProjectSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  brief: z.string().optional(),
  duration: z.number().optional(),
  audience: z.string().optional(),
  tone: z.string().optional(),
  offer: z.string().optional(),
})

export default defineEventHandler(async (event) => {
  const method = getMethod(event)

  // GET /api/projects — List projects
  if (method === 'GET') {
    const result = await query('SELECT * FROM projects ORDER BY created_at DESC')
    return result.rows
  }

  // POST /api/projects — Create project
  if (method === 'POST') {
    const body = await readBody(event)
    const parsed = CreateProjectSchema.safeParse(body)

    if (!parsed.success) {
      throw createError({
        statusCode: 400,
        message: `Invalid input: ${parsed.error.issues.map(i => i.message).join(', ')}`,
      })
    }

    const id = randomUUID()
    const { name, brief, duration, audience, tone, offer } = parsed.data

    await query(
      `INSERT INTO projects (id, name, brief, duration, audience, tone, offer, status, current_step, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active', 'setup', datetime('now'), datetime('now'))`,
      [id, name, brief || null, duration || null, audience || null, tone || null, offer || null]
    )

    return { id, name, status: 'active', current_step: 'setup' }
  }

  throw createError({ statusCode: 405, message: 'Method not allowed' })
})
