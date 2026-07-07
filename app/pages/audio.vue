<template>
  <div class="audio-page">
    <h1>Audio Studio</h1>
    <p>Audio script, raw audio, fitted audio workflow.</p>

    <section class="section">
      <h2>1. Audio Script</h2>
      <div v-if="scenes.length > 0" class="form-group">
        <label>Select Scene</label>
        <select v-model="selectedSceneId" class="select">
          <option value="">-- Select a scene --</option>
          <option v-for="scene in scenes" :key="scene.id" :value="scene.id">
            {{ scene.concept || 'Untitled' }}
          </option>
        </select>
      </div>

      <button
        class="btn-primary"
        :disabled="!selectedSceneId || generatingScript"
        @click="generateAudioScript"
      >
        {{ generatingScript ? 'Generating...' : 'Generate Audio Script' }}
      </button>

      <div v-if="audioScript" class="script-preview">
        <h3>Generated Script</h3>
        <pre>{{ audioScript.output_text }}</pre>
        <div class="meta">
          <span>Model: {{ audioScript.model }}</span>
          <span>Provider: {{ audioScript.provider }}</span>
        </div>
      </div>
    </section>

    <section v-if="audioScript" class="section">
      <h2>2. Raw Audio</h2>
      <div class="form-group">
        <label>Voice</label>
        <select v-model="voice" class="select">
        <option value="alloy">Rachel - female neutral</option>
        <option value="nova">Bella - female soft</option>
        <option value="echo">Adam - male narrator</option>
        <option value="fable">Antoni - male warm</option>
        <option value="onyx">Arnold - male deep</option>
        <option value="shimmer">Elli - female young</option>
        </select>
      </div>

      <button class="btn-primary" :disabled="generatingAudio" @click="generateAudio">
        {{ generatingAudio ? 'Generating...' : 'Generate Audio' }}
      </button>

      <div v-if="rawAudio" class="audio-preview">
        <h3>Raw Audio</h3>
        <audio controls :src="rawAudio.url"></audio>
        <div class="meta">
          <span>Duration: {{ formatSeconds(rawAudio.metadata?.duration) }}</span>
          <span>Filename: {{ rawAudio.filename }}</span>
        </div>
      </div>
    </section>

    <section v-if="rawAudio" class="section">
      <h2>3. Fit Audio Duration</h2>
      <div class="form-row">
        <div class="form-group">
          <label>Target Duration (seconds)</label>
          <input v-model.number="targetDuration" type="number" min="1" max="120" />
        </div>
        <div class="form-group">
          <label>Current Duration</label>
          <input :value="formatSeconds(rawAudio.metadata?.duration)" disabled />
        </div>
      </div>

      <button class="btn-primary" :disabled="fittingAudio" @click="fitAudio">
        {{ fittingAudio ? 'Fitting...' : 'Fit Duration' }}
      </button>

      <div v-if="fittedAudio" class="audio-preview">
        <h3>Fitted Audio</h3>
        <audio controls :src="fittedAudio.url"></audio>
        <div class="meta">
          <span>Original: {{ formatSeconds(fittedAudio.metadata?.originalDuration) }}</span>
          <span>Fitted: {{ formatSeconds(fittedAudio.metadata?.fittedDuration) }}</span>
          <span>Speed: {{ fittedAudio.metadata?.speedFactor?.toFixed(2) || '?' }}x</span>
        </div>
        <div v-if="fittedAudio.metadata?.needsReview" class="warning">
          {{ fittedAudio.metadata.reviewReason || 'Speed factor extreme. Please review.' }}
        </div>
        <div class="actions">
          <button class="btn-success" @click="approve">Approve</button>
          <button class="btn-danger" @click="reject">Reject</button>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'

const projectId = ref('')
const scenes = ref<any[]>([])
const selectedSceneId = ref('')
const audioScript = ref<any>(null)
const rawAudio = ref<any>(null)
const fittedAudio = ref<any>(null)
const voice = ref('alloy')
const targetDuration = ref(20)
const generatingScript = ref(false)
const generatingAudio = ref(false)
const fittingAudio = ref(false)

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

async function fetchLatestAudioScript() {
  if (!projectId.value) return

  try {
    const data = await $fetch<any[]>(`/api/prompt-records?projectId=${projectId.value}`)
    const scripts = data.filter(prompt => prompt.template_key === 'audio_script_v1')
    if (scripts.length > 0) audioScript.value = scripts[0]
  } catch (e) {
    console.error('Failed to fetch audio scripts:', e)
  }
}

async function fetchLatestAudioAssets() {
  if (!projectId.value) return

  try {
    const assets = await $fetch<any[]>(`/api/assets?projectId=${projectId.value}`)
    const normalized = assets.map(asset => ({
      ...asset,
      metadata: safeJsonParse(asset.metadata, {}),
    }))

    rawAudio.value = normalized.find(asset => asset.type === 'audio_raw') || rawAudio.value
    fittedAudio.value = normalized.find(asset => asset.type === 'audio_fitted') || fittedAudio.value
  } catch (e) {
    console.error('Failed to fetch audio assets:', e)
  }
}

async function generateAudioScript() {
  if (!selectedSceneId.value) return

  generatingScript.value = true
  try {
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

    await pollJob(result.jobId)
    await fetchLatestAudioScript()
  } catch (e: any) {
    alert('Failed to generate audio script: ' + e.message)
  } finally {
    generatingScript.value = false
  }
}

async function generateAudio() {
  if (!audioScript.value) return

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

    const job = await pollJob(result.jobId)
    if (job.result_asset_id) {
      rawAudio.value = normalizeAsset(await $fetch<any>(`/api/assets/${job.result_asset_id}`))
    } else {
      await fetchLatestAudioAssets()
    }
  } catch (e: any) {
    alert('Failed to generate audio: ' + e.message)
  } finally {
    generatingAudio.value = false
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

    if (!result?.jobId) {
      throw new Error('Audio fit endpoint did not return a jobId')
    }

    const job = await pollJob(result.jobId)
    if (job.result_asset_id) {
      fittedAudio.value = normalizeAsset(await $fetch<any>(`/api/assets/${job.result_asset_id}`))
    } else {
      await fetchLatestAudioAssets()
    }
  } catch (e: any) {
    alert('Failed to fit audio: ' + e.message)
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
      await $fetch(`/api/reviews/${fitJob.id}/approve`, { method: 'POST' })
      alert('Audio approved!')
    }
  } catch (e: any) {
    alert('Failed to approve: ' + e.message)
  }
}

async function reject() {
  if (!fittedAudio.value) return

  try {
    const jobs = await $fetch<any[]>(`/api/jobs?projectId=${projectId.value}`)
    const fitJob = jobs.find(job => job.kind === 'audio_fit' && job.result_asset_id === fittedAudio.value.id)
    if (fitJob) {
      await $fetch(`/api/reviews/${fitJob.id}/reject`, { method: 'POST' })
      alert('Audio rejected')
    }
  } catch (e: any) {
    alert('Failed to reject: ' + e.message)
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
  background: #1976d2;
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
