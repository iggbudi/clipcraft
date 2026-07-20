import { readFile } from 'fs/promises'
import { z } from 'zod'
import { getFilePath, saveFile } from '../../../../utils/media-store'

const CopyAssetSchema = z.object({
  targetProjectId: z.string().min(1).max(100).regex(/^[A-Za-z0-9_-]+$/),
  type: z.enum(['actor', 'product', 'place', 'extra']),
}).strict()

export default defineEventHandler(async (event) => {
  const sourceAssetId = getRouterParam(event, 'id')
  if (!sourceAssetId || sourceAssetId.length > 100) {
    throw createError({ statusCode: 400, message: 'Asset pustaka tidak valid.' })
  }

  const parsed = CopyAssetSchema.safeParse(await readBody(event))
  if (!parsed.success) {
    throw createError({ statusCode: 400, message: 'Project tujuan atau jenis referensi tidak valid.' })
  }

  const { targetProjectId, type } = parsed.data
  await ensureProject(targetProjectId)
  const sourceResult = await query(
    'SELECT id, project_id, path, filename, mime FROM assets WHERE id = ?',
    [sourceAssetId],
  )
  if (!sourceResult.rows.length) throw createError({ statusCode: 404, message: 'Asset pustaka tidak ditemukan.' })

  const source = sourceResult.rows[0] as any
  const mime = String(source.mime || '').toLowerCase()
  if (type !== 'extra' && !mime.startsWith('image/')) {
    throw createError({ statusCode: 422, message: 'Referensi karakter, produk, dan lingkungan harus berupa gambar.' })
  }

  const sourcePath = getFilePath(String(source.path || ''))
  if (!sourcePath) throw createError({ statusCode: 410, message: 'File asset pustaka sudah tidak tersedia.' })

  const copied = await saveFile(await readFile(sourcePath), String(source.filename || 'library-asset'), mime, targetProjectId)
  const metadata = {
    librarySourceAssetId: String(source.id),
    librarySourceProjectId: String(source.project_id),
    copiedAt: new Date().toISOString(),
  }
  await query(
    `INSERT INTO assets (id, project_id, type, path, filename, mime, size, metadata, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
    [copied.id, targetProjectId, type, copied.path, copied.filename, copied.mime, copied.size, JSON.stringify(metadata)],
  )

  return {
    id: copied.id,
    projectId: targetProjectId,
    project_id: targetProjectId,
    type,
    path: copied.path,
    url: copied.url,
    filename: copied.filename,
    mime: copied.mime,
    size: copied.size,
    metadata,
  }
})
