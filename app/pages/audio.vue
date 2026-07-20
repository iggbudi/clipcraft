<template>
  <div class="audio-page">
    <h1>Naskah Suara</h1><p>Buat, edit, dan simpan naskah dialog untuk audio bawaan video.</p>

    <section class="section">
      <h2>1. Naskah Suara</h2>
      <div v-if="scenes.length > 0" class="form-group">
        <label>Pilih Scene</label>
        <select v-model="selectedSceneId" class="select">
          <option value="">-- Pilih scene --</option>
          <option v-for="scene in scenes" :key="scene.id" :value="scene.id">
            {{ scene.concept || 'Tanpa judul' }}
          </option>
        </select>
      </div>

      <button
        class="btn-primary"
        :disabled="!stageAllowed || !selectedSceneId || generatingScript"
        @click="generateAudioScript"
      >
        {{ generatingScript ? 'Membuat naskah Audio...' : 'Buat Naskah Suara' }}
      </button>
      <p v-if="!stageAllowed" class="warning" role="status">{{ stageBlocker }}</p>

      <div v-if="audioScript" class="script-preview">
        <h3>Edit Naskah Suara</h3>
        <textarea v-model="editableScript" rows="7" maxlength="8000" aria-label="Naskah suara"></textarea>
        <div class="script-actions">
          <span :class="{ warningText: scriptWordCount > scriptMaxWords }">{{ scriptWordCount }}/{{ scriptMaxWords }} kata untuk {{ targetDuration }} detik</span>
          <button class="btn-secondary" :disabled="savingScript || !scriptDirty || !editableScript.trim() || scriptWordCount > scriptMaxWords" @click="saveAudioScript">{{ savingScript ? 'Menyimpan...' : 'Simpan Naskah' }}</button>
        </div>
        <p v-if="scriptSaveMessage" class="progress-note" role="status">{{ scriptSaveMessage }}</p>
        <AdvancedDetails :entries="[{ label: 'Model', value: audioScript.model }, { label: 'Provider', value: audioScript.provider }]" />
      </div>
    </section>

  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

const projectId = ref('')
const { allowed: stageAllowed, blocker: stageBlocker, refresh: refreshStageGate } = usePipelineGate(projectId, 'audio')
const scenes = ref<any[]>([])
const selectedSceneId = ref('')
const audioScript = ref<any>(null)
const editableScript = ref('')
const savedScriptText = ref('')
const savingScript = ref(false)
const scriptSaveMessage = ref('')
const rawAudio = ref<any>(null)
const fittedAudio = ref<any>(null)
const voice = ref('hpp4J3VqNfWAUOO0d1Us')
const targetDuration = ref(20)
const generatingScript = ref(false)
const generatingAudio = ref(false)
const fittingAudio = ref(false)
const fitJobId = ref('')
const { trackJob } = useJobTracker()
const scriptWordCount = computed(() => editableScript.value.trim().split(/\s+/).filter(Boolean).length)
const scriptMaxWords = computed(() => Math.floor(Math.max(1, Number(targetDuration.value) || 15) * 2.25))
const scriptDirty = computed(() => editableScript.value.trim() !== savedScriptText.value.trim())

function selectAudioScript(script: any) {
  audioScript.value = script
  editableScript.value = String(script?.output_text || '')
  savedScriptText.value = editableScript.value
  scriptSaveMessage.value = ''
}

async function fetchScenes() {
  if (!projectId.value) return

  try {
    const data = await $fetch<any[]>(`/api/scenes?projectId=${projectId.value}`)
    scenes.value = data
    const selected = data.find(scene => scene.selected)
    if (selected) selectedSceneId.value = selected.id
  } catch (e) {
    console.error('Failed to fetch scenes:', e)
  }
}

async function fetchProjectDuration() {
  if (!projectId.value) return
  try {
    const pipeline = await $fetch<any>(`/api/projects/${projectId.value}/pipeline`)
    const duration = Number(pipeline.project?.duration)
    if (Number.isFinite(duration) && duration > 0) targetDuration.value = duration
  } catch (e) { console.error('Failed to fetch project duration:', e) }
}

async function fetchLatestAudioScript() {
  if (!projectId.value) return

  try {
    const data = await $fetch<any[]>(`/api/prompt-records?projectId=${projectId.value}&activeStage=audio`)
    const scripts = data.filter(prompt => prompt.template_key === 'audio_script_v1')
    if (scripts.length > 0) selectAudioScript(scripts.find(prompt => prompt.is_active) || scripts[0])
  } catch (e) {
    console.error('Failed to fetch audio scripts:', e)
  }
}

