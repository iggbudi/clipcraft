import { query } from '../../../utils/db'
import { z } from 'zod'
import { getPipeline } from '../../../utils/workflow'

const UpdateProjectSchema = z.object({
  name: z.string().trim().min(1).max(120), brief: z.string().trim().max(4000), duration: z.number().int().min(5).max(60),
  audience: z.string().trim().max(500), tone: z.string().trim().max(100), offer: z.string().trim().max(500),
  campaignObjective: z.enum(['awareness', 'engagement', 'conversion', 'leads']),
  platforms: z.array(z.enum(['tiktok', 'instagram_reels', 'youtube_shorts', 'marketplace', 'other'])).min(1).max(5),
  creativeFormat: z.enum(['ugc', 'testimonial', 'demo', 'problem_solution', 'showcase']),
  usp: z.string().trim().max(1000), painPoints: z.string().trim().max(1000), mandatoryClaims: z.string().trim().max(1500),
  prohibitedClaims: z.string().trim().max(1500), cta: z.string().trim().max(500), language: z.string().trim().max(100),
  destination: z.string().trim().max(500), brandGuidelines: z.string().trim().max(2000),
})

export default defineEventHandler(async (event) => {
  const method = getMethod(event)
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({ statusCode: 400, message: 'Project ID is required' })
  }

  // GET /api/projects/:id — Get single project
  if (method === 'GET') {
    return (await getPipeline(id)).project
  }

  if (method === 'PUT') {
    const parsed = UpdateProjectSchema.safeParse(await readBody(event))
    if (!parsed.success) throw createError({ statusCode: 400, message: `Invalid input: ${parsed.error.issues.map(issue => issue.message).join(', ')}` })
    const p = parsed.data
    await ensureProject(id)
    await query(`UPDATE projects SET name=?, brief=?, duration=?, audience=?, tone=?, offer=?, campaign_objective=?, platforms=?, creative_format=?, usp=?, pain_points=?, mandatory_claims=?, prohibited_claims=?, cta=?, language=?, destination=?, brand_guidelines=?, updated_at=datetime('now') WHERE id=?`,
      [p.name, p.brief, p.duration, p.audience, p.tone, p.offer, p.campaignObjective, JSON.stringify(p.platforms), p.creativeFormat, p.usp, p.painPoints, p.mandatoryClaims, p.prohibitedClaims, p.cta, p.language, p.destination, p.brandGuidelines, id])
    return { success: true, id }
  }

  // DELETE /api/projects/:id — Delete project and related data
  if (method === 'DELETE') {
    // Check if project exists
    const check = await query('SELECT id FROM projects WHERE id = ?', [id])
    if (check.rows.length === 0) {
      throw createError({ statusCode: 404, message: 'Project not found' })
    }

    // Delete related data in order (respect foreign keys)
    await query('DELETE FROM active_stage_versions WHERE project_id = ?', [id])
    await query('DELETE FROM generation_runs WHERE project_id = ?', [id])
    await query('DELETE FROM job_events WHERE job_id IN (SELECT id FROM jobs WHERE project_id = ?)', [id])
    await query('DELETE FROM jobs WHERE project_id = ?', [id])
    await query('DELETE FROM reviews WHERE asset_id IN (SELECT id FROM assets WHERE project_id = ?)', [id])
    await query('DELETE FROM assets WHERE project_id = ?', [id])
    await query('DELETE FROM prompt_records WHERE project_id = ?', [id])
    await query('DELETE FROM scenes WHERE project_id = ?', [id])

    // Delete project
    await query('DELETE FROM projects WHERE id = ?', [id])

    return { success: true, id }
  }

  throw createError({ statusCode: 405, message: 'Method not allowed' })
})
