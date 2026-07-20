<template>
  <div class="reference-studio">
    <div class="studio-header">
      <h2>{{ title }}</h2>
      <div class="actions">
        <button class="btn-secondary" @click="selectAll">Pilih Semua</button>
        <button class="btn-secondary" @click="clearSelection">Kosongkan</button>
        <button
          class="btn-primary"
          :disabled="!stageAllowed || selectedRefs.length === 0 || generatingPrompt"
          @click="generatePrompt"
        >
          {{ generatingPrompt ? 'Sedang membuat...' : 'Buat Prompt' }}
        </button>
      </div>
    </div>

    <!-- Reference Selection -->
    <div class="references-section">
      <div class="source-choice"><strong>Pilih jalur identitas</strong><p>Gunakan foto sendiri, pilih aset yang sudah ada di pustaka, atau buat lembar identitas dengan AI dan review manual.</p></div>
      <div class="library-source-row">
        <div><strong>Gunakan aset lama</strong><small>Aset akan disalin secara aman ke proyek aktif.</small></div>
        <AssetLibraryPicker :project-id="projectId" :type="assetType" accept="image/*" @selected="handleLibrarySelected" />
      </div>
      <h3>Referensi ({{ selectedRefs.length }}/{{ references.length }} dipilih)</h3>
      <div v-if="recommendedRefs.length" class="recommendation"><div><strong>Rekomendasi</strong><p>{{ recommendedRefs.map(ref => ref.filename).join(', ') }}</p><small>Belum dipilih otomatis · berdasarkan aset terbaru untuk {{ title.toLowerCase() }}.</small></div><button class="btn-secondary" :disabled="recommendationApplied" @click="applyRecommendation">{{ recommendationApplied ? 'Sudah digunakan' : 'Gunakan rekomendasi' }}</button></div>
      <div class="references-grid">
        <div v-for="ref in references" :key="ref.id" class="reference-option">
          <MediaCard :asset="ref" :selectable="true" :selected="selectedRefs.includes(ref.id)" @select="toggleSelection(ref.id)" />
          <button class="use-upload" :class="{ active: ref.is_active }" :disabled="activatingAssetId === ref.id || ref.is_active" @click="useUploadedPhoto(ref)">{{ ref.is_active ? 'Foto aktif' : activatingAssetId === ref.id ? 'Mengaktifkan...' : 'Gunakan foto ini' }}</button>
        </div>
      </div>
      <div v-if="references.length === 0" class="empty-state">
        <p>Belum ada referensi {{ title.toLowerCase() }}. Unggah referensi dari halaman Project Aktif.</p>
      </div>
      <p v-if="selectionMessage" class="empty-state">{{ selectionMessage }}</p>
    </div>

    <!-- Generated Prompt -->
    <div v-if="latestPrompt" class="prompt-section">
      <h3>Prompt Hasil Generasi</h3>
      <div class="prompt-content">
        <pre>{{ latestPrompt.output_text }}</pre>
      </div>
      <AdvancedDetails :entries="[{ label: 'Model', value: latestPrompt.model }, { label: 'Provider', value: latestPrompt.provider }]" />
      <button
        class="btn-primary"
        :disabled="!stageAllowed || generatingImage"
        @click="generateImage"
        :aria-busy="generatingImage"
      >
        <span v-if="generatingImage" class="spinner" aria-hidden="true" />
        {{ generatingImage ? `Membuat gambar… ${imageWaitSeconds} dtk` : 'Buat Gambar' }}
      </button>
      <div v-if="generatingImage" class="generation-progress" role="status" aria-live="polite">
        <span>Gambar sedang diproses oleh AI. Proses ini dapat memerlukan beberapa menit.</span>
        <span>Jangan tutup halaman atau klik ulang.</span>
      </div>
      <CreativeEditor :project-id="projectId" :stage="type" :source-prompt="latestPrompt" @saved="activeCreativeVersion = $event" @generate="generateFromVersion" />
    </div>

    <!-- Generated Image -->
    <div v-if="latestImage" class="image-section">
      <h3>Lembar Identitas {{ title }}</h3>
      <div class="image-preview">
        <img :src="latestImage.url" :alt="latestImage.filename" />
      </div>
      <div class="image-actions">
        <button class="btn-secondary" :disabled="!stageAllowed || generatingImage" @click="generateImage">↻ {{ generatingImage ? 'Sedang membuat…' : 'Buat Ulang' }}</button>
      </div>
      <ReviewPanel v-if="latestImageJobId" :job-id="latestImageJobId" :project-id="projectId" output-type="identity" />
      <div class="image-meta">
        <span>Nama file: {{ latestImage.filename }}</span>
        <span>Ukuran: {{ formatSize(latestImage.size) }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'

const props = defineProps<{
  type: 'character' | 'product' | 'environment'
  projectId: string
}>()
const projectRef = computed(() => props.projectId)
const { allowed: stageAllowed } = usePipelineGate(projectRef, 'identity')

const title = computed(() => {
  const titles: Record<string, string> = {
    character: 'Karakter',
    product: 'Produk',
    environment: 'Lingkungan',
  }
  return titles[props.type] || props.type
})

const references = ref<any[]>([])
const selectedRefs = ref<string[]>([])
const assetType = computed<'actor' | 'product' | 'place'>(() => ({
  character: 'actor',
  product: 'product',
  environment: 'place',
})[props.type] as 'actor' | 'product' | 'place')
const recommendedRefs = computed(() => references.value.slice(0, 3))
const recommendationApplied = computed(() => recommendedRefs.value.length > 0 && recommendedRefs.value.every(ref => selectedRefs.value.includes(ref.id)))
const latestPrompt = ref<any>(null)
const latestImage = ref<any>(null)
const generatingPrompt = ref(false)
const generatingImage = ref(false)
const imageWaitSeconds = ref(0)
let imageWaitTimer: ReturnType<typeof setInterval> | null = null
const activeCreativeVersion = ref<any>(null)
const latestImageJobId = ref('')
const selectionMessage = ref('')
const activatingAssetId = ref('')
const { trackJob } = useJobTracker()

async function fetchReferences() {
  try {
    const data = await $fetch<any[]>(`/api/assets?projectId=${props.projectId}&type=${assetType.value}&activeStage=${props.type}`)
    references.value = data
    const variationKey = localStorage.getItem('clipcraft_selected_variation') || 'default'
    const saved = await $fetch<any>(`/api/variation-selections?projectId=${props.projectId}&variationKey=${variationKey}&stage=${props.type}`)
    selectedRefs.value = saved.assetIds.filter((id: string) => data.some((asset: any) => asset.id === id))
  } catch (e) {
    console.error('Failed to fetch references:', e)
  }
}

async function fetchLatestPrompt() {
  try {
    const data = await $fetch<any[]>(`/api/prompt-records?projectId=${props.projectId}&activeStage=${props.type}`)
    const templateKey = `${props.type}_sheet_prompt_v1`
    const prompts = data.filter(p => p.template_key === templateKey)
    if (prompts.length > 0) {
      latestPrompt.value = prompts.find(prompt => prompt.is_active) || prompts[0]
    }
  } catch (e) {
    console.error('Failed to fetch prompts:', e)
  }
}

async function toggleSelection(id: string) {
  if (selectedRefs.value.length && !window.confirm('Mengubah referensi akan mereset approval downstream. Lanjutkan?')) return
  const index = selectedRefs.value.indexOf(id)
  if (index === -1) {
    selectedRefs.value.push(id)
  } else {
    selectedRefs.value.splice(index, 1)
  }
  await persistSelection()
}

async function selectAll() {
  if (selectedRefs.value.length && !window.confirm('Mengubah referensi akan mereset approval downstream. Lanjutkan?')) return
  selectedRefs.value = references.value.map(r => r.id)
  await persistSelection()
}

async function clearSelection() {
  if (selectedRefs.value.length && !window.confirm('Menghapus pilihan akan mereset approval downstream. Lanjutkan?')) return
  selectedRefs.value = []
  await persistSelection()
}

async function fetchLatestImage() {
  try {
    const assets = await $fetch<any[]>(`/api/assets?projectId=${props.projectId}&type=generated`)
    const image = assets.find((asset) => {
      try {
        const metadata = typeof asset.metadata === 'string' ? JSON.parse(asset.metadata) : asset.metadata
        return metadata?.imageType === props.type
      } catch {
        return false
      }
    })

    latestImage.value = image || null
    latestImageJobId.value = ''
    if (image) {
      const jobs = await $fetch<any[]>(`/api/jobs?projectId=${props.projectId}`)
      latestImageJobId.value = jobs.find(job => job.result_asset_id === image.id)?.id || ''
    }
  } catch (e) {
    console.error('Failed to fetch latest generated image:', e)
  }
}

async function applyRecommendation(){if(selectedRefs.value.length&&!window.confirm('Menggunakan rekomendasi akan mereset approval downstream. Lanjutkan?'))return;selectedRefs.value=[...new Set([...selectedRefs.value,...recommendedRefs.value.map(ref=>ref.id)])];await persistSelection()}

async function handleLibrarySelected(asset:any){
  references.value=[asset,...references.value.filter(ref=>ref.id!==asset.id)]
  selectedRefs.value=[asset.id]
  await persistSelection()
  selectionMessage.value=`${asset.filename} disalin dari pustaka dan dipilih sebagai referensi.`
}

async function persistSelection() { const variationKey=localStorage.getItem('clipcraft_selected_variation')||'default';const result:any=await $fetch('/api/variation-selections',{method:'POST',body:{projectId:props.projectId,variationKey,stage:props.type,assetIds:selectedRefs.value}});selectionMessage.value=result.invalidated?.length?`Approval di-reset: ${result.invalidated.join(', ')}`:'' }

async function useUploadedPhoto(asset:any){
  if(activatingAssetId.value||asset.is_active)return
  if(!window.confirm(`Gunakan ${asset.filename} sebagai ${title.value.toLowerCase()} aktif? Tahap setelahnya akan di-reset bila sumber berubah.`))return
  activatingAssetId.value=asset.id
  try{
    selectedRefs.value=[asset.id]
    await persistSelection()
    await $fetch(`/api/assets/${asset.id}/activate`,{method:'POST',body:{projectId:props.projectId,stage:props.type}})
    references.value=references.value.map(ref=>({...ref,is_active:ref.id===asset.id}))
    selectionMessage.value=`${asset.filename} aktif dan disetujui otomatis. Anda dapat langsung melanjutkan ke tahap berikutnya.`
  }catch(e:any){alert('Gagal menggunakan foto: '+(e.data?.message||e.message))}
  finally{activatingAssetId.value=''}
}

async function generatePrompt() {
  generatingPrompt.value = true
  try {
    // Build references context
    const refs: Record<string, string> = {}
    for (const refId of selectedRefs.value) {
      const ref = references.value.find(r => r.id === refId)
      if (ref) {
        refs[ref.filename] = 'Attached reference image; inspect the visual attachment directly.'
      }
    }

    const result = await $fetch<any>('/api/prompts/' + props.type, {
      method: 'POST',
      body: {
        projectId: props.projectId,
        references: refs,
        referenceIds: selectedRefs.value,
        userInput: activeCreativeVersion.value?.fields?.prompt || undefined,
        creativeVersionId: activeCreativeVersion.value?.id,
      },
    })

    trackJob(result.jobId, {
      timeout: 3 * 60 * 1000,
      completed: async () => {
        try {
          await fetchLatestPrompt()
        } finally {
          generatingPrompt.value = false
        }
      },
      failed: () => { generatingPrompt.value = false },
    })
  } catch (e: any) {
    generatingPrompt.value = false
    alert('Gagal membuat prompt: ' + e.message)
  }
}

async function generateImage() {
  if (generatingImage.value) return
  if (!latestPrompt.value) {
    alert('Buat prompt terlebih dahulu')
    return
  }

  generatingImage.value = true
  imageWaitSeconds.value = 0
  imageWaitTimer = setInterval(() => { imageWaitSeconds.value += 1 }, 1000)
  const finishImageGeneration = () => {
    generatingImage.value = false
    if (imageWaitTimer) clearInterval(imageWaitTimer)
    imageWaitTimer = null
  }
  try {
    const result = await $fetch<any>('/api/generate/image', {
      method: 'POST',
      body: {
        projectId: props.projectId,
        imageType: props.type,
        promptRecordId: latestPrompt.value.id,
        referenceAssetIds: selectedRefs.value,
      },
    })
    latestImageJobId.value = result.jobId

    trackJob(result.jobId,{
      completed:async(job)=>{try{if(job.result_asset_id)latestImage.value=await $fetch<any>(`/api/assets/${job.result_asset_id}`)}finally{finishImageGeneration()}},
      failed:()=>finishImageGeneration(),
    })
  } catch (e: any) {
    alert('Gagal membuat gambar: ' + e.message)
    finishImageGeneration()
  }
}

async function pollJob(jobId: string) {
  const maxAttempts = 60
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise(resolve => setTimeout(resolve, 5000))

    const job = await $fetch<any>(`/api/jobs/${jobId}`)

    if (job.status === 'needs_review' || job.status === 'completed') {
      // Fetch the generated asset
      if (job.result_asset_id) {
        const asset = await $fetch<any>(`/api/assets/${job.result_asset_id}`)
        latestImage.value = asset
      }
      return
    }

    if (job.status === 'failed') {
      throw new Error(job.last_error || 'Job failed')
    }
  }
  throw new Error('Job timeout')
}

