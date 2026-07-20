import { createHash, randomUUID } from 'crypto'
import { z } from 'zod'

const Schema = z.object({
  projectId: z.string().min(1).max(100),
  variationId: z.string().max(100).optional(),
  regenerate: z.boolean().optional().default(false),
}).strict()

function parsePlatforms(value: unknown) {
  try {
    const parsed = JSON.parse(String(value || '[]'))
    return Array.isArray(parsed) ? parsed.map(String).slice(0, 10) : []
  } catch {
    return []
  }
}

function parseJson(value: unknown, fallback: any) {
  if (value && typeof value === 'object') return value
  try { return value ? JSON.parse(String(value)) : fallback } catch { return fallback }
}

function subtitleText(value: unknown) {
  return String(value || '').replace(/\[[^\]\r\n]{1,80}\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8000)
}

export default defineEventHandler(async (event) => {
  const parsed = Schema.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, message: 'Permintaan draf publikasi tidak valid' })

  const { projectId, variationId, regenerate } = parsed.data
  const [projectResult, sceneResult, audioResult, templateResult] = await Promise.all([
    query('SELECT * FROM projects WHERE id=?', [projectId]),
    query('SELECT concept, dialogue, hooks, ending FROM scenes WHERE project_id=? AND selected=1 ORDER BY updated_at DESC LIMIT 1', [projectId]),
    query("SELECT output_text FROM prompt_records WHERE project_id=? AND template_key='audio_script_v1' ORDER BY created_at DESC LIMIT 1", [projectId]),
    query("SELECT content, version FROM prompt_templates WHERE key='publish_draft_v1' LIMIT 1"),
  ])
  const project: any = projectResult.rows[0]
  if (!project) throw createError({ statusCode: 404, message: 'Proyek tidak ditemukan' })
  const template: any = templateResult.rows[0]
  if (!template) throw createError({ statusCode: 500, message: 'Template draf publikasi belum tersedia' })

  let variation: any = null
  if (variationId) {
    const variationResult = await query('SELECT * FROM campaign_variations WHERE id=? AND project_id=?', [variationId, projectId])
    variation = variationResult.rows[0]
    if (!variation) throw createError({ statusCode: 400, message: 'Variasi tidak berasal dari proyek ini' })
  }

  const scene: any = sceneResult.rows[0] || null
  const platforms = parsePlatforms(project.platforms)
  const source = {
    project: {
      name: project.name,
      brief: project.brief,
      campaignObjective: project.campaign_objective,
      platforms,
      creativeFormat: project.creative_format,
      audience: project.audience,
      tone: project.tone,
      offer: project.offer,
      usp: project.usp,
      painPoints: project.pain_points,
      mandatoryClaims: project.mandatory_claims,
      prohibitedClaims: project.prohibited_claims,
      cta: project.cta,
      destination: project.destination,
      language: project.language,
      brandGuidelines: project.brand_guidelines,
    },
    variation: variation ? {
      id: variation.id,
      name: variation.name,
      hypothesisType: variation.hypothesis_type,
      hypothesis: variation.hypothesis,
      hook: variation.hook,
      cta: variation.cta,
    } : null,
    approvedScene: scene ? {
      concept: scene.concept,
      dialogue: scene.dialogue,
      hooks: parseJson(scene.hooks, []),
      ending: scene.ending,
    } : null,
  }
  const fingerprint = createHash('sha256').update(JSON.stringify({ source, templateVersion: template.version })).digest('hex')
  const metadata = {
    campaignName: String(project.name),
    objective: String(project.campaign_objective || 'awareness'),
    platforms,
    creativeFormat: String(project.creative_format || 'ugc'),
    audience: String(project.audience || ''),
    language: String(project.language || 'Bahasa Indonesia'),
    destination: String(project.destination || ''),
    variationId: variation?.id || null,
    variationName: variation?.name || null,
    hypothesisType: variation?.hypothesis_type || null,
  }
  const subtitle = subtitleText((audioResult.rows[0] as any)?.output_text || scene?.dialogue || '')

  if (!regenerate) {
    const cached = await query("SELECT * FROM prompt_records WHERE project_id=? AND template_key='publish_draft_v1' ORDER BY created_at DESC", [projectId])
    for (const row of cached.rows as any[]) {
      const refs = parseJson(row.input_refs, {})
      if (refs.fingerprint !== fingerprint || String(refs.variationId || '') !== String(variationId || '')) continue
      try {
        const draft = parsePublishDraft(String(row.output_text || ''))
        return { ...draft, caption: captionWithHashtags(draft.caption, draft.hashtags), subtitle, metadata, model: row.model, provider: row.provider, cached: true, recordId: row.id }
      } catch {}
    }
  }

  let result
  try {
    result = await callPromptLlm({
      messages: buildPromptMessages(String(template.content), JSON.stringify(source)),
      responseFormat: 'json',
      temperature: 0.4,
    })
  } catch (error: any) {
    throw createError({ statusCode: 502, message: error.message || 'LLM gagal menyusun draf publikasi' })
  }
  let draft
  try {
    draft = parsePublishDraft(result.text)
  } catch (error: any) {
    throw createError({ statusCode: 422, message: error.message })
  }

  const recordId = randomUUID()
  await query(
    `INSERT INTO prompt_records(id,project_id,template_key,template_version,input_refs,output_text,model,provider,created_at)
     VALUES(?,?,?,?,?,?,?,?,datetime('now'))`,
    [recordId, projectId, 'publish_draft_v1', Number(template.version || 1), JSON.stringify({ fingerprint, variationId: variationId || null }), JSON.stringify(draft), result.model, result.provider],
  )

  return { ...draft, caption: captionWithHashtags(draft.caption, draft.hashtags), subtitle, metadata, model: result.model, provider: result.provider, cached: false, recordId }
})
