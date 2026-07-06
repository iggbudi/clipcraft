export default defineEventHandler(async (event) => {
  const method = getMethod(event)
  const path = getRequestURL(event).pathname

  // GET /api/assets — List assets
  if (method === 'GET' && path === '/api/assets') {
    const q = getQuery(event)
    const projectId = q.projectId as string
    const type = q.type as string

    let sql = 'SELECT * FROM assets'
    const conditions: string[] = []
    const args: any[] = []

    if (projectId) {
      conditions.push('project_id = ?')
      args.push(projectId)
    }

    if (type) {
      conditions.push('type = ?')
      args.push(type)
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ')
    }

    sql += ' ORDER BY created_at DESC'

    const result = await query(sql, args)

    // Add URL to each asset
    const assets = result.rows.map((row: any) => ({
      ...row,
      url: `/api/media/${row.path}`,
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
    return { ...asset, url: `/api/media/${asset.path}` }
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
    return { ...asset, url: `/api/media/${asset.path}` }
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