async function approve() {
  if (!latestImage.value) return
  // Find the job that created this image
  try {
    const jobs = await $fetch<any[]>(`/api/jobs?projectId=${props.projectId}`)
    const imageJob = jobs.find(j => j.result_asset_id === latestImage.value.id)
    if (imageJob) {
      await $fetch(`/api/reviews/${imageJob.id}/approve`, { method: 'POST', body: { projectId: props.projectId } })
      alert('Gambar disetujui!')
    }
  } catch (e: any) {
    alert('Gagal menyetujui: ' + e.message)
  }
}

async function reject() {
  if (!latestImage.value) return
  try {
    const jobs = await $fetch<any[]>(`/api/jobs?projectId=${props.projectId}`)
    const imageJob = jobs.find(j => j.result_asset_id === latestImage.value.id)
    if (imageJob) {
      await $fetch(`/api/reviews/${imageJob.id}/reject`, { method: 'POST', body: { projectId: props.projectId } })
      alert('Gambar ditolak')
    }
  } catch (e: any) {
    alert('Gagal menolak: ' + e.message)
  }
}

function formatSize(bytes: number): string {
  if (!bytes) return ''
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

async function generateFromVersion(version:any){activeCreativeVersion.value=version;await generatePrompt()}

onMounted(() => {
  fetchReferences()
  fetchLatestPrompt()
  fetchLatestImage()
})
</script>

<style scoped>
.library-source-row{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;margin:.85rem 0;padding:.75rem;border:1px solid #bfdbfe;border-radius:8px;background:#f8fbff}.library-source-row>div:first-child{display:flex;flex-direction:column;gap:.2rem}.library-source-row strong{font-size:.82rem}.library-source-row small{color:#64748b;font-size:.72rem}.library-source-row :deep(.library-picker){min-width:190px}@media(max-width:620px){.library-source-row{flex-direction:column}.library-source-row :deep(.library-picker){width:100%;min-width:0}}

.reference-studio {
  max-width: 100%;
}

.studio-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.5rem;
}

.studio-header h2 {
  margin: 0;
}

.actions {
  display: flex;
  gap: 0.5rem;
}

.references-section,
.prompt-section,
.image-section {
  margin-bottom: 2rem;
  padding: 1rem;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
}

.references-section h3,
.prompt-section h3,
.image-section h3 {
  margin: 0 0 1rem;
  font-size: 1rem;
}

.references-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 0.75rem;
}

