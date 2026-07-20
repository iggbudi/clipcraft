import { z } from 'zod'

const GenerateImageSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required').max(100),
  imageType: z.enum(['character', 'product', 'environment', 'storyboard']),
  promptRecordId: z.string().min(1, 'Prompt record ID is required').max(100),
  referenceAssetIds: z.array(z.string().min(1).max(100)).max(20).optional().default([]),
  aspectRatio: z.enum(['9:16', '16:9', '1:1']).optional(),
}).strict()

export default defineEventHandler(async (event) => {
  const method = getMethod(event)

  if (method !== 'POST') {
    throw createError({ statusCode: 405, message: 'Method not allowed' })
  }

  const body = await readBody(event)

  // Validate input
  const parsed = GenerateImageSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      message: `Invalid input: ${parsed.error.issues.map(i => i.message).join(', ')}`,
    })
  }

  const { projectId, imageType, promptRecordId, referenceAssetIds, aspectRatio } = parsed.data
  if (imageType === 'storyboard' && !aspectRatio) throw createError({ statusCode: 400, message: 'Aspect ratio wajib disertakan untuk storyboard.' })
  await ensureProject(projectId)
  if (imageType === 'storyboard') await requireActiveStages(projectId, ['scene', 'character', 'product', 'environment'])
  const prompt = await query('SELECT id FROM prompt_records WHERE id = ? AND project_id = ?', [promptRecordId, projectId])
  if (!prompt.rows.length) throw createError({ statusCode: 400, message: 'Prompt record does not belong to project' })
  if (referenceAssetIds.length) {
    const placeholders = referenceAssetIds.map(() => '?').join(',')
    const refs = await query(`SELECT id,type FROM assets WHERE project_id = ? AND id IN (${placeholders})`, [projectId, ...referenceAssetIds])
    if (refs.rows.length !== referenceAssetIds.length) throw createError({ statusCode: 400, message: 'One or more references do not belong to project' })
    const allowed: Record<string,string[]> = { character:['actor'], product:['product'], environment:['place'], storyboard:['actor','product','place','generated'] }
    if (refs.rows.some((row:any) => !allowed[imageType]!.includes(String(row.type)))) throw createError({ statusCode: 400, message: `Reference role is invalid for ${imageType}` })
  }

  // Create image job
  const job = await createJob({
    projectId,
    kind: 'image',
    payload: {
      imageType,
      promptRecordId,
      referenceAssetIds,
      aspectRatio,
    },
  })

  return {
    jobId: job.id,
    status: job.status,
    imageType,
  }
})
