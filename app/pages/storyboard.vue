<template>
  <div class="storyboard-page">
    <header class="page-header">
      <div><p class="eyebrow">STORYBOARD</p><h1>Lihat rencana visual video Anda</h1><p>AI memakai konsep aktif dan aset Project secara otomatis.</p></div>
      <button class="btn-primary" :disabled="!stageAllowed || generating" @click="createStoryboard">{{ generating ? statusText : latestImage ? 'Buat versi baru' : 'Buat Storyboard' }}</button>
    </header>

    <p v-if="!selectedScene" class="notice">Buat konsep video terlebih dahulu. Setelah itu, storyboard dapat dibuat tanpa pengisian tambahan.</p>
    <section v-else class="scene-summary"><span>Konsep aktif</span><strong>{{ selectedScene.concept }}</strong><small>Format storyboard: {{ aspectRatio }} ({{ aspectRatioLabel }})</small></section>

    <section v-if="latestImage" class="result-card">
      <h2>Storyboard Anda</h2>
      <p v-if="latestImagePendingReview" class="review-state">Versi terbaru menunggu review</p>
      <img :src="latestImage.url" alt="Storyboard video" />
      <ReviewPanel v-if="latestImageJobId" :job-id="latestImageJobId" :project-id="projectId" output-type="storyboard" />
    </section>
    <ContextualEmptyState v-else-if="selectedScene" title="Storyboard siap dibuat" description="Klik satu tombol. AI akan menyusun prompt visual dan membuat gambarnya secara otomatis." />

    <details v-if="selectedScene" class="advanced">
      <summary>Pengaturan lanjutan</summary>
      <p class="advanced-note">Bagian ini opsional dan hanya diperlukan jika Anda ingin mengatur referensi atau mengubah instruksi teknis AI.</p>
      <GenerationReferences :project-id="projectId" stage="storyboard" @change="selectedReferenceIds=$event" />
      <div v-if="latestPrompt" class="prompt-preview"><h3>Instruksi AI</h3><pre>{{ latestPrompt.output_text }}</pre><AdvancedDetails :entries="[{ label: 'Model', value: latestPrompt.model }, { label: 'Provider', value: latestPrompt.provider }]" /><CreativeEditor :project-id="projectId" stage="storyboard" :source-prompt="latestPrompt" @saved="activeCreativeVersion=$event" @generate="generateFromVersion" /></div>
    </details>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
