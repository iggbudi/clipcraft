import { randomUUID } from 'crypto'
import { z } from 'zod'
import { query } from '../../../../utils/db'
import { inspectProjectVideoConsistency, type ActiveVersionOverride } from '../../../../utils/video-consistency'

const ReviewSchema = z.object({
  projectId: z.string().min(1).max(100),
  notes: z.string().max(2000).optional(),
  regenerationInstruction: z.string().max(3000).optional(),
  checklist: z.record(z.string(), z.boolean()).optional(),
  consistencyAcknowledged: z.boolean().optional().default(false),
}).strict()

export default defineEventHandler(async (event) => {
  const jobId = getRouterParam(event, 'jobId')
  const action = getRouterParam(event, 'action')

  if (!jobId) {
    throw createError({ statusCode: 400, message: 'Job ID is required' })
  }

  if (action !== 'approve' && action !== 'reject') {
    throw createError({ statusCode: 400, message: 'Invalid review action' })
  }

  const body = await readBody(event).catch(() => ({}))
  const parsed = ReviewSchema.safeParse(body || {})

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      message: `Invalid input: ${parsed.error.issues.map((issue) => issue.message).join(', ')}`,
    })
  }

  const jobResult = await query('SELECT * FROM jobs WHERE id = ? AND project_id = ?', [jobId, parsed.data.projectId])
  if (jobResult.rows.length === 0) {
    throw createError({ statusCode: 404, message: 'Job not found' })
  }

  const job = jobResult.rows[0] as any
  const decision = action
  const reviewId = randomUUID()

  if (decision === 'approve') {
    const payload = safeJson(job.payload)
    const stage = job.kind === 'image' ? String(payload.imageType || '') : job.kind === 'audio_fit' ? 'audio' : job.kind === 'video' ? 'video' : ''
    const versionId = String(job.result_asset_id || '')
    const override: ActiveVersionOverride | undefined = stage && versionId ? { stage, versionType: 'asset', versionId } : undefined
    const consistency = await inspectProjectVideoConsistency(String(job.project_id), override)
    if (consistency.warnings.length && !parsed.data.consistencyAcknowledged) {
      throw createError({
        statusCode: 409,
        message: 'Periksa dan akui warning consistency sebelum approval.',
        data: { code: 'CONSISTENCY_ACKNOWLEDGEMENT_REQUIRED', issues: consistency.warnings },
      })
    }
  }

  await query(
    `INSERT INTO reviews (id, job_id, asset_id, decision, notes, created_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))`,
    [reviewId, jobId, job.result_asset_id || null, decision, parsed.data.notes || null],
  )
  await query('INSERT INTO review_details (review_id, checklist, regeneration_instruction) VALUES (?, ?, ?)', [reviewId, JSON.stringify(parsed.data.checklist || {}), parsed.data.regenerationInstruction || null])

  if (decision === 'approve') {
    await query(
      "UPDATE jobs SET status = 'completed', updated_at = datetime('now') WHERE id = ?",
      [jobId],
    )
    const payload = (() => { try { return JSON.parse(String(job.payload || '{}')) } catch { return {} } })()
    const stage = job.kind === 'image' ? String(payload.imageType || 'image') : job.kind === 'audio_fit' ? 'audio' : job.kind === 'video' ? 'video' : String(job.kind)
    const versionId = String(job.result_asset_id || jobId)
    const run = await query('SELECT id FROM generation_runs WHERE job_id = ? ORDER BY created_at DESC LIMIT 1', [jobId])
    await setActiveStage(String(job.project_id), stage, job.result_asset_id ? 'asset' : 'job', versionId, run.rows[0]?.id ? String((run.rows[0] as any).id) : undefined)
    await query("UPDATE generation_runs SET status='approved', output_type=?, output_id=?, updated_at=datetime('now') WHERE job_id=?", [job.result_asset_id ? 'asset' : 'job', versionId, jobId])
  } else {
    await query(
      "UPDATE jobs SET status = 'needs_review', updated_at = datetime('now') WHERE id = ?",
      [jobId],
    )
    await query("UPDATE generation_runs SET status='rejected', updated_at=datetime('now') WHERE job_id=?", [jobId])
  }

  return {
    reviewId,
    jobId,
    decision,
    message: `Job ${decision}d successfully`,
  }
})

function safeJson(value: unknown) {
  try { return JSON.parse(String(value || '{}')) } catch { return {} }
}
