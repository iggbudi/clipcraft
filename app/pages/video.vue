<template>
  <div class="video-page">
    <h1>Buat Video</h1>
    <p>ClipCraft memakai konsep, storyboard, dan audio yang sudah disetujui untuk membuat video final.</p>

    <section class="section">
      <section class="active-inputs" aria-labelledby="active-inputs-title">
        <div class="input-heading">
          <div><h2 id="active-inputs-title">Input Aktif</h2><p>Periksa bahan dan cara penggunaannya sebelum video dibuat.</p></div>
          <span class="readiness" :class="preflightReady ? 'ready' : 'blocked'">{{ preflightReady ? 'Siap dibuat' : 'Belum siap' }}</span>
        </div>

        <article class="input-row">
          <div><span>Scene</span><strong>{{ selectedScene?.concept || 'Scene aktif belum tersedia' }}</strong></div>
          <span class="usage-badge prompt-only">hanya untuk prompt</span>
        </article>

        <VideoGenerationReferences :project-id="projectId" :variation-key="variationKey" :model="videoModel" @change="handleReferenceChange" @resolved="handleReferenceResolved" />

        <article class="input-row audio-row">
          <div>
            <span>Audio fitted</span><strong>{{ fittedAudio?.filename || 'Audio fitted aktif belum tersedia' }}</strong>
            <small v-if="fittedAudio">Audio ini menjadi referensi naskah/pacing. Audio final menggunakan audio bawaan hasil generation video.</small>
          </div>
          <span class="usage-badge mux-after">audio final dari provider</span>
        </article>

        <div v-if="preflightProvider" class="provider-support" :class="preflightProvider.workflowSupported ? 'supported' : 'unsupported'" :role="preflightProvider.workflowSupported ? 'status' : 'alert'">
          <strong>{{ preflightProvider.workflowSupported ? 'Provider mendukung workflow aktif' : 'Provider tidak mendukung workflow aktif' }}</strong>
          <p>{{ preflightProvider.model }} · {{ preflightProvider.mode || 'mode tidak tersedia' }} · audio final bawaan provider</p>
          <ul v-if="!preflightProvider.workflowSupported"><li v-for="issue in preflightProvider.issues || []" :key="issue.key">{{ issue.message }}</li></ul>
        </div>

        <p v-if="preflightLoading" class="preflight-check checking" role="status">Memeriksa kelengkapan dan capability provider...</p>
        <div v-else-if="preflightIssues.length" class="preflight-check failed" role="alert">
          <strong>Video belum siap dibuat</strong>
          <ul><li v-for="issue in preflightIssues" :key="issue.key">{{ issue.message }}</li></ul>
        </div>
        <p v-else-if="preflightReady" class="preflight-check passed" role="status">Preflight lulus: input aktif, provider, reference, durasi, format, dan strategi audio sudah sesuai.</p>
      </section>

      <details class="advanced">
        <summary>Pengaturan lanjutan <span>Opsional</span></summary>
        <p>Atur model, durasi, format, dan resolusi sebelum menyiapkan prompt.</p>
        <div class="form-row">
          <div class="form-group"><label>Model video</label><select v-model="videoModel" class="select" :disabled="preparingPrompt || creatingVideo"><option value="grok-imagine/text-to-video">Grok Imagine</option><option value="bytedance/seedance-2">Seedance 2.0</option></select></div>
          <div class="form-group"><label>Durasi (detik)</label><input v-model.number="duration" type="number" min="5" max="60" :disabled="preparingPrompt || creatingVideo" /></div>
          <div class="form-group"><label>Format video</label><select v-model="aspectRatio" class="select" :disabled="preparingPrompt || creatingVideo"><option value="9:16">Vertikal</option><option value="16:9">Horizontal</option><option value="1:1">Persegi</option></select></div>
          <div class="form-group"><label>Resolusi</label><select v-model="resolution" class="select" :disabled="preparingPrompt || creatingVideo"><option value="480p">480p</option><option value="720p">720p</option></select><small>{{ creditsPerSecond }} kredit/detik · estimasi {{ estimatedCredits.toLocaleString('id-ID', { maximumFractionDigits: 1 }) }} kredit untuk {{ duration }} detik<span v-if="videoModel==='bytedance/seedance-2'"> (tarif no video input)</span>.</small></div>
        </div>
        <p v-if="hasRiskyOverride" class="override-warning">Durasi atau format berbeda dari default project. Konfirmasi akan diminta saat Anda menyiapkan prompt.</p>
      </details>

      <section class="generation-workflow" aria-labelledby="generation-workflow-title">
        <div class="workflow-heading">
          <div><span class="eyebrow">ALUR TERKONTROL</span><h2 id="generation-workflow-title">Tinjau instruksi sebelum memakai kredit video</h2></div>
          <div class="step-track" aria-label="Tahapan pembuatan video">
            <span :class="{ active: !promptReady, complete: promptReady }">1</span><i></i><span :class="{ active: promptReady }">2</span>
          </div>
        </div>

        <article class="generation-step" :class="{ complete: promptReady }">
          <div class="step-copy"><span class="step-number">01</span><div><h3>Siapkan Prompt</h3><p>AI menyusun instruksi video dari input aktif dan pengaturan di atas. Tahap ini belum membuat video.</p></div></div>
          <button class="btn-primary step-action" :disabled="!stageAllowed || !selectedSceneId || !preflightReady || preflightLoading || preparingPrompt || creatingVideo" @click="prepareVideoPrompt">
            <span v-if="preparingPrompt" class="spinner" aria-hidden="true"></span>
            {{ preparingPrompt ? 'Menyiapkan prompt...' : (promptReady ? 'Buat Ulang Prompt' : (!preflightReady ? 'Lengkapi input video' : 'Siapkan Prompt')) }}
          </button>
          <p v-if="preparingPrompt" class="progress-note" role="status">AI sedang menyusun instruksi dari scene, storyboard, referensi, dan konteks audio.</p>
          <p v-if="promptError" class="error-note" role="alert"><strong>Prompt gagal disiapkan:</strong> {{ promptError }}</p>
        </article>

        <article v-if="videoPrompt" class="prompt-review" :class="{ stale: !promptReady }">
          <div class="review-heading"><div><span class="review-status">{{ promptReady ? 'SIAP DITINJAU' : 'PERLU DIPERBARUI' }}</span><h3>Prompt yang akan dikirim ke provider</h3></div><AdvancedDetails :entries="[{ label: 'Model prompt', value: videoPrompt.model }, { label: 'Provider prompt', value: videoPrompt.provider }, { label: 'Prompt record', value: videoPrompt.id }]" /></div>
          <pre>{{ videoPrompt.output_text }}</pre>
          <p v-if="!promptReady" class="stale-note">Input atau pengaturan berubah setelah prompt dibuat. Siapkan ulang prompt sebelum membuat video.</p>
        </article>

        <article class="generation-step final-step" :class="{ locked: !promptReady }">
          <div class="step-copy"><span class="step-number">02</span><div><h3>Buat Video</h3><p>{{ promptReady ? 'Periksa prompt di atas. Jika sudah sesuai, kirim prompt persis ini untuk membuat video.' : 'Tahap ini terbuka setelah prompt selesai disiapkan.' }}</p></div></div>
          <button class="btn-primary step-action create-action" :disabled="!promptReady || !preflightReady || preparingPrompt || creatingVideo" @click="createVideo">
            <span v-if="creatingVideo" class="spinner" aria-hidden="true"></span>
            {{ creatingVideo ? 'Membuat video...' : (videoAsset ? 'Buat Ulang Video dengan Prompt Ini' : 'Buat Video dengan Prompt Ini') }}
          </button>
          <p v-if="creatingVideo" class="progress-note" role="status">Video sedang diproses. Proses ini dapat memerlukan beberapa menit.</p>
        </article>
      </section>
    </section>

    <section v-if="videoJobId || failureReason" class="section">
      <h2>Hasil Video</h2>
      <div v-if="videoAsset" class="video-preview">
        <video controls :src="videoAsset.url" class="video-player"></video>
        <ReviewPanel :job-id="videoJobId" :project-id="projectId" output-type="video" />
      </div>
      <p v-else-if="failureReason" class="error-note" role="alert"><strong>Generation gagal:</strong> {{ failureReason }}</p>
      <p v-else-if="!creatingVideo" class="error-note">Video belum berhasil dibuat.</p>
    </section>

    <details v-if="videoAsset" class="advanced lineage-details"><summary>Detail proses</summary><AssetLineage :asset-id="videoAsset.id" /></details>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

