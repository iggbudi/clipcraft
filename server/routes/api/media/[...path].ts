import { createReadStream } from 'fs'
import { extname } from 'path'

const MIME_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.aac': 'audio/aac',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
}

export default defineEventHandler(async (event) => {
  const path = getRequestURL(event).pathname

  // Extract relative path from /api/media/{projectId}/{filename}
  const match = path.match(/^\/api\/media\/(.+)$/)
  if (!match) {
    throw createError({ statusCode: 400, message: 'Invalid media path' })
  }

  const relativePath = match[1]
  const filePath = getFilePath(relativePath)

  if (!filePath) {
    throw createError({ statusCode: 404, message: 'File not found' })
  }

  // Determine MIME type
  const ext = extname(filePath).toLowerCase()
  const mime = MIME_TYPES[ext] || 'application/octet-stream'

  // Set response headers
  setResponseHeader(event, 'Content-Type', mime)
  setResponseHeader(event, 'Cache-Control', 'public, max-age=86400') // Cache for 1 day

  // Stream file
  return sendStream(event, createReadStream(filePath))
})
