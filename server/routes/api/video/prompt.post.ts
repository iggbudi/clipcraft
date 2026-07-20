import { z } from 'zod'

const Schema = z.object({
  projectId: z.string().min(1, 'Project ID is required').max(100),
  sceneId: z.string().max(100).optional(),
  userInput: z.string().max(8000).optional(),
  variationKey: z.string().min(1).max(100).optional().default('default'),
  creativeVersionId: z.string().max(100).optional(),
  regenerationReviewId: z.string().max(100).optional(),
  referenceAssetIds: z.array(z.string().min(1).max(100)).max(20).optional().default([]),
  fittedAudioAssetId: z.string().min(1).max(100).optional(),
  duration: z.number().min(5).max(60).optional(),
  aspectRatio: z.enum(['9:16', '16:9', '1:1']).optional(),
  resolution: z.enum(['480p', '720p']).optional().default('480p'),
  model: z.enum(['grok-imagine/text-to-video', 'bytedance/seedance-2']).optional(),
}).strict()

export default defineEventHandler(async (event) => {
  const parsed = Schema.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, message: `Invalid input: ${parsed.error.issues.map(issue => issue.message).join(', ')}` })
  const { projectId, sceneId, userInput, variationKey, creativeVersionId, regenerationReviewId, referenceAssetIds, fittedAudioAssetId, duration, aspectRatio, resolution, model } = parsed.data
  await requireActiveStages(projectId, ['character', 'product', 'environment', 'scene', 'storyboard', 'audio'])
  await resolveVideoReferences(projectId, variationKey, true, model)
  await assertVideoPreflight({ projectId, sceneId, referenceAssetIds, fittedAudioAssetId, variationKey, duration, aspectRatio, resolution, model })
  await ensureCreativeVersion(projectId, 'video', creativeVersionId)
  const context = await buildVideoGenerationContext(projectId, variationKey, {
    sceneId,
    fittedAudioAssetId,
    referenceAssetIds,
    creativeVersionId,
    regenerationReviewId,
    operatorInstruction: userInput,
    duration,
    aspectRatio,
    resolution,
    model,
  })
  const snapshot = await saveVideoGenerationContextSnapshot(context)
  const inputRecordIds = getVideoContextInputRefs(context, snapshot.id)
  const job = await createJob({
    projectId,
    kind: 'prompt_video',
    payload: {
      userInput: formatVideoContextForPrompt(context),
      sceneId,
      variationKey,
      creativeVersionId,
      regenerationReviewId,
      referenceIds: referenceAssetIds,
      fittedAudioAssetId,
      inputRecordIds,
      videoPromptContract: buildVideoPromptContract(context),
      videoSettings: context.videoSettings,
      contextSnapshotId: snapshot.id,
      contextSnapshotHash: snapshot.checksum,
    },
  })
  return { jobId: job.id, status: job.status, contextSnapshotId: snapshot.id, contextSnapshotHash: snapshot.checksum }
})
