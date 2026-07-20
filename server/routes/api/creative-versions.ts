import { randomUUID } from 'crypto'
import { z } from 'zod'

const VersionSchema = z.object({
  projectId: z.string().min(1), stage: z.enum(['character', 'product', 'environment', 'storyboard', 'audio', 'video']),
  source: z.enum(['ai', 'operator']).default('operator'), sourcePromptId: z.string().optional(),
  fields: z.object({ hook: z.string().max(2000).optional(), spokenCopy: z.string().max(5000).optional(), onScreenCopy: z.string().max(3000).optional(), cta: z.string().max(1000).optional(), shotList: z.string().max(6000).optional(), productionNotes: z.string().max(4000).optional(), prompt: z.string().max(12000).optional() }),
})

export default defineEventHandler(async (event) => {
  if (getMethod(event) === 'GET') {
    const { projectId, stage } = getQuery(event)
    if (!projectId || !stage) throw createError({ statusCode: 400, message: 'projectId and stage are required' })
    const result = await query('SELECT * FROM creative_versions WHERE project_id=? AND stage=? ORDER BY version_number DESC', [String(projectId), String(stage)])
    return result.rows.map((row: any) => ({ ...row, fields: JSON.parse(String(row.fields || '{}')) }))
  }
  if (getMethod(event) === 'POST') {
    const parsed = VersionSchema.safeParse(await readBody(event))
    if (!parsed.success) throw createError({ statusCode: 400, message: `Invalid input: ${parsed.error.issues.map(i => i.message).join(', ')}` })
    const p = parsed.data; await ensureProject(p.projectId)
    if (p.sourcePromptId) {
      const prompt = await query('SELECT id FROM prompt_records WHERE id=? AND project_id=?', [p.sourcePromptId, p.projectId])
      if (!prompt.rows.length) throw createError({ statusCode: 400, message: 'Prompt does not belong to project' })
    }
    const latest = await query('SELECT COALESCE(MAX(version_number),0) AS n FROM creative_versions WHERE project_id=? AND stage=?', [p.projectId, p.stage])
    const version = Number((latest.rows[0] as any)?.n || 0) + 1; const id = randomUUID()
    await query('INSERT INTO creative_versions (id,project_id,stage,version_number,source,source_prompt_id,fields,created_at) VALUES (?,?,?,?,?,?,?,datetime(\'now\'))', [id,p.projectId,p.stage,version,p.source,p.sourcePromptId||null,JSON.stringify(p.fields)])
    return { id, versionNumber: version }
  }
  throw createError({ statusCode: 405, message: 'Method not allowed' })
})
