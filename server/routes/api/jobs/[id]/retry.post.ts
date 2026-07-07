import { retryJob } from '../../../../utils/jobs'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({ statusCode: 400, message: 'Job ID is required' })
  }

  await retryJob(id)

  return { success: true, message: 'Job queued for retry' }
})