async function saveAudioScript() {
  if (!audioScript.value || !scriptDirty.value || savingScript.value) return
  savingScript.value = true
  scriptSaveMessage.value = ''
  try {
    const saved = await $fetch<any>('/api/audio/script-edit', { method: 'POST', body: { projectId: projectId.value, sourcePromptRecordId: audioScript.value.id, outputText: editableScript.value } })
    selectAudioScript(saved)
    scriptSaveMessage.value = 'Naskah tersimpan dan akan digunakan sebagai dialog video.'
  } catch (e: any) {
    scriptSaveMessage.value = 'Gagal menyimpan naskah: ' + getRequestErrorMessage(e)
  } finally { savingScript.value = false }
}

async function fetchLatestAudioAssets() {
  if (!projectId.value) return

  try {
    const assets = await $fetch<any[]>(`/api/assets?projectId=${projectId.value}&activeStage=audio`)
    const normalized = assets.map(asset => ({
      ...asset,
      metadata: safeJsonParse(asset.metadata, {}),
    }))

    rawAudio.value = normalized.find(asset => asset.type === 'audio_raw') || rawAudio.value
    const fitted = normalized.filter(asset => asset.type === 'audio_fitted')
    fittedAudio.value = fitted.find(asset => asset.is_active) || fitted[0] || fittedAudio.value
  } catch (e) {
    console.error('Failed to fetch audio assets:', e)
  }
}

async function generateAudioScript() {
  if (!selectedSceneId.value || generatingScript.value) return

  generatingScript.value = true
  try {
    await refreshStageGate()
    if (!stageAllowed.value) throw new Error(stageBlocker.value)

    const result = await $fetch<any>('/api/audio/script', {
      method: 'POST',
      body: {
        projectId: projectId.value,
        sceneId: selectedSceneId.value,
      },
    })

    if (!result?.jobId) {
      throw new Error('Audio script endpoint did not return a jobId')
    }

    trackJob(result.jobId,{
      completed:async()=>{
        try { await fetchLatestAudioScript() } finally { generatingScript.value=false }
      },
      failed:()=>{ generatingScript.value=false },
    })
  } catch (e: any) {
    generatingScript.value = false
    alert('Gagal membuat naskah audio: ' + getRequestErrorMessage(e))
  }
}

function getRequestErrorMessage(error: any) {
  const missing = error?.data?.data?.missing
  if (Array.isArray(missing) && missing.length) {
    return `Setujui tahap ${missing.join(', ')} terlebih dahulu.`
  }
  return error?.data?.message || error?.statusMessage || error?.message || 'Terjadi kesalahan yang tidak diketahui.'
}

async function generateAudio() {
  if (!audioScript.value || generatingAudio.value) return

  if (scriptDirty.value) {
    alert('Simpan perubahan naskah terlebih dahulu sebelum membuat audio.')
    return
  }

  generatingAudio.value = true
  try {
    const result = await $fetch<any>('/api/audio/generate', {
      method: 'POST',
      body: {
        projectId: projectId.value,
        promptRecordId: audioScript.value.id,
        voice: voice.value,
      },
    })

    if (!result?.jobId) {
      throw new Error('Audio generate endpoint did not return a jobId')
    }

    trackJob(result.jobId,{
      completed:async(job)=>{
        if(job.result_asset_id) rawAudio.value=normalizeAsset(await $fetch<any>(`/api/assets/${job.result_asset_id}`))
        else await fetchLatestAudioAssets()
        generatingAudio.value=false
      },
      failed:()=>{generatingAudio.value=false},
    })
  } catch (e: any) {
    generatingAudio.value = false
    alert('Gagal membuat audio: ' + e.message)
  }
}

async function fitAudio() {
  if (!rawAudio.value) return

  fittingAudio.value = true
  try {
    const result = await $fetch<any>('/api/audio/fit-duration', {
      method: 'POST',
      body: {
        projectId: projectId.value,
        rawAudioAssetId: rawAudio.value.id,
        targetDuration: targetDuration.value,
      },
    })
    fitJobId.value = result.jobId

    if (!result?.jobId) {
      throw new Error('Audio fit endpoint did not return a jobId')
    }

    fittingAudio.value=false
    trackJob(result.jobId,{completed:async(job)=>{if(job.result_asset_id)fittedAudio.value=normalizeAsset(await $fetch<any>(`/api/assets/${job.result_asset_id}`));else await fetchLatestAudioAssets()}})
  } catch (e: any) {
    alert('Gagal menyesuaikan durasi audio: ' + e.message)
  } finally {
    fittingAudio.value = false
  }
}

async function pollJob(jobId: string) {
  const maxAttempts = 60
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise(resolve => setTimeout(resolve, 2000))
    const job = await $fetch<any>(`/api/jobs/${jobId}`)

    if (job.status === 'completed' || job.status === 'needs_review') {
      return job
    }

    if (job.status === 'failed') {
      throw new Error(job.last_error || 'Job failed')
    }
  }

  throw new Error('Job timeout')
}