const projectId = ref('')
const { allowed: stageAllowed } = usePipelineGate(projectId, 'video')
const scenes = ref<any[]>([])
const selectedSceneId = ref('')
const selectedScene = ref<any>(null)
const videoPrompt = ref<any>(null)
const fittedAudio = ref<any>(null)
const videoJobId = ref('')
const videoAsset = ref<any>(null)
const selectedReferenceIds = ref<string[]>([])
const referenceResolution = ref<any>(null)
const duration = ref(20)
const aspectRatio = ref<'9:16' | '16:9' | '1:1'>('9:16')
const resolution = ref<'480p' | '720p'>('480p')
const videoModel = ref<'grok-imagine/text-to-video'|'bytedance/seedance-2'>('grok-imagine/text-to-video')
const projectDefaultDuration = ref(20)
const projectDefaultAspectRatio = ref<'9:16' | '16:9' | '1:1'>('9:16')
const variationKey = ref('default')
const preparingPrompt = ref(false)
const creatingVideo = ref(false)
const promptError = ref('')
const promptConfigurationKey = ref('')
const initialized = ref(false)
const preflightLoading = ref(false)
const preflightReady = ref(false)
const preflightIssues = ref<Array<{key:string;message:string}>>([])
const preflightProvider = ref<any>(null)
const failureReason = ref('')
const { trackJob } = useJobTracker()

