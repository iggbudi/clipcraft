import { existsSync, mkdirSync, writeFileSync, unlinkSync, statSync } from 'fs'
import { join, extname, resolve, relative } from 'path'
import { randomUUID } from 'crypto'

const UPLOAD_DIR = join(process.cwd(), 'storage', 'media')
export const MAX_FILE_SIZE = 20 * 1024 * 1024 // 20MB

// Allowed MIME types
const ALLOWED_FILES: Record<string, string[]> = {
  '.jpg': ['image/jpeg'], '.jpeg': ['image/jpeg'], '.png': ['image/png'],
  '.gif': ['image/gif'], '.webp': ['image/webp'], '.mp3': ['audio/mpeg', 'audio/mp3'],
  '.mp4': ['video/mp4'],
}

export function isAllowedUploadOrigin(origin: string | undefined, requestOrigin: string): boolean {
  if (!origin) return true
  try { return new URL(origin).origin === new URL(requestOrigin).origin } catch { return false }
}

export interface SaveFileResult {
  id: string
  path: string
  url: string
  filename: string
  mime: string
  size: number
}

export function validateFile(filename: string, mime: string, size: number, data?: Uint8Array): { valid: boolean; error?: string } {
  // Check file size
  if (size > MAX_FILE_SIZE) {
    return { valid: false, error: `File too large. Maximum size is ${MAX_FILE_SIZE / 1024 / 1024}MB` }
  }

  // Check MIME type
  const ext = extname(filename).toLowerCase()
  if (!ALLOWED_FILES[ext]) {
    return { valid: false, error: `File extension "${ext}" is not allowed` }
  }
  if (!ALLOWED_FILES[ext].includes(mime.toLowerCase())) return { valid: false, error: `File type "${mime}" does not match extension "${ext}"` }
  if (data && !hasExpectedSignature(ext, data)) return { valid: false, error: 'File content does not match its declared type' }

  return { valid: true }
}

function hasExpectedSignature(ext: string, data: Uint8Array): boolean {
  const ascii = (start: number, length: number) => String.fromCharCode(...data.slice(start, start + length))
  if (ext === '.jpg' || ext === '.jpeg') return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff
  if (ext === '.png') return data.length >= 8 && [0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a].every((byte, index) => data[index] === byte)
  if (ext === '.gif') return ascii(0, 6) === 'GIF87a' || ascii(0, 6) === 'GIF89a'
  if (ext === '.webp') return ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP'
  if (ext === '.mp3') return data.length >= 3 && (ascii(0, 3) === 'ID3' || (data[0] === 0xff && ((data[1] ?? 0) & 0xe0) === 0xe0))
  if (ext === '.mp4') return ascii(4, 4) === 'ftyp'
  return false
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
  const validation = validateFile(filename, mime, buffer.length, buffer)
  if (!validation.valid) {
    throw new Error(validation.error)
  }

  // Generate unique ID and path
  const id = randomUUID()
  const ext = extname(filename).toLowerCase()
  const safeFilename = sanitizeFilename(filename)

  // Create directory structure: storage/media/{projectId}/
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(projectId)) throw new Error('Invalid project ID for media storage')
  const projectDir = resolve(UPLOAD_DIR, projectId)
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
  const filePath = safeMediaPath(relativePath)
  if (!filePath) return false
  if (existsSync(filePath)) {
    unlinkSync(filePath)
    return true
  }
  return false
}

export function getFilePath(relativePath: string): string | null {
  const filePath = safeMediaPath(relativePath)
  if (!filePath) return null
  if (existsSync(filePath)) {
    return filePath
  }
  return null
}

export function getFileStats(relativePath: string): { size: number; exists: boolean } {
  const filePath = safeMediaPath(relativePath)
  if (!filePath) return { size: 0, exists: false }
  if (existsSync(filePath)) {
    const stats = statSync(filePath)
    return { size: stats.size, exists: true }
  }
  return { size: 0, exists: false }
}

export function getProjectFilePath(relativePath: string, projectId: string): string | null {
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(projectId)) return null
  const normalized = String(relativePath || '').replace(/\\/g, '/')
  if (!normalized.startsWith(`${projectId}/`)) return null
  return getFilePath(normalized)
}

function safeMediaPath(relativePath: string): string | null {
  const filePath = resolve(UPLOAD_DIR, relativePath)
  const relation = relative(UPLOAD_DIR, filePath)
  return !relation || relation.startsWith('..') || relation.includes(':') ? null : filePath
}
