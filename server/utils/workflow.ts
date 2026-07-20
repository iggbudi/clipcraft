import { randomUUID } from 'crypto'
import { query } from './db'
import { missingDependencies, resolvePipelineStatus } from './pipeline-domain'

export const STAGE_ORDER = ['brief', 'assets', 'identity', 'scene', 'storyboard', 'audio', 'video'] as const

const DOWNSTREAM_APPROVALS: Record<string, string[]> = {
  character: ['scene', 'storyboard', 'audio', 'video', 'publish'],
  product: ['scene', 'storyboard', 'audio', 'video', 'publish'],
  environment: ['scene', 'storyboard', 'audio', 'video', 'publish'],
  scene: ['storyboard', 'audio', 'video', 'publish'],
  storyboard: ['audio', 'video', 'publish'],
  audio: ['video', 'publish'],
  video: ['publish'],
}

const JOB_STAGE: Record<string, string> = {
  prompt_character: 'identity', prompt_product: 'identity', prompt_environment: 'identity',
  prompt_scene: 'scene', prompt_storyboard: 'storyboard', prompt_audio_script: 'audio',
  prompt_video: 'video', audio: 'audio', audio_fit: 'audio', video: 'video', publish_render: 'publish',
}

export async function ensureProject(projectId: string) {
  const result = await query('SELECT * FROM projects WHERE id = ?', [projectId])
  if (!result.rows.length) throw createError({ statusCode: 404, message: 'Project not found' })
  return result.rows[0] as any
}

export async function ensureCreativeVersion(projectId: string, stage: string, versionId?: string) {
  if (!versionId) return
  const result = await query('SELECT id FROM creative_versions WHERE id = ? AND project_id = ? AND stage = ?', [versionId, projectId, stage])
  if (!result.rows.length) throw createError({ statusCode: 400, message: 'Creative version does not belong to project or stage' })
}

export async function createGenerationRun(projectId: string, jobId: string, kind: string, payload: Record<string, any>, plannedInputSnapshot?: Record<string, any>) {
  const id = randomUUID()
  const stage = kind === 'image' ? String(payload.imageType || 'identity') : (JOB_STAGE[kind] || kind)
  await query(
    `INSERT INTO generation_runs (id, project_id, stage, status, input_snapshot, planned_input_snapshot, job_id, created_at, updated_at)
     VALUES (?, ?, ?, 'queued', ?, ?, ?, datetime('now'), datetime('now'))`,
    [id, projectId, stage, JSON.stringify(payload), plannedInputSnapshot ? JSON.stringify(plannedInputSnapshot) : null, jobId],
  )
  return id
}

export async function setActiveStage(projectId: string, stage: string, versionType: string, versionId: string, runId?: string) {
  const previous = await query(
    'SELECT version_type, version_id FROM active_stage_versions WHERE project_id = ? AND stage = ?',
    [projectId, stage],
  )
  const prior = previous.rows[0] as any
  const dependencyChanged = Boolean(prior) && (
    String(prior.version_type) !== versionType || String(prior.version_id) !== versionId
  )
  await query(
    `INSERT INTO active_stage_versions (project_id, stage, version_type, version_id, generation_run_id, approved_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(project_id, stage) DO UPDATE SET version_type = excluded.version_type,
       version_id = excluded.version_id, generation_run_id = excluded.generation_run_id,
       approved_at = datetime('now')`,
    [projectId, stage, versionType, versionId, runId || null],
  )
  if (dependencyChanged) await invalidateDownstreamApprovals(projectId, stage, versionId)
}

export async function invalidateDownstreamApprovals(projectId: string, changedStage: string, versionId: string) {
  const downstream = DOWNSTREAM_APPROVALS[changedStage] || []
  if (!downstream.length) return
  const activeStages = downstream.filter(stage => stage !== 'publish')
  if (activeStages.length) {
    const placeholders = activeStages.map(() => '?').join(',')
    const invalidated = await query(
      `SELECT generation_run_id FROM active_stage_versions WHERE project_id = ? AND stage IN (${placeholders})`,
      [projectId, ...activeStages],
    )
    const runIds = invalidated.rows.map((row: any) => String(row.generation_run_id || '')).filter(Boolean)
    if (runIds.length) {
      await query(
        `UPDATE generation_runs SET status = 'invalidated', updated_at = datetime('now') WHERE id IN (${runIds.map(() => '?').join(',')})`,
        runIds,
      )
    }
    await query(
      `DELETE FROM active_stage_versions WHERE project_id = ? AND stage IN (${placeholders})`,
      [projectId, ...activeStages],
    )
  }
  if (downstream.includes('video')) {
    await query("DELETE FROM variation_selections WHERE project_id = ? AND stage = 'video'", [projectId])
  }
  if (downstream.includes('publish')) {
    await query(
      `UPDATE publish_packs SET invalidated_at = datetime('now'), invalidation_reason = ?
       WHERE project_id = ? AND invalidated_at IS NULL`,
      [`Dependency ${changedStage} changed to ${versionId}`, projectId],
    )
  }
}