const currentConfigurationKey = computed(() => JSON.stringify({
  projectId: projectId.value,
  variationKey: variationKey.value,
  sceneId: selectedSceneId.value,
  referenceAssetIds: selectedReferenceIds.value,
  fittedAudioAssetId: fittedAudio.value?.id || '',
  duration: duration.value,
  aspectRatio: aspectRatio.value,
  resolution: resolution.value,
  model: videoModel.value,
}))
const promptReady = computed(() => Boolean(videoPrompt.value?.id && promptConfigurationKey.value === currentConfigurationKey.value))
const creditsPerSecond = computed(() => videoModel.value === 'bytedance/seedance-2' ? (resolution.value === '480p' ? 19 : 41) : (resolution.value === '480p' ? 1.6 : 3))
const estimatedCredits = computed(() => duration.value * creditsPerSecond.value)
const hasRiskyOverride = computed(() => duration.value !== projectDefaultDuration.value || aspectRatio.value !== projectDefaultAspectRatio.value)

async function loadProject() {
  if (!projectId.value) return
  try {
    const project = await $fetch<any>(`/api/projects/${projectId.value}`)
    projectDefaultDuration.value = Math.max(5, Math.min(60, Number(project.duration || 20)))
    duration.value = projectDefaultDuration.value
    const platforms = safeJsonParse(project.platforms, [])
    const normalizedPlatforms = platforms.map((item:string) => String(item).toLowerCase())
    projectDefaultAspectRatio.value = normalizedPlatforms.some((item:string) => /tiktok|reels|shorts/.test(item))
      ? '9:16'
      : normalizedPlatforms.some((item:string) => item === 'youtube') ? '16:9' : '9:16'
    aspectRatio.value = projectDefaultAspectRatio.value
  } catch (error) { console.error('Failed to load project video defaults:', error) }
}

async function fetchScenes() {
  if (!projectId.value) return
  const data = await $fetch<any[]>(`/api/scenes?projectId=${projectId.value}`)
  scenes.value = data
  const active = data.find(scene => scene.selected)
  if (active) { selectedSceneId.value = active.id; selectedScene.value = active }
}

async function fetchLatestVideoPrompt(allowLatest = false) {
  const data = await $fetch<any[]>(`/api/prompt-records?projectId=${projectId.value}&activeStage=video`)
  const prompts = data.filter(prompt => prompt.template_key === 'seedance2_video_prompt_v1')
  videoPrompt.value = prompts.find(prompt => prompt.is_active) || (allowLatest ? prompts[0] : null) || null
  return videoPrompt.value
}

