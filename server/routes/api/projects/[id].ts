import { query } from '../../../utils/db'

export default defineEventHandler(async (event) => {
  const method = getMethod(event)
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({ statusCode: 400, message: 'Project ID is required' })
  }

  // GET /api/projects/:id — Get single project
  if (method === 'GET') {
    const result = await query('SELECT * FROM projects WHERE id = ?', [id])
    if (result.rows.length === 0) {
      throw createError({ statusCode: 404, message: 'Project not found' })
    }
    return result.rows[0]
  }

  // DELETE /api/projects/:id — Delete project and related data
  if (method === 'DELETE') {
    // Check if project exists
    const check = await query('SELECT id FROM projects WHERE id = ?', [id])
    if (check.rows.length === 0) {
      throw createError({ statusCode: 404, message: 'Project not found' })
    }

    // Delete related data in order (respect foreign keys)
    await query('DELETE FROM job_events WHERE job_id IN (SELECT id FROM jobs WHERE project_id = ?)', [id])
    await query('DELETE FROM jobs WHERE project_id = ?', [id])
    await query('DELETE FROM reviews WHERE asset_id IN (SELECT id FROM assets WHERE project_id = ?)', [id])
    await query('DELETE FROM assets WHERE project_id = ?', [id])
    await query('DELETE FROM prompt_records WHERE project_id = ?', [id])
    await query('DELETE FROM scenes WHERE project_id = ?', [id])

    // Delete project
    await query('DELETE FROM projects WHERE id = ?', [id])

    return { success: true, id }
  }

  throw createError({ statusCode: 405, message: 'Method not allowed' })
})
