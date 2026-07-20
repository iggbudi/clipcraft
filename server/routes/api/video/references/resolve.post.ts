import { z } from 'zod'

const Schema = z.object({
  projectId: z.string().min(1).max(100),
  variationKey: z.string().min(1).max(100).optional().default('default'),
  model: z.enum(['grok-imagine/text-to-video', 'bytedance/seedance-2']).optional(),
}).strict()

export default defineEventHandler(async (event) => {
  const parsed = Schema.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, message: 'Invalid video reference request.' })
  return resolveVideoReferences(parsed.data.projectId, parsed.data.variationKey, true, parsed.data.model)
})
