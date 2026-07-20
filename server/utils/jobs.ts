import { query } from './db'
import { randomUUID } from 'crypto'

export type JobKind =
  | 'prompt_character'
  | 'prompt_product'
  | 'prompt_environment'
  | 'prompt_scene'
  | 'prompt_storyboard'
  | 'prompt_audio_script'
  | 'prompt_video'
  | 'image'
  | 'audio'
  | 'audio_fit'
  | 'video'
  | 'publish_render'

export type JobStatus = 'queued' | 'running' | 'completed' | 'failed' | 'needs_review'

export interface CreateJobParams {
  projectId: string
  kind: JobKind
  payload?: Record<string, any>
  plannedInputSnapshot?: Record<string, any>
}

export async function createJob(params: CreateJobParams) {
  const id = randomUUID()
  await ensureProject(params.projectId)

  await query(
    `INSERT INTO jobs (id, project_id, kind, status, payload, created_at, updated_at)
     VALUES (?, ?, ?, 'queued', ?, datetime('now'), datetime('now'))`,
    [id, params.projectId, params.kind, JSON.stringify(params.payload || {})]
  )

  await createGenerationRun(params.projectId, id, params.kind, params.payload || {}, params.plannedInputSnapshot)

  return { id, status: 'queued' as JobStatus }
}

export async function getJob(id: string) {
  const result = await query('SELECT * FROM jobs WHERE id = ?', [id])
  return result.rows[0] || null
}

export async function getJobs(projectId?: string, status?: JobKind) {
  let sql = 'SELECT * FROM jobs'
  const conditions: string[] = []
  const args: any[] = []

  if (projectId) {
    conditions.push('project_id = ?')
    args.push(projectId)
  }

  if (status) {
    conditions.push('kind = ?')
    args.push(status)
  }

  if (conditions.length > 0) {
    sql += ' WHERE ' + conditions.join(' AND ')
  }

  sql += ' ORDER BY created_at DESC'

  const result = await query(sql, args)
  return result.rows
}

export async function updateJobStatus(id: string, status: JobStatus, metadata?: Record<string, any>) {
  const assetId = metadata?.assetId ? String(metadata.assetId) : null

  if (assetId) {
    await query(
      `UPDATE jobs SET status = ?, metadata = ?, result_asset_id = ?, updated_at = datetime('now') WHERE id = ?`,
      [status, JSON.stringify(metadata), assetId, id],
    )
    return
  }

  await query(
    `UPDATE jobs SET status = ?, metadata = ?, updated_at = datetime('now') WHERE id = ?`,
    [status, metadata ? JSON.stringify(metadata) : null, id],
  )
}

export async function updateJobResult(id: string, assetId: string) {
  await query(
    `UPDATE jobs SET result_asset_id = ?, status = 'completed', updated_at = datetime('now') WHERE id = ?`,
    [assetId, id]
  )
}

export async function updateJobError(id: string, error: string) {
  await query(
    `UPDATE jobs SET status = 'failed', last_error = ?, updated_at = datetime('now') WHERE id = ?`,
    [error, id]
  )
}

export async function incrementJobAttempts(id: string) {
  await query(
    `UPDATE jobs SET attempts = attempts + 1, updated_at = datetime('now') WHERE id = ?`,
    [id]
  )
}

export async function addJobEvent(jobId: string, eventType: string, payload?: Record<string, any>) {
  const id = randomUUID()
  await query(
    `INSERT INTO job_events (id, job_id, event_type, payload, created_at)
     VALUES (?, ?, ?, ?, datetime('now'))`,
    [id, jobId, eventType, payload ? JSON.stringify(payload) : null]
  )
}

export async function retryJob(id: string) {
  await query(
    `UPDATE jobs SET status = 'queued', attempts = 0, last_error = NULL, updated_at = datetime('now') WHERE id = ? AND status = 'failed'`,
    [id]
  )
}

export async function deleteJob(id: string) {
  await query('DELETE FROM job_events WHERE job_id = ?', [id])
  await query('DELETE FROM jobs WHERE id = ?', [id])
}