const projectId=ref(''),selectedScene=ref<any>(null),latestPrompt=ref<any>(null),latestImage=ref<any>(null),activeCreativeVersion=ref<any>(null),latestImageJobId=ref(''),latestImagePendingReview=ref(false),selectedReferenceIds=ref<string[]>([])
const aspectRatio=ref<'9:16'|'16:9'|'1:1'>('9:16')
const aspectRatioLabel=computed(()=>aspectRatio.value==='9:16'?'Vertikal':aspectRatio.value==='16:9'?'Horizontal':'Persegi')
const generatingPrompt=ref(false),generatingImage=ref(false),statusText=ref('Menyiapkan storyboard…')
const generating=computed(()=>generatingPrompt.value||generatingImage.value)
const {allowed:stageAllowed}=usePipelineGate(projectId,'storyboard');const {trackJob}=useJobTracker()
async function fetchScenes(){if(!projectId.value)return;const data=await $fetch<any[]>(`/api/scenes?projectId=${projectId.value}`);selectedScene.value=data.find(scene=>scene.selected)||null}
async function loadProject(){if(!projectId.value)return;const project=await $fetch<any>(`/api/projects/${projectId.value}`);const platforms=safeJsonParse(project.platforms,[]).map((item:any)=>String(item).toLowerCase());aspectRatio.value=platforms.some((item:string)=>/tiktok|reels|shorts/.test(item))?'9:16':platforms.some((item:string)=>item==='youtube')?'16:9':'9:16'}
async function fetchLatestPrompt(preferredPromptId=''){if(!projectId.value)return;const data=await $fetch<any[]>(`/api/prompt-records?projectId=${projectId.value}&activeStage=storyboard`);const prompts=data.filter(prompt=>prompt.template_key==='storyboard_prompt_v1');latestPrompt.value=(preferredPromptId&&prompts.find(prompt=>prompt.id===preferredPromptId))||prompts.find(prompt=>prompt.is_active)||prompts[0]||null}
async function fetchLatestImage(){
  if(!projectId.value)return
  const assets=await $fetch<any[]>(`/api/assets?projectId=${projectId.value}&type=generated&activeStage=storyboard`)
  const images=assets.filter(asset=>safeJsonParse(asset.metadata,{}).imageType==='storyboard')
  const jobs=await $fetch<any[]>(`/api/jobs?projectId=${projectId.value}`)
  const storyboardJobs=jobs.filter(job=>job.kind==='image'&&safeJsonParse(job.payload,{}).imageType==='storyboard'&&job.result_asset_id)
  const newestJob=storyboardJobs[0]
  const reviewCandidate=newestJob?.status==='needs_review'?images.find(asset=>asset.id===newestJob.result_asset_id):null
  latestImage.value=reviewCandidate||images.find(asset=>asset.is_active)||images[0]||null
  const displayedJob=storyboardJobs.find(job=>job.result_asset_id===latestImage.value?.id)
  latestImageJobId.value=displayedJob?.id||''
  latestImagePendingReview.value=displayedJob?.status==='needs_review'
  const metadata=safeJsonParse(latestImage.value?.metadata,{})
  await fetchLatestPrompt(String(metadata.promptRecordId||''))
}
async function createStoryboard(){if(!selectedScene.value)return;generatingPrompt.value=true;statusText.value='Menyusun rencana visual…';try{const result=await $fetch<any>('/api/prompts/storyboard',{method:'POST',body:{projectId:projectId.value,userInput:activeCreativeVersion.value?.fields?.prompt||`Buat storyboard dari konsep aktif berikut.\nKonsep: ${selectedScene.value.concept}\nDialog: ${selectedScene.value.dialogue}\nAlur: ${JSON.stringify(selectedScene.value.timeline)}`,creativeVersionId:activeCreativeVersion.value?.id}});trackJob(result.jobId,{completed:async(job)=>{generatingPrompt.value=false;const metadata=safeJsonParse(job.metadata,{});await fetchLatestPrompt(String(metadata.promptRecordId||''));await generateStoryboardImage()}})}catch(e:any){generatingPrompt.value=false;alert('Gagal membuat storyboard: '+(e.data?.message||e.message))}}
async function generateStoryboardImage(){if(!latestPrompt.value)return;generatingImage.value=true;statusText.value='Membuat gambar storyboard…';try{const result=await $fetch<any>('/api/generate/image',{method:'POST',body:{projectId:projectId.value,imageType:'storyboard',promptRecordId:latestPrompt.value.id,referenceAssetIds:selectedReferenceIds.value,aspectRatio:aspectRatio.value}});latestImageJobId.value=result.jobId;trackJob(result.jobId,{completed:async(job)=>{generatingImage.value=false;if(job.result_asset_id)latestImage.value=await $fetch<any>(`/api/assets/${job.result_asset_id}`);else await fetchLatestImage()}})}catch(e:any){generatingImage.value=false;alert('Gagal membuat gambar storyboard: '+(e.data?.message||e.message))}}
async function generateFromVersion(version:any){activeCreativeVersion.value=version;await createStoryboard()}
function safeJsonParse(value:any,fallback:any){if(!value)return fallback;if(typeof value==='object')return value;try{return JSON.parse(String(value))}catch{return fallback}}
onMounted(async()=>{projectId.value=localStorage.getItem('clipcraft_selected_project')||'';await loadProject();await Promise.all([fetchScenes(),fetchLatestImage()])})
</script>

<style scoped>
.storyboard-page{max-width:900px}.page-header{display:flex;justify-content:space-between;align-items:flex-start;gap:2rem;margin-bottom:1.5rem}.eyebrow{margin:0;color:var(--color-primary);font-size:.72rem;font-weight:700}.page-header h1{margin:.3rem 0}.page-header p:last-child{margin:0;color:#666}.btn-primary{background:var(--color-primary);color:#fff;border:0;padding:.7rem 1rem;border-radius:7px;cursor:pointer;font:inherit}.btn-primary:disabled{opacity:.5}.notice,.scene-summary{padding:1rem;border-radius:8px;background:#f5f5f5;margin-bottom:1rem}.scene-summary{display:grid;gap:.3rem}.scene-summary span{font-size:.72rem;color:#666;text-transform:uppercase}.result-card{background:#fff;border:1px solid #ddd;border-radius:10px;padding:1rem}.result-card h2{margin-top:0}.review-state{color:#9a3412;background:var(--color-warning-bg);border:1px solid #fdba74;border-radius:6px;padding:.55rem .7rem;font-size:.85rem}.result-card img{display:block;max-width:100%;max-height:600px;margin:auto;border-radius:7px}.advanced{margin-top:1.5rem;border:1px solid #ddd;border-radius:8px;padding:1rem}.advanced summary{cursor:pointer;font-weight:600}.advanced-note{color:#666;font-size:.85rem}.prompt-preview{margin-top:1rem}.prompt-preview pre{white-space:pre-wrap;max-height:240px;overflow:auto;background:#f5f5f5;padding:1rem;border-radius:7px;font-size:.78rem}@media(max-width:700px){.page-header{flex-direction:column}.page-header .btn-primary{width:100%}}
</style>
