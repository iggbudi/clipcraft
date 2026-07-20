import { query } from '../../../../utils/db'
import { inspectProjectVideoConsistency, type ActiveVersionOverride } from '../../../../utils/video-consistency'

export default defineEventHandler(async (event) => {
  const jobId = getRouterParam(event, 'jobId')
  const projectId = String(getQuery(event).projectId || '')
  if (!jobId || !projectId) throw createError({ statusCode: 400, message: 'Job ID dan project ID wajib diisi.' })

  const result = await query('SELECT kind, payload, result_asset_id FROM jobs WHERE id = ? AND project_id = ?', [jobId, projectId])
  if (!result.rows.length) throw createError({ statusCode: 404, message: 'Job tidak ditemukan pada project.' })
  const job = result.rows[0] as any
  const payload = safeJson(job.payload)
  const stage = job.kind === 'image'
    ? String(payload.imageType || '')
    : job.kind === 'audio_fit'
      ? 'audio'
      : job.kind === 'video'
        ? 'video'
        : ''
  const versionId = String(job.result_asset_id || '')
  const override: ActiveVersionOverride | undefined = stage && versionId
    ? { stage, versionType: 'asset', versionId }
    : undefined
  return inspectProjectVideoConsistency(projectId, override)
})

function safeJson(value: unknown) {
  try { return JSON.parse(String(value || '{}')) } catch { return {} }
}
