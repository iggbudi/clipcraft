import { z } from 'zod'
import { randomUUID } from 'crypto'

const ReviewSchema = z.object({
  notes: z.string().optional(),
})

export default defineEventHandler(async (event) => {
  const method = getMethod(event)
  const path = getRequestURL(event).pathname

  // Match /api/reviews/:jobId/approve or /api/reviews/:jobId/reject
  const match = path.match(/^\/api\/reviews\/([^/]+)\/(approve|reject)$/)

  if (method !== 'POST' || !match) {
    throw createError({ statusCode: 400, message: 'Invalid review endpoint' })
  }

  const jobId = match[1]
  const decision = match[2] // 'approve' or 'reject'

  const body = await readBody(event).catch(() => ({}))
  const parsed = ReviewSchema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      message: `Invalid input: ${parsed.error.issues.map(i => i.message).join(', ')}`,
    })
  }

  const { notes } = parsed.data

  // Get job info
  const jobResult = await query('SELECT * FROM jobs WHERE id = ?', [jobId])
  if (jobResult.rows.length === 0) {
    throw createError({ statusCode: 404, message: 'Job not found' })
  }

  const job = jobResult.rows[0] as any

  // Create review record
  const reviewId = randomUUID()
  await query(
    `INSERT INTO reviews (id, job_id, asset_id, decision, notes, created_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))`,
    [reviewId, jobId, job.result_asset_id || null, decision, notes || null]
  )

  // Update job status based on decision
  if (decision === 'approve') {
    await query(
      `UPDATE jobs SET status = 'completed', updated_at = datetime('now') WHERE id = ?`,
      [jobId]
    )
  } else {
    await query(
      `UPDATE jobs SET status = 'needs_review', updated_at = datetime('now') WHERE id = ?`,
      [jobId]
    )
  }

  return {
    reviewId,
    jobId,
    decision,
    message: `Job ${decision}d successfully`,
  }
})
