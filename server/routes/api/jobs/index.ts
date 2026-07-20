import { getJobs, type JobKind } from '../../../utils/jobs'

export default defineEventHandler(async (event) => {
  const method = getMethod(event)

  // GET /api/jobs — List jobs
  if (method === 'GET') {
    const query = getQuery(event)
    const projectId = query.projectId as string | undefined
    const kind = (query.kind || query.status) as JobKind | undefined
    return getJobs(projectId, kind)
  }

  throw createError({ statusCode: 405, message: 'Method not allowed' })
})
