import { z } from 'zod'
import { createJob } from '../../../utils/jobs'

const GenerateSceneSchema = z.object({
  projectId: z.string().min(1, 'Project ID required').max(100),
  brief: z.string().max(5000).optional(),
  targetAudience: z.string().max(2000).optional(),
  offer: z.string().max(2000).optional(),
  duration: z.number().int().min(1).max(300).optional(),
}).strict()

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const parsed = GenerateSceneSchema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      message: `Invalid input: ${parsed.error.issues.map((issue) => issue.message).join(', ')}`,
    })
  }

  const { projectId, brief, targetAudience, offer, duration } = parsed.data
  await requireActiveStages(projectId, ['character', 'product', 'environment'])
  const project = await ensureProject(projectId)
  const storedProjectDuration = Number(project.duration)
  const effectiveDuration = Number.isInteger(storedProjectDuration) && storedProjectDuration >= 1 && storedProjectDuration <= 300
    ? storedProjectDuration
    : (duration ?? 20)
  const job = await createJob({
    projectId,
    kind: 'prompt_scene',
    payload: {
      userInput: `Generate a ${project.creative_format || 'UGC'} ad scene.\n\nBrief: ${brief || project.brief || 'N/A'}\nObjective: ${project.campaign_objective || 'N/A'}\nPlatforms: ${project.platforms || '[]'}\nTarget Audience: ${targetAudience || project.audience || 'N/A'}\nPain points: ${project.pain_points || 'N/A'}\nUSP: ${project.usp || 'N/A'}\nOffer/CTA: ${offer || project.cta || project.offer || 'N/A'}\nMandatory claims: ${project.mandatory_claims || 'N/A'}\nProhibited claims: ${project.prohibited_claims || 'N/A'}\nLanguage: ${project.language || 'Bahasa Indonesia'}\nBrand guidelines: ${project.brand_guidelines || 'N/A'}\nDuration: ${effectiveDuration} seconds`,
      campaignSnapshot: project,
      targetDuration: effectiveDuration,
      responseFormat: 'json',
    },
  })

  return {
    jobId: job.id,
    status: job.status,
  }
})