export async function requireActiveStages(projectId: string, stages: string[]) {
  await ensureProject(projectId)
  if (!stages.length) return
  const placeholders = stages.map(() => '?').join(',')
  const result = await query(
    `SELECT stage FROM active_stage_versions WHERE project_id = ? AND stage IN (${placeholders})`,
    [projectId, ...stages],
  )
  const active = result.rows.map(row => String((row as any).stage))
  const missing = missingDependencies(stages, active)
  if (missing.length) {
    throw createError({ statusCode: 409, data: { code: 'MISSING_DEPENDENCIES', missing }, message: `Tahap wajib belum disetujui: ${missing.join(', ')}` })
  }
}

export async function getPipeline(projectId: string) {
  const project = await ensureProject(projectId)
  const [assets, active, jobs, scenes, runs, publishPacks] = await Promise.all([
    query('SELECT type, role FROM assets WHERE project_id = ?', [projectId]),
    query('SELECT * FROM active_stage_versions WHERE project_id = ?', [projectId]),
    query('SELECT id, kind, status, payload, result_asset_id, created_at FROM jobs WHERE project_id = ? ORDER BY created_at DESC', [projectId]),
    query('SELECT id, concept, selected FROM scenes WHERE project_id = ? ORDER BY created_at DESC', [projectId]),
    query('SELECT * FROM generation_runs WHERE project_id = ? ORDER BY created_at DESC', [projectId]),
    query('SELECT id, created_at FROM publish_packs WHERE project_id = ? AND invalidated_at IS NULL ORDER BY created_at DESC LIMIT 1', [projectId]),
  ])
  const activeMap = Object.fromEntries(active.rows.map(row => [String((row as any).stage), row]))
  const assetTypes = new Set(assets.rows.map(row => String((row as any).type)))
  const hasBrief = Boolean(project.name && project.brief && project.campaign_objective && project.platforms)
  const hasAssets = ['actor', 'product', 'place'].every(type => assetTypes.has(type))
  const identityApproved = ['character', 'product', 'environment'].every(stage => Boolean(activeMap[stage]))
  const pendingFor = (stage: string) => jobs.rows.find((job: any) => {
    const payload = safeJson(job.payload)
    const jobStage = job.kind === 'image' ? payload.imageType : JOB_STAGE[String(job.kind)]
    return jobStage === stage && ['queued', 'running', 'needs_review'].includes(String(job.status))
  }) as any
  const make = (key: string, label: string, ready: boolean, href: string, action: string) => {
    const pending = pendingFor(key)
    const approved = Boolean(activeMap[key])
    return { key, label, status: resolvePipelineStatus({ approved, ready, pendingStatus: pending?.status }), href, action, blocker: ready || approved ? null : 'Selesaikan dan setujui tahap sebelumnya', activeVersion: activeMap[key] || null }
  }
  const steps = [
    { key: 'brief', label: 'Brief', status: hasBrief ? 'approved' : 'ready', href: `/projects/${projectId}`, action: hasBrief ? 'Lihat brief' : 'Lengkapi brief', blocker: null },
    { key: 'assets', label: 'Assets', status: hasAssets ? 'approved' : hasBrief ? 'ready' : 'blocked', href: `/projects/${projectId}`, action: 'Kelola referensi', blocker: hasBrief ? null : 'Lengkapi brief terlebih dahulu' },
    { ...make('identity', 'Identity Sheets', hasAssets, '/character', 'Buat dan setujui sheets'), status: identityApproved ? 'approved' : make('identity', 'Identity Sheets', hasAssets, '/character', '').status },
    make('scene', 'Concept', identityApproved, '/scene', 'Buat dan pilih konsep'),
    make('storyboard', 'Storyboard', Boolean(activeMap.scene), '/storyboard', 'Buat storyboard'),
    make('audio', 'Voice', Boolean(activeMap.storyboard), '/audio', 'Buat dan setujui audio'),
    make('video', 'Video', Boolean(activeMap.audio), '/video', 'Buat video'),
    {
      ...make('publish', 'Publish', Boolean(activeMap.video), '/publish', 'Buat paket publikasi'),
      status: pendingFor('publish')
        ? make('publish', 'Publish', Boolean(activeMap.video), '/publish', '').status
        : publishPacks.rows.length
          ? 'approved'
          : make('publish', 'Publish', Boolean(activeMap.video), '/publish', '').status,
      activeVersion: publishPacks.rows[0] || null,
    },
  ]
  const next = steps.find(step => step.status !== 'approved') || steps[steps.length - 1]
  return { project: { ...project, current_step: next!.key }, steps, next, activeVersions: active.rows, jobs: jobs.rows, scenes: scenes.rows, runs: runs.rows }
}

function safeJson(value: unknown) {
  try { return JSON.parse(String(value || '{}')) } catch { return {} }
}