.empty-state {
  text-align: center;
  padding: 2rem;
  color: #888;
}

.prompt-content {
  background: #f5f5f5;
  padding: 1rem;
  border-radius: 6px;
  margin-bottom: 1rem;
  max-height: 200px;
  overflow-y: auto;
}

.prompt-content pre {
  margin: 0;
  white-space: pre-wrap;
  font-size: 0.8125rem;
}

.prompt-meta {
  display: flex;
  gap: 1rem;
  font-size: 0.75rem;
  color: #888;
  margin-bottom: 1rem;
}

.image-preview {
  margin-bottom: 1rem;
}

.image-preview img {
  max-width: 100%;
  max-height: 400px;
  border-radius: 6px;
}

.image-actions {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.source-choice{margin-bottom:1rem;padding:.8rem;border:1px solid #bfdbfe;border-radius:7px;background:#eff6ff}.source-choice p{margin:.25rem 0 0;color:#475569;font-size:.8rem}.reference-option{display:grid;gap:.45rem;align-content:start}.use-upload{width:100%;padding:.5rem;border:1px solid var(--color-primary);border-radius:6px;background:#fff;color:var(--color-primary-hover);font-weight:600;cursor:pointer}.use-upload.active{border-color:#16a34a;background:#dcfce7;color:#166534}.use-upload:disabled{cursor:default;opacity:.75}
.recommendation{display:flex;justify-content:space-between;align-items:center;gap:1rem;margin-bottom:1rem;padding:.75rem;border:1px solid #bfdbfe;border-radius:7px;background:#eff6ff}.recommendation p{margin:.2rem 0;font-size:.8rem}.recommendation small{color:#475569}

@media(max-width:700px){.studio-header{align-items:flex-start;flex-direction:column}.actions{flex-wrap:wrap}.references-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}

.image-meta {
  display: flex;
  gap: 1rem;
  font-size: 0.75rem;
  color: #888;
}

.btn-primary {
  background: var(--color-primary);
  color: #fff;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.875rem;
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.spinner{display:inline-block;width:.8rem;height:.8rem;margin-right:.4rem;border:2px solid rgba(255,255,255,.45);border-top-color:#fff;border-radius:50%;vertical-align:-.1rem;animation:spin .8s linear infinite}.generation-progress{display:flex;flex-direction:column;gap:.2rem;margin-top:.75rem;padding:.75rem;border:1px solid #93c5fd;border-radius:6px;background:#eff6ff;color:#1e3a8a;font-size:.8rem}.generation-progress span:last-child{font-size:.72rem;color:#475569}@keyframes spin{to{transform:rotate(360deg)}}

.btn-secondary {
  background: #f5f5f5;
  color: #333;
  border: 1px solid #ddd;
  padding: 0.5rem 1rem;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.875rem;
}

.btn-success {
  background: #4caf50;
  color: #fff;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.875rem;
}

.btn-danger {
  background: #f44336;
  color: #fff;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.875rem;
}
</style>