function invalidatePreparedPrompt() {
  promptConfigurationKey.value = ''
}

async function fetchFittedAudio() {
  const data = await $fetch<any[]>(`/api/assets?projectId=${projectId.value}&type=audio_fitted&activeStage=audio`)
  fittedAudio.value = data.find(asset => asset.is_active) || data[0] || null
}

async function refreshPreflight() {
  preflightReady.value = false
  preflightIssues.value = []
  preflightProvider.value = null
  if (!projectId.value || !selectedSceneId.value) return false
  preflightLoading.value = true
  try {
    const result = await $fetch<any>('/api/video/preflight', {
      method: 'POST',
      body: {
        projectId: projectId.value,
        sceneId: selectedSceneId.value,
        referenceAssetIds: selectedReferenceIds.value,
        fittedAudioAssetId: fittedAudio.value?.id,
        variationKey: variationKey.value,
        duration: duration.value,
        aspectRatio: aspectRatio.value,
        resolution: resolution.value,
        model: videoModel.value,
      },
    })
    preflightReady.value = Boolean(result.ready)
    preflightIssues.value = result.issues || []
    preflightProvider.value = result.provider || null
  } catch (error:any) {
    preflightIssues.value = [{ key:'preflight_error', message:error.data?.message || error.message || 'Preflight video gagal.' }]
  } finally {
    preflightLoading.value = false
  }
  return preflightReady.value
}

async function handleReferenceChange(ids:string[]) {
  const changed = JSON.stringify(selectedReferenceIds.value) !== JSON.stringify(ids)
  selectedReferenceIds.value = ids
  if (initialized.value && changed) invalidatePreparedPrompt()
  await refreshPreflight()
}

function handleReferenceResolved(resolution:any|null) {
  referenceResolution.value = resolution
}

async function prepareVideoPrompt() {
  if (!selectedSceneId.value || preparingPrompt.value || creatingVideo.value) return
  if (!await refreshPreflight()) return
  if (hasRiskyOverride.value && !window.confirm('Durasi atau format berbeda dari default project dan dapat mengubah timing storyboard. Tetap siapkan prompt?')) return
  preparingPrompt.value = true
  promptError.value = ''
  failureReason.value = ''
  const requestedConfigurationKey = currentConfigurationKey.value
  try {
    const result = await $fetch<any>('/api/video/prompt', { method:'POST', body:{ projectId:projectId.value, variationKey:variationKey.value, sceneId:selectedSceneId.value, referenceAssetIds:selectedReferenceIds.value, fittedAudioAssetId:fittedAudio.value?.id, duration:duration.value, aspectRatio:aspectRatio.value, resolution:resolution.value, model:videoModel.value } })
    if (!result?.jobId) throw new Error('Pembuatan instruksi video tidak menghasilkan job')
    trackJob(result.jobId, { completed:async() => {
      try {
        const prompt = await fetchLatestVideoPrompt(true)
        if (!prompt?.id) throw new Error('Prompt video belum tersedia')
        promptConfigurationKey.value = requestedConfigurationKey
        preparingPrompt.value = false
      } catch (error:any) { finishPromptWithError(error) }
    }, failed:(job) => finishPromptWithError(job?.last_error || 'Pembuatan prompt video gagal.') })
  } catch (error:any) { finishPromptWithError(error) }
}

async function createVideo() {
  if (!promptReady.value || creatingVideo.value || preparingPrompt.value) return
  if (!await refreshPreflight() || !promptReady.value) return
  creatingVideo.value = true
  videoAsset.value = null
  failureReason.value = ''
  try {
    await submitVideo(videoPrompt.value.id)
  } catch (error:any) {
    finishWithError(error)
  }
}

