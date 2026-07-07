<template>
  <div class="video-page">
    <h1>Video Studio</h1>
    <p>Seedance 2 prompt generation and video submission.</p>

    <!-- Section 1: Video Prompt -->
    <section class="section">
      <h2>1. Video Prompt</h2>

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
        :disabled="!selectedSceneId || generatingPrompt"
        @click="generateVideoPrompt"
      >
        {{ generatingPrompt ? 'Generating...' : 'Generate Video Prompt' }}
      </button>

      <div v-if="videoPrompt" class="prompt-preview">
        <h3>Generated Prompt</h3>
        <pre>{{ videoPrompt.output_text }}</pre>
        <div class="meta">
          <span>Model: {{ videoPrompt.model }}</span>
          <span>Provider: {{ videoPrompt.provider }}</span>
        </div>
      </div>
    </section>

    <!-- Section 2: Video Submission -->
    <section v-if="videoPrompt" class="section">
      <h2>2. Submit Video</h2>

      <div class="form-row">
        <div class="form-group">
          <label>Duration (seconds)</label>
          <input v-model.number="duration" type="number" min="5" max="60" />
        </div>
        <div class="form-group">
          <label>Aspect Ratio</label>
          <select v-model="aspectRatio" class="select">
            <option value="9:16">9:16 (Vertical)</option>
            <option value="16:9">16:9 (Horizontal)</option>
            <option value="1:1">1:1 (Square)</option>
          </select>
        </div>
      </div>

      <div v-if="fittedAudio" class="audio-info">
        <span>🎵 Fitted audio available: {{ fittedAudio.metadata?.fittedDuration?.toFixed(1) }}s</span>
      </div>

      <button
        class="btn-primary"
        :disabled="submittingVideo"
        @click="submitVideo"
      >
        {{ submittingVideo ? 'Submitting...' : 'Submit Video' }}
      </button>
    </section>

    <!-- Section 3: Video Output -->
    <section v-if="videoJobId" class="section">
      <h2>3. Video Output</h2>

      <div v-if="videoJob" class="job-status">
        <span class="status-badge" :class="videoJob.status">
          {{ videoJob.status }}
        </span>
        <span v-if="videoJob.status === 'running'" class="poll-info">
          Polling... ({{ videoJob.metadata?.pollAttempts || 0 }} attempts)
        </span>
      </div>

      <div v-if="videoAsset" class="video-preview">
        <video controls :src="videoAsset.url" class="video-player"></video>
        <div class="meta">
          <span>Filename: {{ videoAsset.filename }}</span>
          <span>Size: {{ formatSize(videoAsset.size) }}</span>
        </div>

        <div class="actions">
          <button class="btn-success" @click="approve">✓ Approve</button>
          <button class="btn-danger" @click="reject">✗ Reject</button>
          <button class="btn-secondary" @click="submitVideo">↻ Regenerate</button>
        </div>
      </div>
    </section>

    <!-- Lineage -->
    <section v-if="videoAsset" class="section">
      <h2>Lineage</h2>
      <div class="lineage">
        <div class="lineage-node">
          <span class="node-label">Scene</span>
          <span class="node-value">{{ selectedScene?.concept || 'N/A' }}</span>
        </div>
        <div class="lineage-arrow">→</div>
        <div class="lineage-node" :class="{ active: videoPrompt }">
          <span class="node-label">Prompt</span>
          <span class="node-value">{{ videoPrompt ? 'Generated' : 'Pending' }}</span>
        </div>
        <div class="lineage-arrow">→</div>
        <div class="lineage-node" :class="{ active: videoAsset }">
          <span class="node-label">Video</span>
          <span class="node-value">{{ videoAsset ? 'Generated' : 'Pending' }}</span>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'

const projectId = ref('')
const scenes = ref<any[]>([])
const selectedSceneId = ref('')
const selectedScene = ref<any>(null)
const videoPrompt = ref<any>(null)
const fittedAudio = ref<any>(null)
const videoJobId = ref('')
const videoJob = ref<any>(null)
const videoAsset = ref<any>(null)

const duration = ref(20)
const aspectRatio = ref('9:16')
const generatingPrompt = ref(false)
const submittingVideo = ref(false)

async function fetchScenes() {
  if (!projectId.value) return
  try {
    const data = await $fetch<any[]>(`/api/scenes?projectId=${projectId.value}`)
    scenes.value = data
    const selected = data.find(s => s.selected)
    if (selected) {
      selectedSceneId.value = selected.id
      selectedScene.value = selected
    }
  } catch (e) {
    console.error('Failed to fetch scenes:', e)
  }
}

async function fetchLatestVideoPrompt() {
  if (!projectId.value) return
  try {
    const data = await $fetch<any[]>(`/api/prompt-records?projectId=${projectId.value}`)
    const prompts = data.filter(p => p.template_key === 'seedance2_video_prompt_v1')
    if (prompts.length > 0) {
      videoPrompt.value = prompts[0]
    }
  } catch (e) {
    console.error('Failed to fetch video prompts:', e)
  }
}

async function fetchFittedAudio() {
  if (!projectId.value) return
  try {
    const data = await $fetch<any[]>(`/api/assets?projectId=${projectId.value}&type=audio_fitted`)
    if (data.length > 0) {
      fittedAudio.value = data[0]
    }
  } catch (e) {
    console.error('Failed to fetch fitted audio:', e)
  }
}

watch(selectedSceneId, (id) => {
  selectedScene.value = scenes.value.find(s => s.id === id) || null
})

