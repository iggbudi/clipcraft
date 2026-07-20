import { z } from 'zod'

const Schema = z.object({
  projectId: z.string().min(1).max(100),
  sceneId: z.string().min(1).max(100).optional(),
  referenceAssetIds: z.array(z.string().min(1).max(100)).max(20).optional().default([]),
  fittedAudioAssetId: z.string().min(1).max(100).optional(),
  variationKey: z.string().min(1).max(100).optional().default('default'),
  duration: z.number().min(5).max(60).optional(),
  aspectRatio: z.enum(['9:16', '16:9', '1:1']).optional(),
  resolution: z.enum(['480p', '720p']).optional().default('480p'),
  model: z.enum(['grok-imagine/text-to-video', 'bytedance/seedance-2']).optional(),
}).strict()

export default defineEventHandler(async (event) => {
  const parsed = Schema.safeParse(await readBody(event))
  if (!parsed.success) {
    throw createError({ statusCode: 400, message: 'Input preflight tidak valid. Periksa project, durasi, format, dan referensi.' })
  }
  return inspectVideoPreflight(parsed.data)
})
