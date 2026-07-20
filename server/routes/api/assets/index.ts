export default defineEventHandler(async (event) => {
  const method = getMethod(event)
  const path = getRequestURL(event).pathname

  // GET /api/assets — List assets
  if (method === 'GET' && path === '/api/assets') {
    const q = getQuery(event)
    const projectId = String(q.projectId || '')
    const type = String(q.type || '')
    const activeStage = String(q.activeStage || '')
    const excludeProjectId = String(q.excludeProjectId || '')
    const libraryProjectId = String(q.libraryProjectId || '')
    const libraryType = String(q.libraryType || '')
    const mimePrefix = String(q.mimePrefix || '')
    if ((excludeProjectId && !/^[A-Za-z0-9_-]{1,100}$/.test(excludeProjectId)) || (libraryProjectId && !/^[A-Za-z0-9_-]{1,100}$/.test(libraryProjectId))) {
      throw createError({ statusCode: 400, message: 'Project pengecualian tidak valid.' })
    }
    if (libraryType && !['actor', 'product', 'place', 'extra'].includes(libraryType)) {
      throw createError({ statusCode: 400, message: 'Jenis aset pustaka tidak valid.' })
    }
    if (Boolean(libraryProjectId) !== Boolean(libraryType)) {
      throw createError({ statusCode: 400, message: 'Filter pustaka harus menyertakan project dan jenis aset.' })
    }
    if (mimePrefix && !['image/', 'audio/', 'video/'].includes(mimePrefix)) {
      throw createError({ statusCode: 400, message: 'Filter media pustaka tidak valid.' })
    }

    let sql = 'SELECT assets.*, projects.name AS project_name FROM assets LEFT JOIN projects ON projects.id = assets.project_id'
    const conditions: string[] = []
    const args: any[] = []

    if (projectId) {
      conditions.push('assets.project_id = ?')
      args.push(projectId)
    }

    if (excludeProjectId) {
      conditions.push('assets.project_id != ?')
      args.push(excludeProjectId)
    }

    if (libraryProjectId && libraryType) {
      conditions.push('(assets.project_id != ? OR assets.type != ?)')
      args.push(libraryProjectId, libraryType)
    }

    if (type) {
      conditions.push('assets.type = ?')
      args.push(type)
    }

    if (mimePrefix) {
      conditions.push('assets.mime LIKE ?')
      args.push(`${mimePrefix}%`)
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ')
    }

    sql += ' ORDER BY assets.created_at DESC'

    const result = await query(sql, args)

    // Add URL to each asset
    let activeAssetId = ''
    if (projectId && activeStage) {
      const active = await query('SELECT version_id FROM active_stage_versions WHERE project_id = ? AND stage = ?', [projectId, activeStage])
      activeAssetId = String((active.rows[0] as any)?.version_id || '')
    }
    const assets = result.rows.map((row: any) => ({
      ...row,
      url: `/api/media/${row.path}`,
      available: Boolean(getFilePath(String(row.path || ''))),
      is_active: Boolean(activeAssetId && String(row.id) === activeAssetId),
    }))

    return assets
  }

  // Single asset operations: /api/assets/:id
  const match = path.match(/^\/api\/assets\/([^/]+)$/)
  if (!match) {
    throw createError({ statusCode: 400, message: 'Invalid asset endpoint' })
  }

  const assetId = match[1]

  // GET /api/assets/:id — Get single asset
  if (method === 'GET') {
    const result = await query('SELECT * FROM assets WHERE id = ?', [assetId])
    if (result.rows.length === 0) {
      throw createError({ statusCode: 404, message: 'Asset not found' })
    }
    const asset = result.rows[0] as any
    return { ...asset, url: `/api/media/${asset.path}`, available: Boolean(getFilePath(String(asset.path || ''))) }
  }

  // PATCH /api/assets/:id — Update asset type/assignment
  if (method === 'PATCH') {
    const body = await readBody(event)
    const { type } = body

    if (type) {
      const validTypes = ['actor', 'product', 'place', 'extra', 'generated']
      if (!validTypes.includes(type)) {
        throw createError({ statusCode: 400, message: `Invalid type. Must be one of: ${validTypes.join(', ')}` })
      }

      await query('UPDATE assets SET type = ? WHERE id = ?', [type, assetId])
    }

    const result = await query('SELECT * FROM assets WHERE id = ?', [assetId])
    if (result.rows.length === 0) {
      throw createError({ statusCode: 404, message: 'Asset not found' })
    }
    const asset = result.rows[0] as any
    return { ...asset, url: `/api/media/${asset.path}`, available: Boolean(getFilePath(String(asset.path || ''))) }
  }

  // DELETE /api/assets/:id — Delete asset and file
  if (method === 'DELETE') {
    // Get asset info first
    const result = await query('SELECT * FROM assets WHERE id = ?', [assetId])
    if (result.rows.length === 0) {
      throw createError({ statusCode: 404, message: 'Asset not found' })
    }

    const asset = result.rows[0] as any

    // Delete file from storage
    deleteFile(asset.path)

    // Delete record from database
    await query('DELETE FROM assets WHERE id = ?', [assetId])

    return { success: true, message: 'Asset deleted' }
  }

  throw createError({ statusCode: 405, message: 'Method not allowed' })
})