async function submitVideo(promptRecordId:string) {
  const result = await $fetch<any>('/api/video/submit', { method:'POST', body:{ projectId:projectId.value, variationKey:variationKey.value, sceneId:selectedSceneId.value, promptRecordId, referenceAssetIds:selectedReferenceIds.value, fittedAudioAssetId:fittedAudio.value?.id, duration:duration.value, aspectRatio:aspectRatio.value, resolution:resolution.value, model:videoModel.value } })
  if (!result?.jobId) throw new Error('Pembuatan video tidak menghasilkan job')
  videoJobId.value = result.jobId
  trackJob(result.jobId, { interval:5000, completed:async(job) => {
    if (job.result_asset_id) videoAsset.value = await $fetch<any>(`/api/assets/${job.result_asset_id}`)
    creatingVideo.value = false
  }, failed:(job) => finishWithError(job?.last_error || 'Pembuatan video gagal.') })
}

function finishPromptWithError(error?:any) {
  preparingPrompt.value = false
  promptError.value = typeof error === 'string' ? error : (error?.data?.message || error?.message || 'Kesalahan tidak diketahui')
}

function finishWithError(error?:any) {
  creatingVideo.value = false
  failureReason.value = typeof error === 'string' ? error : (error?.data?.message || error?.message || 'Kesalahan tidak diketahui')
}

function safeJsonParse(value:any, fallback:any) {
  if (Array.isArray(value)) return value
  try { return value ? JSON.parse(value) : fallback } catch { return fallback }
}

watch(selectedSceneId, async id => {
  selectedScene.value = scenes.value.find(scene => scene.id === id) || null
  if (initialized.value) invalidatePreparedPrompt()
  await refreshPreflight()
})
watch([duration, aspectRatio, resolution, videoModel], async () => {
  if (initialized.value) invalidatePreparedPrompt()
  await refreshPreflight()
})
onMounted(async() => {
  projectId.value = localStorage.getItem('clipcraft_selected_project') || ''
  variationKey.value = localStorage.getItem('clipcraft_selected_variation') || 'default'
  await Promise.all([loadProject(), fetchScenes(), fetchFittedAudio()])
  await refreshPreflight()
  const activePrompt = await fetchLatestVideoPrompt()
  if (activePrompt?.id) promptConfigurationKey.value = currentConfigurationKey.value
  initialized.value = true
})
</script>

