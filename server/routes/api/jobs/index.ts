import { getJobs } from '../../../utils/jobs'

export default defineEventHandler(async (event) => {
  const method = getMethod(event)

  // GET /api/jobs — List jobs
  if (method === 'GET') {
    const query = getQuery(event)
    const projectId = query.projectId as string | undefined
    const status = query.status as string | undefined
    return getJobs(projectId, status)
  }

  throw createError({ statusCode: 405, message: 'Method not allowed' })
})
