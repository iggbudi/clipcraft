import { randomUUID } from 'crypto'

export default defineEventHandler(async (event) => {
  const method = getMethod(event)

  if (method !== 'POST') {
    throw createError({ statusCode: 405, message: 'Method not allowed' })
  }

  // Parse multipart form data
  const formData = await readMultipartFormData(event)
  if (!formData || formData.length === 0) {
    throw createError({ statusCode: 400, message: 'No file uploaded' })
  }

  // Get form fields
  let projectId = ''
  let assetType = 'extra' // default type
  let fileData: { filename: string; type: string; data: Buffer } | null = null

  for (const field of formData) {
    if (field.name === 'projectId') {
      projectId = field.data.toString()
    } else if (field.name === 'type') {
      assetType = field.data.toString()
    } else if (field.name === 'file' && field.filename) {
      fileData = {
        filename: field.filename,
        type: field.type || 'application/octet-stream',
        data: field.data,
      }
    }
  }

  if (!projectId) {
    throw createError({ statusCode: 400, message: 'projectId is required' })
  }

  if (!fileData) {
    throw createError({ statusCode: 400, message: 'No file found in upload' })
  }

  // Validate asset type
  const validTypes = ['actor', 'product', 'place', 'extra']
  if (!validTypes.includes(assetType)) {
    throw createError({ statusCode: 400, message: `Invalid asset type. Must be one of: ${validTypes.join(', ')}` })
  }

  // Validate file
  const validation = validateFile(fileData.filename, fileData.type, fileData.data.length)
  if (!validation.valid) {
    throw createError({ statusCode: 400, message: validation.error })
  }

  // Save file to storage
  const result = await saveFile(fileData.data, fileData.filename, fileData.type, projectId)

  // Insert asset record into database
  const assetId = result.id
  await query(
    `INSERT INTO assets (id, project_id, type, path, filename, mime, size, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
    [assetId, projectId, assetType, result.path, result.filename, result.mime, result.size]
  )

  return {
    id: assetId,
    projectId,
    type: assetType,
    path: result.path,
    url: result.url,
    filename: result.filename,
    mime: result.mime,
    size: result.size,
  }
})