<style scoped>
.video-page{max-width:1000px}.section,.advanced{margin-bottom:1.5rem;padding:1.25rem;background:#fff;border:1px solid #e0e0e0;border-radius:10px}.active-inputs{padding:1rem;border:1px solid #bfdbfe;border-radius:9px;background:#f8fbff}.input-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem}.input-heading h2{margin:0;font-size:1rem}.input-heading p{margin:.25rem 0 0;color:#475569;font-size:.8rem}.readiness,.usage-badge{padding:.2rem .55rem;border-radius:999px;font-size:.7rem;font-weight:700;white-space:nowrap}.readiness.ready{background:#dcfce7;color:#166534}.readiness.blocked{background:#ffedd5;color:#9a3412}.input-row{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;margin-top:.8rem;padding:.7rem;border:1px solid #dbeafe;border-radius:7px;background:#fff}.input-row div>*{display:block}.input-row div>span{color:#64748b;font-size:.7rem}.input-row strong{margin-top:.15rem;font-size:.82rem}.input-row small{margin-top:.3rem;color:#64748b;font-size:.72rem}.prompt-only{background:#e0e7ff;color:#3730a3}.mux-after{background:#ede9fe;color:#6d28d9}.provider-support,.preflight-check{margin-top:.8rem;padding:.7rem;border-radius:7px;font-size:.78rem}.provider-support p{margin:.25rem 0 0}.provider-support ul,.preflight-check ul{margin:.4rem 0 0;padding-left:1.2rem}.provider-support.supported{border:1px solid #86efac;background:#f0fdf4;color:#166534}.provider-support.unsupported{border:2px solid #ef4444;background:#fff1f2;color:#991b1b}.preflight-check.checking{background:#f1f5f9;color:#475569}.preflight-check.failed{border:1px solid #fdba74;background:#fff7ed;color:#9a3412}.preflight-check.passed{background:#ecfdf5;color:#047857}.advanced>p,.progress-note{color:#64748b}.primary-action{margin-top:1rem;padding:.75rem 1.25rem;font-size:1rem}.btn-primary{background:var(--color-primary);color:#fff;border:0;border-radius:7px;cursor:pointer}.btn-primary:disabled{opacity:.55;cursor:not-allowed}.advanced{margin-top:1.25rem;background:#fafafa}.advanced summary{cursor:pointer;font-weight:650}.advanced summary span{margin-left:.5rem;padding:.15rem .45rem;border-radius:999px;background:#e2e8f0;color:#475569;font-size:.7rem}.form-row{display:flex;gap:1rem}.form-group{margin:1rem 0}.form-group label{display:block;margin-bottom:.3rem;font-size:.85rem;font-weight:600}.form-group input,.select{width:100%;max-width:280px;padding:.55rem;border:1px solid #cbd5e1;border-radius:6px}.override-warning{padding:.65rem;border:1px solid #fbbf24;border-radius:6px;background:#fffbeb;color:#92400e!important;font-size:.78rem}.generation-workflow{margin-top:1.25rem;padding:1.15rem;border:1px solid #cbd5e1;border-radius:12px;background:linear-gradient(145deg,#f8fafc,#fff)}.workflow-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;padding-bottom:1rem;border-bottom:1px solid #e2e8f0}.workflow-heading h2{max-width:560px;margin:.2rem 0 0;font-size:1.05rem}.eyebrow{color:var(--color-primary);font-size:.64rem;font-weight:800;letter-spacing:.13em}.step-track{display:flex;align-items:center;margin-top:.2rem}.step-track span{display:grid;width:28px;height:28px;place-items:center;border:1px solid #cbd5e1;border-radius:50%;background:#fff;color:#64748b;font-size:.72rem;font-weight:800}.step-track span.active{border-color:var(--color-primary);background:var(--color-primary);color:#fff}.step-track span.complete{border-color:#16a34a;background:#dcfce7;color:#166534}.step-track i{width:34px;height:1px;background:#cbd5e1}.generation-step{margin-top:1rem;padding:1rem;border:1px solid #dbeafe;border-radius:9px;background:#fff}.generation-step.complete{border-color:#86efac}.generation-step.locked{border-style:dashed;background:#f8fafc}.step-copy{display:flex;align-items:flex-start;gap:.8rem}.step-copy h3{margin:0;font-size:.95rem}.step-copy p{margin:.25rem 0 0;color:#64748b;font-size:.78rem;line-height:1.5}.step-number{color:#f85818;font-size:.72rem;font-weight:850;letter-spacing:.08em}.step-action{margin-top:.85rem;padding:.68rem 1rem}.create-action{background:#0f766e}.prompt-review{position:relative;margin-top:1rem;overflow:hidden;border:1px solid #93c5fd;border-radius:10px;background:#0f172a;color:#e2e8f0;box-shadow:0 12px 28px rgba(15,23,42,.12)}.prompt-review.stale{border-color:#f59e0b}.review-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;padding:.9rem 1rem;border-bottom:1px solid rgba(148,163,184,.25)}.review-heading h3{margin:.2rem 0 0;color:#fff;font-size:.9rem}.review-status{color:#7dd3fc;font-size:.62rem;font-weight:850;letter-spacing:.12em}.prompt-review.stale .review-status{color:#fbbf24}.prompt-review pre{max-height:360px;margin:0;padding:1rem;overflow:auto;white-space:pre-wrap;color:#dbeafe;font:500 .78rem/1.65 ui-monospace,SFMono-Regular,Consolas,monospace}.stale-note{margin:0;padding:.7rem 1rem;background:#451a03;color:#fde68a;font-size:.75rem}.video-player{width:100%;max-height:560px;border-radius:8px}.spinner{display:inline-block;width:.9rem;height:.9rem;margin-right:.45rem;border:2px solid rgba(255,255,255,.45);border-top-color:#fff;border-radius:50%;vertical-align:-.12rem;animation:spin .75s linear infinite}.error-note{padding:.8rem;background:#fff1f2;color:#9f1239;border-radius:7px}.lineage-details{background:#fff}@keyframes spin{to{transform:rotate(360deg)}}@media(max-width:700px){.input-heading,.input-row,.workflow-heading,.review-heading{flex-direction:column}.form-row{flex-direction:column}.primary-action,.step-action{width:100%}.step-track{align-self:flex-start}.generation-workflow{padding:.85rem}}
</style>
