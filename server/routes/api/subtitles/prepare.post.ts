import { z } from 'zod'

const Schema = z.object({
  text: z.string().max(8000),
  duration: z.number().min(1).max(600),
  preset: z.enum(['9:16', '1:1', '16:9']).default('9:16'),
}).strict()

export default defineEventHandler(async event => {
  const parsed = Schema.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, message: parsed.error.issues.map(issue => issue.message).join(', ') })
  try {
    return prepareEstimatedSubtitleCues(parsed.data.text, parsed.data.duration)
  } catch (error: any) {
    throw createError({ statusCode: 422, message: error.message || 'Subtitle tidak dapat disusun.' })
  }
})