async function generateVideoPrompt() {
  generatingPrompt.value = true
  try {
    const result = await $fetch<any>('/api/video/prompt', {
      method: 'POST',
      body: {
        projectId: projectId.value,
        sceneId: selectedSceneId.value,
      },
    })

    await pollJob(result.jobId)
    await fetchLatestVideoPrompt()
  } catch (e: any) {
    alert('Failed to generate video prompt: ' + e.message)
  } finally {
    generatingPrompt.value = false
  }
}

async function submitVideo() {
  if (!videoPrompt.value) return

  submittingVideo.value = true
  try {
    const result = await $fetch<any>('/api/video/submit', {
      method: 'POST',
      body: {
        projectId: projectId.value,
        promptRecordId: videoPrompt.value.id,
        fittedAudioAssetId: fittedAudio.value?.id,
        duration: duration.value,
        aspectRatio: aspectRatio.value,
      },
    })

    videoJobId.value = result.jobId
    await pollVideoJob(result.jobId)
  } catch (e: any) {
    alert('Failed to submit video: ' + e.message)
  } finally {
    submittingVideo.value = false
  }
}

async function pollJob(jobId: string) {
  const maxAttempts = 60
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise(resolve => setTimeout(resolve, 2000))
    const job = await $fetch<any>(`/api/jobs/${jobId}`)
    if (job.status === 'completed' || job.status === 'needs_review') return
    if (job.status === 'failed') throw new Error(job.last_error || 'Job failed')
  }
  throw new Error('Job timeout')
}

async function pollVideoJob(jobId: string) {
  const maxAttempts = 120
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise(resolve => setTimeout(resolve, 5000))

    const job = await $fetch<any>(`/api/jobs/${jobId}`)
    videoJob.value = job

    if (job.status === 'needs_review' || job.status === 'completed') {
      if (job.result_asset_id) {
        videoAsset.value = await $fetch<any>(`/api/assets/${job.result_asset_id}`)
      }
      return
    }

    if (job.status === 'failed') {
      throw new Error(job.last_error || 'Job failed')
    }
  }
  throw new Error('Job timeout')
}

function formatSize(bytes: number): string {
  if (!bytes) return ''
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

async function approve() {
  if (!videoJobId.value) return
  try {
    await $fetch(`/api/reviews/${videoJobId.value}/approve`, { method: 'POST' })
    alert('Video approved!')
  } catch (e: any) {
    alert('Failed to approve: ' + e.message)
  }
}

async function reject() {
  if (!videoJobId.value) return
  try {
    await $fetch(`/api/reviews/${videoJobId.value}/reject`, { method: 'POST' })
    alert('Video rejected')
  } catch (e: any) {
    alert('Failed to reject: ' + e.message)
  }
}

onMounted(() => {
  projectId.value = localStorage.getItem('clipcraft_selected_project') || ''
  fetchScenes()
  fetchLatestVideoPrompt()
  fetchFittedAudio()
})
</script>

<style scoped>
.video-page {
  max-width: 1200px;
}

.section {
  margin-bottom: 2rem;
  padding: 1.5rem;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
}

.section h2 {
  font-size: 1.125rem;
  margin: 0 0 1rem;
}

.form-group {
  margin-bottom: 1rem;
}

.form-group label {
  display: block;
  font-size: 0.875rem;
  font-weight: 500;
  margin-bottom: 0.25rem;
}

.form-group input,
.form-group select,
.select {
  padding: 0.5rem;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 0.875rem;
  width: 100%;
  max-width: 300px;
}

.form-row {
  display: flex;
  gap: 1rem;
}

.prompt-preview {
  margin-top: 1rem;
  padding: 1rem;
  background: #f5f5f5;
  border-radius: 6px;
}

.prompt-preview h3 {
  margin: 0 0 0.5rem;
  font-size: 0.9375rem;
}

.prompt-preview pre {
  margin: 0;
  white-space: pre-wrap;
  font-size: 0.8125rem;
  max-height: 300px;
  overflow-y: auto;
}

.meta {
  display: flex;
  gap: 1rem;
  margin-top: 0.5rem;
  font-size: 0.75rem;
  color: #888;
}

.audio-info {
  margin-bottom: 1rem;
  padding: 0.5rem;
  background: #e8f5e9;
  border-radius: 4px;
  font-size: 0.875rem;
}

.job-status {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1rem;
}

.status-badge {
  padding: 0.25rem 0.75rem;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
}

.status-badge.queued { background: #e3f2fd; color: #1565c0; }
.status-badge.running { background: #fff3e0; color: #e65100; }
.status-badge.completed { background: #e8f5e9; color: #2e7d32; }
.status-badge.needs_review { background: #fff3e0; color: #e65100; }
.status-badge.failed { background: #ffebee; color: #c62828; }

.poll-info {
  font-size: 0.75rem;
  color: #888;
}

.video-preview {
  margin-top: 1rem;
}

.video-player {
  width: 100%;
  max-height: 500px;
  border-radius: 6px;
  margin-bottom: 1rem;
}

.actions {
  display: flex;
  gap: 0.5rem;
  margin-top: 1rem;
}

.lineage {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.lineage-node {
  padding: 0.75rem;
  background: #f5f5f5;
  border-radius: 6px;
  text-align: center;
  min-width: 100px;
}

.lineage-node.active {
  background: #e3f2fd;
  border: 1px solid #1976d2;
}

.node-label {
  display: block;
  font-size: 0.6875rem;
  color: #888;
  text-transform: uppercase;
}

.node-value {
  display: block;
  font-size: 0.8125rem;
  font-weight: 500;
  margin-top: 0.25rem;
}

.lineage-arrow {
  font-size: 1.25rem;
  color: #888;
}

.btn-primary {
  background: #1976d2;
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
