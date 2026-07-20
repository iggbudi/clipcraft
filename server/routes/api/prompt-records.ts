import { query } from '../../utils/db'

export default defineEventHandler(async (event) => {
  const q = getQuery(event)
  const projectId = q.projectId as string
  const activeStage = String(q.activeStage || '')

  if (!projectId) {
    throw createError({ statusCode: 400, message: 'projectId is required' })
  }

  const result = await query(
    'SELECT * FROM prompt_records WHERE project_id = ? ORDER BY created_at DESC',
    [projectId]
  )

  let activePromptId = ''
  if (activeStage) {
    const active = await query(
      `SELECT gr.input_snapshot, av.approved_at,
              (SELECT updated_at FROM scenes WHERE project_id = ? AND selected = 1 ORDER BY updated_at DESC LIMIT 1) AS active_scene_updated_at
       FROM active_stage_versions av
       LEFT JOIN generation_runs gr ON gr.id = av.generation_run_id
       WHERE av.project_id = ? AND av.stage = ?`,
      [projectId, projectId, activeStage],
    )
    if (active.rows.length) {
      const row = active.rows[0] as any
      const sceneChangedAfterApproval = activeStage === 'video' && row.active_scene_updated_at && row.approved_at
        && String(row.active_scene_updated_at) > String(row.approved_at)
      if (!sceneChangedAfterApproval) {
        try { activePromptId = String(JSON.parse(String(row.input_snapshot || '{}')).promptRecordId || '') } catch {}
      }
    }
  }

  return result.rows.map((row: any) => ({ ...row, is_active: Boolean(activePromptId && String(row.id) === activePromptId) }))
})
