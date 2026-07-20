import { z } from 'zod'

const Schema = z.object({ projectId:z.string().min(1), variationKey:z.string().max(100).default('default'), stage:z.string().min(1).max(50), assetIds:z.array(z.string()).max(20) })
const ALLOWED_TYPES: Record<string, string[]> = { character:['actor'], product:['product'], environment:['place'], storyboard:['actor','product','place','generated'], video:['actor','product','place','generated'] }
const INVALIDATES: Record<string, string[]> = { character:['character','scene','storyboard','audio','video','publish'], product:['product','scene','storyboard','audio','video','publish'], environment:['environment','scene','storyboard','audio','video','publish'], storyboard:['storyboard','audio','video','publish'], video:['video','publish'] }
export default defineEventHandler(async event => {
  if (getMethod(event)==='GET') {
    const { projectId, variationKey='default', stage }=getQuery(event)
    if(!projectId||!stage) throw createError({statusCode:400,message:'projectId and stage are required'})
    const result=await query('SELECT asset_ids FROM variation_selections WHERE project_id=? AND variation_key=? AND stage=?',[String(projectId),String(variationKey),String(stage)])
    return { assetIds: result.rows.length ? JSON.parse(String((result.rows[0] as any).asset_ids||'[]')) : [] }
  }
  const parsed=Schema.safeParse(await readBody(event)); if(!parsed.success) throw createError({statusCode:400,message:'Invalid selection'})
  const p=parsed.data; await ensureProject(p.projectId)
  if (p.stage === 'video') throw createError({ statusCode: 409, message: 'Selection referensi video dikelola oleh resolver provider agar urutan dan capability tetap deterministik.' })
  if(p.assetIds.length){const marks=p.assetIds.map(()=>'?').join(',');const rows=await query(`SELECT id,type FROM assets WHERE project_id=? AND id IN (${marks})`,[p.projectId,...p.assetIds]);if(rows.rows.length!==p.assetIds.length)throw createError({statusCode:400,message:'Asset selection is outside project'});const allowed=ALLOWED_TYPES[p.stage];if(allowed&&rows.rows.some((row:any)=>!allowed.includes(String(row.type))))throw createError({statusCode:400,message:`Reference role is invalid for ${p.stage}`})}
  const previous=await query('SELECT asset_ids FROM variation_selections WHERE project_id=? AND variation_key=? AND stage=?',[p.projectId,p.variationKey,p.stage])
  const oldIds=previous.rows.length?JSON.parse(String((previous.rows[0] as any).asset_ids||'[]')):[]
  const changed=JSON.stringify([...oldIds].sort())!==JSON.stringify([...p.assetIds].sort())
  await query(`INSERT INTO variation_selections(project_id,variation_key,stage,asset_ids,updated_at) VALUES(?,?,?,?,datetime('now')) ON CONFLICT(project_id,variation_key,stage) DO UPDATE SET asset_ids=excluded.asset_ids,updated_at=datetime('now')`,[p.projectId,p.variationKey,p.stage,JSON.stringify(p.assetIds)])
  const invalidated=changed?(INVALIDATES[p.stage]||[]):[]
  if(invalidated.length){const marks=invalidated.map(()=>'?').join(',');await query(`DELETE FROM active_stage_versions WHERE project_id=? AND stage IN (${marks})`,[p.projectId,...invalidated])}
  return { success:true,changed,invalidated }
})
