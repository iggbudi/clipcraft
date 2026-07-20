import { query } from '../../../../utils/db'

export default defineEventHandler(async (event) => {
  const assetId = getRouterParam(event, 'id')
  if (!assetId || assetId.length > 100) throw createError({ statusCode: 400, message: 'Asset ID tidak valid' })
  const assetResult = await query('SELECT id, project_id, filename, type, metadata, created_at FROM assets WHERE id = ?', [assetId])
  if (!assetResult.rows.length) throw createError({ statusCode: 404, message: 'Asset tidak ditemukan' })
  const asset = assetResult.rows[0] as any
  const runResult = await query(`SELECT id, stage, status, input_snapshot, planned_input_snapshot, job_id,
    provider_model, provider_mode, provider_task_id, provider_request_snapshot, provider_response_snapshot,
    prompt_checksum, reference_checksums, audio_source_checksum, provider_output_checksum, output_checksum,
    provider_submitted_at, lineage_completed_at, created_at
    FROM generation_runs WHERE project_id = ? AND output_id = ? ORDER BY created_at DESC LIMIT 1`, [asset.project_id, assetId])
  if (!runResult.rows.length) return { asset, run: null, inputs: [] }
  const run = runResult.rows[0] as any
  const plannedSnapshot = safeJson(run.planned_input_snapshot)
  const snapshot = Object.keys(plannedSnapshot).length ? plannedSnapshot : safeJson(run.input_snapshot)
  const assetMetadata = safeJson(asset.metadata)
  const inputs: Array<{ kind: string; id?: string; label: string }> = []
  await addRecord(inputs, 'scene', snapshot.sceneId, 'scenes', 'concept', asset.project_id)
  await addRecord(inputs, 'prompt', snapshot.prompt?.id || snapshot.promptRecordId || snapshot.sourcePromptId, 'prompt_records', 'template_key', asset.project_id)
  await addRecord(inputs, 'audio', snapshot.audio?.id || snapshot.fittedAudioAssetId || snapshot.audioAssetId, 'assets', 'filename', asset.project_id)
  const referenceIds = Array.isArray(snapshot.references)
    ? snapshot.references.map((reference: any) => reference.id).filter(Boolean).slice(0, 20)
    : (Array.isArray(snapshot.referenceAssetIds) ? snapshot.referenceAssetIds.slice(0, 20) : [])
  for (const referenceId of referenceIds) await addRecord(inputs, 'reference', referenceId, 'assets', 'filename', asset.project_id)
  const parameters = [['Durasi', snapshot.parameters?.duration ?? snapshot.duration], ['Rasio', snapshot.parameters?.aspectRatio ?? snapshot.aspectRatio], ['Jenis output', snapshot.imageType]]
    .filter(entry => entry[1] !== undefined && entry[1] !== null && entry[1] !== '')
    .map(([label, value]) => ({ kind: 'parameter', label: `${label}: ${String(value).slice(0, 100)}` }))
  const audioVerification = assetMetadata.audioVerification || null
  if (audioVerification?.sourceFittedAudioAssetId) await addRecord(inputs, 'audio_source', audioVerification.sourceFittedAudioAssetId, 'assets', 'filename', asset.project_id)
  const verificationParameters = audioVerification ? [
    { kind: 'verification', label: `Audio strategy: ${String(audioVerification.strategy || '').slice(0, 100)}` },
    { kind: 'verification', label: `Audio correlation: ${Number(audioVerification.correlation || 0).toFixed(4)}` },
    { kind: 'verification', label: `Final audio SHA-256: ${String(audioVerification.finalAudioChecksum || '').slice(0, 64)}` },
  ] : []
  delete asset.metadata
  const providerContract = run.provider_model ? {
    model: run.provider_model,
    mode: run.provider_mode,
    taskId: run.provider_task_id,
    request: safeJson(run.provider_request_snapshot),
    response: safeJson(run.provider_response_snapshot),
  } : null
  const actualUsage = providerContract?.request?.actualUsage || {}
  const planned = buildPlannedEntries(plannedSnapshot)
  const sent = buildSentEntries(actualUsage)
  const postProcess = audioVerification?.verified && actualUsage.audio?.strategy === 'mux_after_generation'
    ? [{ kind: 'audio', id: audioVerification.sourceFittedAudioAssetId, label: 'Audio fitted dimux setelah provider', checksum: run.audio_source_checksum }]
    : []
  const comparison = planned.map(item => {
    if (item.usage === 'mux_after_generation') {
      return { ...item, status: postProcess.some(entry => entry.id === item.id) ? 'post_process_verified' : 'planned_only' }
    }
    const actual = sent.find(entry => entry.kind === item.kind && entry.id === item.id)
    return { ...item, status: actual && actual.checksum === item.checksum ? 'sent_exact' : 'planned_only' }
  })
  return {
    asset,
    run: { id: run.id, stage: run.stage, status: run.status, jobId: run.job_id, createdAt: run.created_at, providerSubmittedAt: run.provider_submitted_at, lineageCompletedAt: run.lineage_completed_at },
    inputs: [...inputs, ...parameters, ...verificationParameters],
    audioVerification,
    providerContract,
    lineage: {
      immutable: Boolean(run.provider_submitted_at),
      planned,
      sent,
      postProcess,
      comparison,
      checksums: {
        prompt: run.prompt_checksum,
        references: safeJsonArray(run.reference_checksums),
        audioSource: run.audio_source_checksum,
        providerOutput: run.provider_output_checksum,
        finalOutput: run.output_checksum,
      },
    },
  }
})

