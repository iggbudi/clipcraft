import { z } from 'zod'

const Schema = z.object({
  projectId: z.string().min(1, 'Project ID is required').max(100),
  sceneId: z.string().min(1).max(100).optional(),
  promptRecordId: z.string().min(1, 'Prompt record ID is required').max(100),
  referenceAssetIds: z.array(z.string().min(1).max(100)).max(20).optional().default([]),
  fittedAudioAssetId: z.string().min(1).max(100).optional(),
  duration: z.number().min(5).max(60).optional().default(20),
  aspectRatio: z.enum(['9:16', '16:9', '1:1']).optional().default('9:16'),
  resolution: z.enum(['480p', '720p']).optional().default('480p'),
  variationKey: z.string().min(1).max(100).optional().default('default'),
  model: z.enum(['grok-imagine/text-to-video', 'bytedance/seedance-2']).optional(),
})

export default defineEventHandler(async (event) => {
  const parsed = Schema.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, message: `Invalid input: ${parsed.error.issues.map(issue => issue.message).join(', ')}` })
  const { projectId, sceneId, promptRecordId, referenceAssetIds, fittedAudioAssetId, duration, aspectRatio, resolution, variationKey, model } = parsed.data
  await assertVideoPreflight({ projectId, sceneId, promptRecordId, referenceAssetIds, fittedAudioAssetId, variationKey, duration, aspectRatio, resolution, model })
  const promptRun = await query(
    `SELECT input_snapshot FROM generation_runs
     WHERE project_id = ? AND output_type = 'prompt' AND output_id = ?
     ORDER BY created_at DESC LIMIT 1`,
    [projectId, promptRecordId],
  )
  let promptSnapshot: any = {}
  try { promptSnapshot = JSON.parse(String((promptRun.rows[0] as any)?.input_snapshot || '{}')) } catch {}
  if (!promptSnapshot.contextSnapshotId || promptSnapshot.variationKey !== variationKey) {
    throw createError({ statusCode: 422, data: { code: 'VIDEO_CONTEXT_MISSING' }, message: 'Prompt video tidak memiliki immutable context untuk variation aktif.' })
  }
  if (String(promptSnapshot.videoSettings?.resolution || '480p') !== resolution) {
    throw createError({ statusCode: 422, data: { code: 'VIDEO_CONTEXT_RESOLUTION_MISMATCH' }, message: 'Resolusi submit berbeda dari immutable prompt context.' })
  }
  const contextModel = String(promptSnapshot.videoSettings?.model || '')
  const normalizedSubmitModel = model ? normalizeVideoReferenceModel(model, referenceAssetIds.length > 0) : contextModel
  if (!contextModel) throw createError({ statusCode: 422, message: 'Immutable prompt context tidak memiliki model video.' })
  if (normalizedSubmitModel !== contextModel) throw createError({ statusCode: 422, message: 'Model submit berbeda dari immutable prompt context.' })
  const contextRecord = await query(
    `SELECT id FROM video_generation_contexts
     WHERE id = ? AND project_id = ? AND variation_key = ? AND checksum = ?`,
    [promptSnapshot.contextSnapshotId, projectId, variationKey, promptSnapshot.contextSnapshotHash],
  )
  if (!contextRecord.rows.length) {
    throw createError({ statusCode: 422, data: { code: 'VIDEO_CONTEXT_INVALID' }, message: 'Immutable video context tidak tersedia atau gagal verifikasi.' })
  }
  const plannedInputSnapshot = await buildPlannedVideoLineage({
    projectId,
    variationKey,
    contextSnapshotId: String(promptSnapshot.contextSnapshotId),
    contextSnapshotHash: String(promptSnapshot.contextSnapshotHash),
    promptRecordId,
    referenceAssetIds,
    fittedAudioAssetId,
    duration,
    aspectRatio,
    resolution,
  })
  const job = await createJob({
    projectId,
    kind: 'video',
    payload: { sceneId, promptRecordId, referenceAssetIds, fittedAudioAssetId, duration, aspectRatio, resolution, model: contextModel, variationKey, contextSnapshotId: promptSnapshot.contextSnapshotId, contextSnapshotHash: promptSnapshot.contextSnapshotHash },
    plannedInputSnapshot,
  })
  return { jobId: job.id, status: job.status }
})
