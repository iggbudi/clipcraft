export default defineEventHandler(async (event) => {
  const method = getMethod(event)

  // GET /api/jobs — List jobs
  if (method === 'GET') {
    const query = getQuery(event)
    const projectId = query.projectId as string | undefined
    return getJobs(projectId)
  }

  // POST /api/jobs/:id/retry — Retry failed job
  // DELETE /api/jobs/:id — Delete job
  const path = getRequestURL(event).pathname
  const match = path.match(/^\/api\/jobs\/([^/]+)(?:\/(retry))?$/)

  if (!match) {
    throw createError({ statusCode: 400, message: 'Invalid job endpoint' })
  }

  const jobId = match[1] || ''
  const action = match[2]

  if (method === 'POST' && action === 'retry') {
    await retryJob(jobId)
    return { success: true, message: 'Job queued for retry' }
  }

  if (method === 'DELETE') {
    await deleteJob(jobId)
    return { success: true, message: 'Job deleted' }
  }

  // For GET single job
  const job = await getJob(jobId)
  if (!job) {
    throw createError({ statusCode: 404, message: 'Job not found' })
  }
  return job
})
