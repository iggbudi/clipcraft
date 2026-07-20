export default defineEventHandler(async (event) => {
  const method = getMethod(event)

  setResponseHeader(event, 'Vary', 'Origin')
  const origin = getHeader(event, 'origin')
  const requestOrigin = getRequestURL(event).origin
  if (!isAllowedUploadOrigin(origin, requestOrigin)) throw createError({ statusCode: 403, message: 'Cross-origin uploads are not allowed' })
  if (method === 'OPTIONS') {
    setResponseHeader(event, 'Access-Control-Allow-Origin', requestOrigin)
    setResponseHeader(event, 'Access-Control-Allow-Methods', 'POST, OPTIONS')
    setResponseHeader(event, 'Access-Control-Allow-Headers', 'Content-Type')
    setResponseStatus(event, 204)
    return null
  }

  if (method !== 'POST') {
    throw createError({ statusCode: 405, message: 'Method not allowed' })
  }

  const contentType = String(getHeader(event, 'content-type') || '').toLowerCase()
  if (!contentType.startsWith('multipart/form-data;')) {
    throw createError({ statusCode: 415, message: 'Upload harus menggunakan multipart/form-data' })
  }

  const contentLength = Number(getHeader(event, 'content-length') || 0)
  if (Number.isFinite(contentLength) && contentLength > MAX_FILE_SIZE + 1024 * 1024) {
    throw createError({ statusCode: 413, message: `File terlalu besar. Maksimal ${MAX_FILE_SIZE / 1024 / 1024}MB` })
  }

  // Map malformed/disconnected multipart requests to an HTTP response instead
  // of leaking the parser exception as a browser-level "Failed to fetch".
  let formData
  try {
    formData = await readMultipartFormData(event)
  } catch (error: any) {
    console.error('Failed to parse asset upload:', error)
    throw createError({ statusCode: 400, message: 'Upload tidak dapat dibaca. Pilih ulang file lalu coba lagi.' })
  }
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
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(projectId)) throw createError({ statusCode: 400, message: 'Invalid projectId' })
  await ensureProject(projectId)

  if (!fileData) {
    throw createError({ statusCode: 400, message: 'No file found in upload' })
  }

  // Validate asset type
  const validTypes = ['actor', 'product', 'place', 'extra']
  if (!validTypes.includes(assetType)) {
    throw createError({ statusCode: 400, message: `Invalid asset type. Must be one of: ${validTypes.join(', ')}` })
  }

  // Validate file
  const validation = validateFile(fileData.filename, fileData.type, fileData.data.length, fileData.data)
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
