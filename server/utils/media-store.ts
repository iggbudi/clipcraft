import { existsSync, mkdirSync, writeFileSync, unlinkSync, statSync } from 'fs'
import { join, extname } from 'path'
import { randomUUID } from 'crypto'

const UPLOAD_DIR = join(process.cwd(), 'storage', 'media')
const MAX_FILE_SIZE = 20 * 1024 * 1024 // 20MB

// Allowed MIME types
const ALLOWED_TYPES = new Set([
  // Images
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  // Audio
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/aac',
  'audio/mp4',
  // Video
  'video/mp4',
  'video/webm',
  'video/quicktime',
])

export interface SaveFileResult {
  id: string
  path: string
  url: string
  filename: string
  mime: string
  size: number
}

export function validateFile(filename: string, mime: string, size: number): { valid: boolean; error?: string } {
  // Check file size
  if (size > MAX_FILE_SIZE) {
    return { valid: false, error: `File too large. Maximum size is ${MAX_FILE_SIZE / 1024 / 1024}MB` }
  }

  // Check MIME type
  if (!ALLOWED_TYPES.has(mime)) {
    return { valid: false, error: `File type "${mime}" is not allowed` }
  }

  // Check file extension
  const ext = extname(filename).toLowerCase()
  const allowedExts = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.mp3', '.wav', '.ogg', '.aac', '.mp4', '.webm', '.mov']
  if (!allowedExts.includes(ext)) {
    return { valid: false, error: `File extension "${ext}" is not allowed` }
  }

  return { valid: true }
}

export function sanitizeFilename(filename: string): string {
  // Remove path separators and special characters
  return filename
    .replace(/[\/\\]/g, '')
    .replace(/\.\./g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .substring(0, 200) // Limit length
}

export async function saveFile(
  buffer: Buffer,
  filename: string,
  mime: string,
  projectId: string
): Promise<SaveFileResult> {
  // Validate file
  const validation = validateFile(filename, mime, buffer.length)
  if (!validation.valid) {
    throw new Error(validation.error)
  }

  // Generate unique ID and path
  const id = randomUUID()
  const ext = extname(filename).toLowerCase()
  const safeFilename = sanitizeFilename(filename)

  // Create directory structure: storage/media/{projectId}/
  const projectDir = join(UPLOAD_DIR, projectId)
  if (!existsSync(projectDir)) {
    mkdirSync(projectDir, { recursive: true })
  }

  // Save file
  const filePath = join(projectDir, `${id}${ext}`)
  writeFileSync(filePath, buffer)

  // Return result
  const relativePath = `${projectId}/${id}${ext}`
  return {
    id,
    path: relativePath,
    url: `/api/media/${relativePath}`,
    filename: safeFilename,
    mime,
    size: buffer.length,
  }
}

export function deleteFile(relativePath: string): boolean {
  const filePath = join(UPLOAD_DIR, relativePath)
  if (existsSync(filePath)) {
    unlinkSync(filePath)
    return true
  }
  return false
}

export function getFilePath(relativePath: string): string | null {
  const filePath = join(UPLOAD_DIR, relativePath)
  if (existsSync(filePath)) {
    return filePath
  }
  return null
}

export function getFileStats(relativePath: string): { size: number; exists: boolean } {
  const filePath = join(UPLOAD_DIR, relativePath)
  if (existsSync(filePath)) {
    const stats = statSync(filePath)
    return { size: stats.size, exists: true }
  }
  return { size: 0, exists: false }
}