function buildPlannedEntries(snapshot: Record<string, any>) {
  const entries: any[] = []
  if (snapshot.prompt?.id) entries.push({ kind: 'prompt', id: snapshot.prompt.id, label: 'Prompt video', checksum: snapshot.prompt.sha256, usage: snapshot.prompt.usage })
  for (const reference of Array.isArray(snapshot.references) ? snapshot.references : []) {
    entries.push({ kind: 'reference', id: reference.id, label: reference.filename || 'Referensi visual', checksum: reference.sha256, usage: reference.usage })
  }
  if (snapshot.audio?.id) entries.push({ kind: 'audio', id: snapshot.audio.id, label: snapshot.audio.filename || 'Audio fitted', checksum: snapshot.audio.sha256, usage: snapshot.audio.usage })
  return entries
}

function buildSentEntries(actualUsage: Record<string, any>) {
  const entries: any[] = []
  if (actualUsage.prompt?.sent) entries.push({ kind: 'prompt', id: actualUsage.prompt.id, label: 'Prompt dikirim provider', checksum: actualUsage.prompt.sha256 })
  for (const reference of Array.isArray(actualUsage.references?.assets) ? actualUsage.references.assets : []) {
    entries.push({ kind: 'reference', id: reference.id, label: 'Referensi dikirim provider', checksum: reference.sha256 })
  }
  if (actualUsage.audio?.sent && actualUsage.audio.id) entries.push({ kind: 'audio', id: actualUsage.audio.id, label: 'Audio dikirim provider', checksum: actualUsage.audio.sha256 })
  return entries
}

async function addRecord(target: Array<{ kind: string; id?: string; label: string }>, kind: string, rawId: unknown, table: 'assets'|'scenes'|'prompt_records', labelColumn: 'filename'|'concept'|'template_key', projectId: string) {
  const id = typeof rawId === 'string' ? rawId : ''
  if (!id || id.length > 100) return
  const result = await query(`SELECT id, ${labelColumn} AS label FROM ${table} WHERE id = ? AND project_id = ?`, [id, projectId])
  const record = result.rows[0] as any
  target.push({ kind, id, label: record?.label || `ID ${id.slice(0, 8)}…` })
}
function safeJson(value: unknown): Record<string, any> { try { const parsed=JSON.parse(String(value||'{}')); return parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:{} } catch { return {} } }
function safeJsonArray(value: unknown): any[] { try { const parsed=JSON.parse(String(value||'[]')); return Array.isArray(parsed)?parsed:[] } catch { return [] } }
