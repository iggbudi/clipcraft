import { randomUUID } from 'crypto'
import { z } from 'zod'
import { query } from '../../../../utils/db'

const ReviewSchema = z.object({
  notes: z.string().optional(),
})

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

  const jobResult = await query('SELECT * FROM jobs WHERE id = ?', [jobId])
  if (jobResult.rows.length === 0) {
    throw createError({ statusCode: 404, message: 'Job not found' })
  }

  const job = jobResult.rows[0] as any
  const decision = action
  const reviewId = randomUUID()

  await query(
    `INSERT INTO reviews (id, job_id, asset_id, decision, notes, created_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))`,
    [reviewId, jobId, job.result_asset_id || null, decision, parsed.data.notes || null],
  )

  if (decision === 'approve') {
    await query(
      "UPDATE jobs SET status = 'completed', updated_at = datetime('now') WHERE id = ?",
      [jobId],
    )
  } else {
    await query(
      "UPDATE jobs SET status = 'needs_review', updated_at = datetime('now') WHERE id = ?",
      [jobId],
    )
  }

  return {
    reviewId,
    jobId,
    decision,
    message: `Job ${decision}d successfully`,
  }
})
