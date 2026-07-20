import { existsSync } from 'fs'
import { createRequire } from 'module'
import { basename, join } from 'path'

const archiver = createRequire(import.meta.url)('archiver') as (format: 'zip', options: { zlib: { level: number } }) => import('archiver').Archiver

export default defineEventHandler(async (event) => {
  const id = String(getRouterParam(event, 'id') || '')
  if (!id || id.length > 100) throw createError({ statusCode: 400, message: 'ID paket tidak valid' })
  const result = await query(`SELECT pp.*, p.name AS project_name, cv.name AS variation_name FROM publish_packs pp JOIN projects p ON p.id=pp.project_id LEFT JOIN campaign_variations cv ON cv.id=pp.variation_id WHERE pp.id=? AND pp.invalidated_at IS NULL`, [id])
  const pack: any = result.rows[0]
  if (!pack) throw createError({ statusCode: 404, message: 'Paket publikasi tidak ditemukan' })
  const directory = join(process.cwd(), 'storage', 'media', String(pack.project_id), 'publish', id)
  const artifacts = JSON.parse(String(pack.artifacts || '[]'))
  const files = artifacts.map((artifact: any) => basename(String(artifact.filename || ''))).filter(Boolean)
  const archiveName = `${publishBaseName(pack.project_name, pack.variation_name, pack.preset, pack.id)}.zip`
  const archive = archiver('zip', { zlib: { level: 9 } })
  for (const filename of [...new Set<string>(files)].slice(0, 30)) {
    const path = join(directory, filename)
    if (existsSync(path)) archive.file(path, { name: filename })
  }
  setResponseHeader(event, 'Content-Type', 'application/zip')
  setResponseHeader(event, 'Content-Disposition', `attachment; filename="${archiveName}"`)
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  void archive.finalize()
  return sendStream(event, archive)
})
