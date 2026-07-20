import { createHash } from 'crypto'
import { readFile } from 'fs/promises'
import { query } from './db'
import { getProjectFilePath } from './media-store'

export interface PlannedVideoLineage {
  version: 1
  capturedAt: string
  projectId: string
  variationKey: string
  contextSnapshot: { id: string; sha256: string }
  prompt: { id: string; sha256: string; usage: 'provider_request' }
  references: Array<{ id: string; filename: string; mime: string; sha256: string; usage: 'provider_request' }>
  audio?: { id: string; filename: string; mime: string; sha256: string; usage: 'reference_only' }
  parameters: { duration: number; aspectRatio: string; resolution: '480p' | '720p' }
}

export async function buildPlannedVideoLineage(params: {
  projectId: string
  variationKey: string
  contextSnapshotId: string
  contextSnapshotHash: string
  promptRecordId: string
  referenceAssetIds: string[]
  fittedAudioAssetId?: string
  duration: number
  aspectRatio: string
  resolution: '480p' | '720p'
}): Promise<PlannedVideoLineage> {
  const promptResult = await query(
    'SELECT id, output_text FROM prompt_records WHERE id = ? AND project_id = ?',
    [params.promptRecordId, params.projectId],
  )
  if (!promptResult.rows.length) throw new Error('Prompt video tidak tersedia untuk planned lineage')

  const assetIds = [...params.referenceAssetIds, ...(params.fittedAudioAssetId ? [params.fittedAudioAssetId] : [])]
  const marks = assetIds.map(() => '?').join(',')
  const assetsResult = await query(
    `SELECT id, path, filename, mime FROM assets WHERE project_id = ? AND id IN (${marks})`,
    [params.projectId, ...assetIds],
  )
  if (assetsResult.rows.length !== assetIds.length) throw new Error('Aset planned lineage tidak lengkap atau di luar project')
  const assets = new Map((assetsResult.rows as any[]).map(row => [String(row.id), row]))

  const references = await Promise.all(params.referenceAssetIds.map(async id => {
    const asset = assets.get(id) as any
    return {
      id,
      filename: String(asset.filename || ''),
      mime: String(asset.mime || ''),
      sha256: await checksumAsset(asset.path, id, params.projectId),
      usage: 'provider_request' as const,
    }
  }))
  const audio = params.fittedAudioAssetId ? assets.get(params.fittedAudioAssetId) as any : null
  return {
    version: 1,
    capturedAt: new Date().toISOString(),
    projectId: params.projectId,
    variationKey: params.variationKey,
    contextSnapshot: { id: params.contextSnapshotId, sha256: params.contextSnapshotHash },
    prompt: {
      id: params.promptRecordId,
      sha256: sha256(String((promptResult.rows[0] as any).output_text || '')),
      usage: 'provider_request',
    },
    references,
    ...(audio && params.fittedAudioAssetId ? { audio: {
      id: params.fittedAudioAssetId,
      filename: String(audio.filename || ''),
      mime: String(audio.mime || ''),
      sha256: await checksumAsset(audio.path, params.fittedAudioAssetId, params.projectId),
      usage: 'reference_only' as const,
    } } : {}),
    parameters: { duration: params.duration, aspectRatio: params.aspectRatio, resolution: params.resolution },
  }
}

export function sha256(value: Uint8Array | string) {
  return createHash('sha256').update(value).digest('hex')
}

async function checksumAsset(rawPath: unknown, assetId: string, projectId: string) {
  const filePath = getProjectFilePath(String(rawPath || ''), projectId)
  if (!filePath) throw new Error(`File aset ${assetId} tidak tersedia untuk checksum lineage`)
  return sha256(await readFile(filePath))
}
