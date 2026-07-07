import { query } from '../../../utils/db'
import { deleteFile } from '../../../utils/media-store'

export default defineEventHandler(async (event) => {
  const method = getMethod(event)
  const assetId = getRouterParam(event, 'id')

  if (!assetId) {
    throw createError({ statusCode: 400, message: 'Asset ID is required' })
  }

  if (method === 'GET') {
    const result = await query('SELECT * FROM assets WHERE id = ?', [assetId])
    if (result.rows.length === 0) {
      throw createError({ statusCode: 404, message: 'Asset not found' })
    }

    return assetWithUrl(result.rows[0])
  }

  if (method === 'PATCH') {
    const body = await readBody(event)
    const type = body?.type

    if (!type) {
      throw createError({ statusCode: 400, message: 'No valid fields to update' })
    }

    const validTypes = ['actor', 'product', 'place', 'extra', 'generated']
    if (!validTypes.includes(type)) {
      throw createError({
        statusCode: 400,
        message: `Invalid type. Must be one of: ${validTypes.join(', ')}`,
      })
    }

    await query('UPDATE assets SET type = ? WHERE id = ?', [type, assetId])

    const result = await query('SELECT * FROM assets WHERE id = ?', [assetId])
    if (result.rows.length === 0) {
      throw createError({ statusCode: 404, message: 'Asset not found' })
    }

    return assetWithUrl(result.rows[0])
  }

  if (method === 'DELETE') {
    const result = await query('SELECT * FROM assets WHERE id = ?', [assetId])
    if (result.rows.length === 0) {
      throw createError({ statusCode: 404, message: 'Asset not found' })
    }

    const asset = result.rows[0] as any
    deleteFile(String(asset.path || ''))
    await query('DELETE FROM assets WHERE id = ?', [assetId])

    return { success: true, message: 'Asset deleted' }
  }

  throw createError({ statusCode: 405, message: 'Method not allowed' })
})

function assetWithUrl(asset: any) {
  return {
    ...asset,
    url: `/api/media/${asset.path}`,
  }
}
