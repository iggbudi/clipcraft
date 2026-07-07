import { getJob, retryJob, deleteJob } from '../../../utils/jobs'

export default defineEventHandler(async (event) => {
  const method = getMethod(event)
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({ statusCode: 400, message: 'Job ID is required' })
  }

  // POST /api/jobs/:id/retry — Retry failed job
  if (method === 'POST') {
    const path = getRequestURL(event).pathname
    if (path.endsWith('/retry')) {
      await retryJob(id)
      return { success: true, message: 'Job queued for retry' }
    }
    throw createError({ statusCode: 400, message: 'Invalid action' })
  }

  // DELETE /api/jobs/:id — Delete job
  if (method === 'DELETE') {
    await deleteJob(id)
    return { success: true, message: 'Job deleted' }
  }

  // GET /api/jobs/:id — Get single job
  if (method === 'GET') {
    const job = await getJob(id)
    if (!job) {
      throw createError({ statusCode: 404, message: 'Job not found' })
    }
    return job
  }

  throw createError({ statusCode: 405, message: 'Method not allowed' })
})