async function approve() {
  if (!fittedAudio.value) return

  try {
    const jobs = await $fetch<any[]>(`/api/jobs?projectId=${projectId.value}`)
    const fitJob = jobs.find(job => job.kind === 'audio_fit' && job.result_asset_id === fittedAudio.value.id)
    if (fitJob) {
      await $fetch(`/api/reviews/${fitJob.id}/approve`, { method: 'POST', body: { projectId: projectId.value } })
      alert('Audio disetujui!')
    }
  } catch (e: any) {
    alert('Gagal menyetujui: ' + e.message)
  }
}

async function reject() {
  if (!fittedAudio.value) return

  try {
    const jobs = await $fetch<any[]>(`/api/jobs?projectId=${projectId.value}`)
    const fitJob = jobs.find(job => job.kind === 'audio_fit' && job.result_asset_id === fittedAudio.value.id)
    if (fitJob) {
      await $fetch(`/api/reviews/${fitJob.id}/reject`, { method: 'POST', body: { projectId: projectId.value } })
      alert('Audio ditolak')
    }
  } catch (e: any) {
    alert('Gagal menolak: ' + e.message)
  }
}

function normalizeAsset(asset: any) {
  return {
    ...asset,
    metadata: safeJsonParse(asset.metadata, {}),
  }
}

function safeJsonParse(value: string | null, fallback: any) {
  if (!value) return fallback
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

function formatSeconds(value: number | undefined) {
  return typeof value === 'number' ? `${value.toFixed(1)}s` : '?'
}

onMounted(() => {
  projectId.value = localStorage.getItem('clipcraft_selected_project') || ''
  fetchProjectDuration()
  fetchScenes()
  fetchLatestAudioScript()
  fetchLatestAudioAssets()
})
</script>

<style scoped>
.audio-page {
  max-width: 1200px;
}

.section {
  margin-bottom: 2rem;
  padding: 1rem;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
}

.section h2 {
  margin: 0 0 1rem;
  font-size: 1.125rem;
}

.form-group {
  margin-bottom: 1rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.375rem;
  color: #444;
  font-size: 0.875rem;
  font-weight: 500;
}

.form-group input,
.select {
  width: 100%;
  max-width: 420px;
  padding: 0.5rem;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 0.875rem;
}

.form-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1rem;
  max-width: 700px;
}

.script-preview,
.audio-preview {
  margin-top: 1rem;
  padding: 1rem;
  background: #f8f8f8;
  border: 1px solid #eee;
  border-radius: 6px;
}

.script-preview h3,
.audio-preview h3 {
  margin: 0 0 0.75rem;
  font-size: 1rem;
}

.script-preview pre {
  margin: 0;
  white-space: pre-wrap;
  line-height: 1.5;
  font-size: 0.875rem;
}
.script-preview textarea{width:100%;box-sizing:border-box;padding:.75rem;border:1px solid #bbb;border-radius:6px;font:inherit;line-height:1.5;resize:vertical}.script-actions{display:flex;justify-content:space-between;align-items:center;gap:1rem;margin-top:.65rem}.btn-secondary{border:1px solid var(--color-primary);background:#fff;color:var(--color-primary);padding:.55rem .8rem;border-radius:6px;cursor:pointer}.btn-secondary:disabled{opacity:.45;cursor:not-allowed}.warningText{color:#b91c1c;font-weight:600}

.audio-preview audio {
  width: 100%;
  max-width: 520px;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin-top: 0.75rem;
  color: #666;
  font-size: 0.8125rem;
}

.warning {
  margin-top: 0.75rem;
  padding: 0.75rem;
  background: #fff3e0;
  border: 1px solid #ff9800;
  border-radius: 6px;
  color: #e65100;
  font-size: 0.875rem;
}

.actions {
  display: flex;
  gap: 0.5rem;
  margin-top: 1rem;
}

.btn-primary,
.btn-success,
.btn-danger {
  border: none;
  border-radius: 6px;
  padding: 0.5rem 1rem;
  color: #fff;
  cursor: pointer;
  font-size: 0.875rem;
}

.btn-primary {
  background: var(--color-primary);
}

.spinner {
  display: inline-block;
  width: 0.9rem;
  height: 0.9rem;
  margin-right: 0.45rem;
  border: 2px solid rgb(255 255 255 / 45%);
  border-top-color: #fff;
  border-radius: 50%;
  vertical-align: -0.12rem;
  animation: spin 0.75s linear infinite;
}

.progress-note {
  margin: 0.65rem 0 0;
  color: #555;
  font-size: 0.875rem;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.btn-primary:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.btn-success {
  background: #4caf50;
}

.btn-danger {
  background: #f44336;
}
</style>
