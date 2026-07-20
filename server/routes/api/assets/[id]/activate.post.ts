import { z } from 'zod'

const Schema = z.object({
  projectId: z.string().min(1).max(100),
  stage: z.enum(['character', 'product', 'environment']),
}).strict()

const EXPECTED_TYPE = { character: 'actor', product: 'product', environment: 'place' } as const

export default defineEventHandler(async (event) => {
  const assetId = getRouterParam(event, 'id')
  if (!assetId) throw createError({ statusCode: 400, message: 'Asset ID is required' })
  const parsed = Schema.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, message: 'Project atau tahap foto tidak valid.' })

  const { projectId, stage } = parsed.data
  await ensureProject(projectId)
  const result = await query(
    'SELECT id, type, filename, mime, metadata FROM assets WHERE id = ? AND project_id = ?',
    [assetId, projectId],
  )
  if (!result.rows.length) throw createError({ statusCode: 404, message: 'Foto tidak ditemukan pada project aktif.' })
  const asset = result.rows[0] as any
  if (String(asset.type) !== EXPECTED_TYPE[stage]) throw createError({ statusCode: 400, message: `Foto tidak sesuai untuk tahap ${stage}.` })
  if (!String(asset.mime || '').startsWith('image/')) throw createError({ statusCode: 400, message: 'Aset aktif harus berupa gambar.' })

  const metadata = safeJson(asset.metadata, {})
  metadata.approvalSource = 'user_upload'
  metadata.activeStage = stage
  metadata.description = String(metadata.description || `Foto ${stage} yang diunggah dan disetujui pengguna: ${asset.filename}`)
  await query('UPDATE assets SET metadata = ? WHERE id = ? AND project_id = ?', [JSON.stringify(metadata), assetId, projectId])
  await setActiveStage(projectId, stage, 'asset', assetId)

  return { assetId, stage, approved: true, approvalSource: 'user_upload' }
})

function safeJson(value: unknown, fallback: Record<string, any>) {
  try { return typeof value === 'string' ? JSON.parse(value) : (value || fallback) } catch { return fallback }
}
