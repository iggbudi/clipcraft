import { randomUUID } from 'crypto'
import { z } from 'zod'

const Schema = z.object({
  projectId: z.string().min(1),
  name: z.string().trim().min(1).max(120).optional(),
  generateFromBrief: z.boolean().optional(),
  sourceVariationId: z.string().min(1).optional(),
  hypothesisType: z.enum(['hook', 'audience_angle', 'offer', 'visual_opening']).optional(),
  hypothesis: z.string().max(1000).optional(),
  hook: z.string().max(2000).optional(),
  cta: z.string().max(1000).optional(),
})

const sharedStages = ['brief', 'assets', 'character', 'product', 'environment']

export default defineEventHandler(async (event) => {
  if (getMethod(event) === 'GET') {
    const projectId = String(getQuery(event).projectId || '')
    if (!projectId) throw createError({ statusCode: 400, message: 'projectId required' })
    const result = await query('SELECT * FROM campaign_variations WHERE project_id=? ORDER BY created_at DESC', [projectId])
    return result.rows.map((row: any) => ({ ...row, shared_stages: JSON.parse(String(row.shared_stages || '[]')) }))
  }

  const parsed = Schema.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, message: 'Invalid variation' })
  const input = parsed.data
  const project: any = await ensureProject(input.projectId)

  if (input.generateFromBrief) {
    const pain = String(project.pain_points || project.audience || 'masalah utama audiens').trim()
    const usp = String(project.usp || project.offer || project.name).trim()
    const destination = String(project.destination || 'pelajari selengkapnya').trim()
    const objective = String(project.campaign_objective || 'awareness').trim()
    const ideas = [
      { name: 'Hook Masalah', type: 'hook', hypothesis: `Menyorot masalah utama meningkatkan perhatian untuk objective ${objective}.`, hook: `Masih menghadapi ${pain}?`, cta: `Temukan bagaimana ${usp} membantu.` },
      { name: 'Hook Manfaat', type: 'offer', hypothesis: 'Manfaat utama yang langsung terlihat mendorong minat pada penawaran.', hook: `Cara lebih mudah mendapatkan ${usp}.`, cta: `Coba sekarang — ${destination}.` },
      { name: 'Hook Audiens', type: 'audience_angle', hypothesis: 'Sapaan langsung membuat pesan terasa lebih relevan bagi audiens.', hook: `Untuk Anda yang ingin ${usp} tanpa ${pain}.`, cta: `Lihat solusi lengkapnya di ${destination}.` },
    ]
    const ids: string[] = []
    for (const idea of ideas) {
      const id = randomUUID()
      await query('INSERT INTO campaign_variations(id,project_id,name,hypothesis_type,hypothesis,hook,cta,shared_stages,created_at) VALUES(?,?,?,?,?,?,?,?,datetime(\'now\'))', [id, input.projectId, idea.name, idea.type, idea.hypothesis, idea.hook, idea.cta, JSON.stringify(sharedStages)])
      ids.push(id)
    }
    return { ids, count: ids.length, sharedStages }
  }

  if (!input.name) throw createError({ statusCode: 400, message: 'name required' })
  let source: any = null
  if (input.sourceVariationId) {
    const result = await query('SELECT * FROM campaign_variations WHERE id=? AND project_id=?', [input.sourceVariationId, input.projectId])
    source = result.rows[0]
    if (!source) throw createError({ statusCode: 404, message: 'Variasi sumber tidak ditemukan pada proyek ini' })
  }
  const hypothesisType = input.hypothesisType || source?.hypothesis_type
  if (!hypothesisType) throw createError({ statusCode: 400, message: 'hypothesisType required' })
  const shared = source ? JSON.parse(String(source.shared_stages || '[]')) : sharedStages
  const id = randomUUID()
  await query('INSERT INTO campaign_variations(id,project_id,name,hypothesis_type,hypothesis,hook,cta,shared_stages,created_at) VALUES(?,?,?,?,?,?,?,?,datetime(\'now\'))', [id, input.projectId, input.name, hypothesisType, input.hypothesis ?? source?.hypothesis ?? null, input.hook ?? source?.hook ?? null, input.cta ?? source?.cta ?? null, JSON.stringify(shared)])
  return { id, sharedStages: shared, sourceVariationId: input.sourceVariationId || null }
})
