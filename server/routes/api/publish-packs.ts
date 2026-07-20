import { randomUUID } from 'crypto'
import { mkdirSync, writeFileSync } from 'fs'
import { join } from 'path'
import { z } from 'zod'

const PublishPackSchema = z.object({
  projectId: z.string().min(1), variationId: z.string().optional(), videoAssetId: z.string().min(1),
  preset: z.enum(['9:16', '1:1', '16:9']), subtitle: z.string().max(8000), caption: z.string().max(5000),
  cta: z.string().max(1000), logoAssetId: z.string().optional(), coverAssetId: z.string().optional(),
  endCardText: z.string().max(1000).optional(), burnSubtitles: z.boolean().default(false), burnCallouts: z.boolean().default(false),
  subtitleCues: z.array(z.object({ id: z.string().min(1).max(80), startMs: z.number().int().min(0), endMs: z.number().int().positive(), text: z.string().min(1).max(160) })).max(200).optional(),
  subtitleTimingSource: z.enum(['audio_aligned', 'user_edited', 'estimated_project_duration']).optional(),
  campaignMetadata: z.record(z.string().max(80), z.union([z.string().max(2000), z.array(z.string().max(200)).max(10), z.null()])).refine(value => Object.keys(value).length <= 20, 'Terlalu banyak metadata kampanye').optional(),
})

export default defineEventHandler(async (event) => {
  if (getMethod(event) === 'GET') {
    const projectId = String(getQuery(event).projectId || '')
    const result = await query('SELECT * FROM publish_packs WHERE project_id=? AND invalidated_at IS NULL ORDER BY created_at DESC', [projectId])
    return result.rows.map((row: any) => ({ ...row, config: JSON.parse(String(row.config)), artifacts: JSON.parse(String(row.artifacts)) }))
  }

  const parsed = PublishPackSchema.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, message: `Invalid publish pack: ${parsed.error.issues.map(issue => issue.message).join(', ')}` })
  const p = parsed.data
  await requireActiveStages(p.projectId, ['video'])
  const active = await query("SELECT version_id FROM active_stage_versions WHERE project_id=? AND stage='video'", [p.projectId])
  if (String((active.rows[0] as any)?.version_id || '') !== p.videoAssetId) throw createError({ statusCode: 409, message: 'Pilih video aktif yang sudah disetujui' })
  const video = await query("SELECT id,path,metadata FROM assets WHERE id=? AND project_id=? AND type='video'", [p.videoAssetId, p.projectId])
  if (!video.rows.length) throw createError({ statusCode: 400, message: 'Approved video does not belong to project' })
  const project = await query('SELECT duration FROM projects WHERE id=?', [p.projectId])
  let videoMetadata: any = {}; try { videoMetadata = JSON.parse(String((video.rows[0] as any).metadata || '{}')) } catch {}
  const duration = Number(videoMetadata.duration || (project.rows[0] as any)?.duration || 0)
  let cues = normalizeSubtitleCues(p.subtitleCues)
  let timingSource = p.subtitleTimingSource || (cues.length ? 'user_edited' : 'estimated_project_duration')
  if (!cues.length && p.subtitle.trim()) {
    try { const prepared = prepareEstimatedSubtitleCues(p.subtitle, duration); cues = prepared.cues; timingSource = prepared.timingSource } catch (error: any) { throw createError({ statusCode: 422, message: error.message }) }
  }
  const subtitleIssues = validateSubtitleCues(cues, duration, { burnSubtitles: p.burnSubtitles, cta: p.cta })
  if (subtitleIssues.length) throw createError({ statusCode: 422, data: { code: 'SUBTITLE_INVALID', issues: subtitleIssues }, message: subtitleIssues.map(issue => issue.message).join(' ') })
  for (const id of [p.logoAssetId, p.coverAssetId].filter(Boolean)) {
    const asset = await query("SELECT id FROM assets WHERE id=? AND project_id=? AND mime LIKE 'image/%'", [id, p.projectId])
    if (!asset.rows.length) throw createError({ statusCode: 400, message: 'Brand asset does not belong to project' })
  }

  const identity = await query(`SELECT p.name AS project_name, cv.name AS variation_name FROM projects p LEFT JOIN campaign_variations cv ON cv.id=? AND cv.project_id=p.id WHERE p.id=?`, [p.variationId || null, p.projectId])
  const packId = randomUUID()
  const directory = join(process.cwd(), 'storage', 'media', p.projectId, 'publish', packId)
  mkdirSync(directory, { recursive: true })
  const base = publishBaseName((identity.rows[0] as any)?.project_name, (identity.rows[0] as any)?.variation_name, p.preset, packId)
  const artifacts: any[] = []
  const subtitleJson = JSON.stringify({ version: 1, timingSource, duration, cues }, null, 2)
  for (const file of [
    { name: `${base}.ass`, content: toAss(cues, p.preset), mime: 'text/x-ssa' },
    { name: `${base}.srt`, content: toSrt(cues), mime: 'application/x-subrip' },
    { name: `${base}.vtt`, content: toWebVtt(cues), mime: 'text/vtt' },
    { name: `${base}_subtitles.json`, content: subtitleJson, mime: 'application/json' },
    { name: `${base}_caption.txt`, content: p.caption, mime: 'text/plain' },
    { name: `${base}_campaign.json`, content: JSON.stringify(p.campaignMetadata || {}, null, 2), mime: 'application/json' },
  ]) {
    writeFileSync(join(directory, file.name), file.content, 'utf8')
    artifacts.push({ filename: file.name, mime: file.mime, url: `/api/media/${p.projectId}/publish/${packId}/${file.name}` })
  }
  const normalizedConfig = { ...p, subtitleCues: cues, subtitleTimingSource: timingSource, duration }
  const manifest = { projectId: p.projectId, variationId: p.variationId || null, videoAssetId: p.videoAssetId, preset: p.preset, cta: p.cta, campaignMetadata: p.campaignMetadata || {}, logoAssetId: p.logoAssetId || null, coverAssetId: p.coverAssetId || null, endCardText: p.endCardText || null, burnSubtitlesRequested: p.burnSubtitles, calloutOverlaysRequested: p.burnCallouts, subtitleTimingSource: timingSource, subtitleCueCount: cues.length, renderStatus: 'queued', sourceVideoUrl: `/api/media/${String((video.rows[0] as any).path)}`, artifacts }
  const manifestName = `${base}_manifest.json`
  writeFileSync(join(directory, manifestName), JSON.stringify(manifest, null, 2), 'utf8')
  artifacts.push({ filename: manifestName, mime: 'application/json', url: `/api/media/${p.projectId}/publish/${packId}/${manifestName}` })
  await query("INSERT INTO publish_packs(id,project_id,variation_id,video_asset_id,preset,config,artifacts,created_at) VALUES(?,?,?,?,?,?,?,datetime('now'))", [packId, p.projectId, p.variationId || null, p.videoAssetId, p.preset, JSON.stringify(normalizedConfig), JSON.stringify(artifacts)])
  const renderJob = await createJob({ projectId: p.projectId, kind: 'publish_render', payload: { packId } })
  return { id: packId, artifacts, manifest, renderJobId: renderJob.id }
})
