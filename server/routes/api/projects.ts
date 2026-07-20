import { query } from '../../utils/db'
import { randomUUID } from 'crypto'
import { z } from 'zod'
import { getPipeline } from '../../utils/workflow'

const CreateProjectSchema = z.object({
  name: z.string().trim().min(1).max(120),
  brief: z.string().trim().max(4000).optional(), duration: z.number().int().min(5).max(60).optional(),
  audience: z.string().trim().max(500).optional(), tone: z.string().trim().max(100).optional(), offer: z.string().trim().max(500).optional(),
  campaignObjective: z.enum(['awareness', 'engagement', 'conversion', 'leads']).optional(),
  platforms: z.array(z.enum(['tiktok', 'instagram_reels', 'youtube_shorts', 'marketplace', 'other'])).max(5).optional(),
  creativeFormat: z.enum(['ugc', 'testimonial', 'demo', 'problem_solution', 'showcase']).optional(),
  usp: z.string().trim().max(1000).optional(), painPoints: z.string().trim().max(1000).optional(),
  mandatoryClaims: z.string().trim().max(1500).optional(), prohibitedClaims: z.string().trim().max(1500).optional(),
  cta: z.string().trim().max(500).optional(), language: z.string().trim().max(100).optional(),
  destination: z.string().trim().max(500).optional(), brandGuidelines: z.string().trim().max(2000).optional(),
})

export default defineEventHandler(async (event) => {
  const method = getMethod(event)

  // GET /api/projects — List projects
  if (method === 'GET') {
    const result = await query('SELECT * FROM projects ORDER BY created_at DESC')
    return Promise.all(result.rows.map(async (project: any) => (await getPipeline(String(project.id))).project))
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
    const p = parsed.data

    await query(
      `INSERT INTO projects (id, name, brief, duration, audience, tone, offer, campaign_objective, platforms, creative_format, usp, pain_points, mandatory_claims, prohibited_claims, cta, language, destination, brand_guidelines, status, current_step, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 'brief', datetime('now'), datetime('now'))`,
      [id, p.name, p.brief || null, p.duration || null, p.audience || null, p.tone || null, p.offer || null, p.campaignObjective || null, JSON.stringify(p.platforms || []), p.creativeFormat || null, p.usp || null, p.painPoints || null, p.mandatoryClaims || null, p.prohibitedClaims || null, p.cta || null, p.language || 'Bahasa Indonesia', p.destination || null, p.brandGuidelines || null]
    )

    return (await getPipeline(id)).project
  }

  throw createError({ statusCode: 405, message: 'Method not allowed' })
})
