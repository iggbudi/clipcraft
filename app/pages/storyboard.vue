<template>
  <div class="storyboard-page">
    <h1>Storyboard Studio</h1>
    <p>Storyboard prompt and image generation.</p>

    <!-- Scene Selection -->
    <section class="section">
      <h2>Select Scene</h2>
      <div v-if="scenes.length === 0" class="empty-state">
        <p>No scenes available. Generate scenes first in Scene Studio.</p>
      </div>
      <div v-else class="scenes-list">
        <div
          v-for="scene in scenes"
          :key="scene.id"
          class="scene-option"
          :class="{ selected: selectedScene?.id === scene.id }"
          @click="selectedScene = scene"
        >
          <input
            type="radio"
            name="scene"
            :checked="selectedScene?.id === scene.id"
          />
          <div>
            <strong>{{ scene.concept || 'Untitled' }}</strong>
            <p v-if="scene.dialogue">{{ scene.dialogue.substring(0, 100) }}...</p>
          </div>
          <span v-if="scene.selected" class="selected-badge">SELECTED</span>
        </div>
      </div>
    </section>

    <!-- Generate Storyboard Prompt -->
    <section v-if="selectedScene" class="section">
      <h2>Storyboard Prompt</h2>
      <button
        class="btn-primary"
        :disabled="generatingPrompt"
        @click="generateStoryboardPrompt"
      >
        {{ generatingPrompt ? 'Generating...' : 'Generate Storyboard Prompt' }}
      </button>

      <div v-if="latestPrompt" class="prompt-preview">
        <pre>{{ latestPrompt.output_text }}</pre>
        <div class="prompt-meta">
          <span>Model: {{ latestPrompt.model }}</span>
          <span>Provider: {{ latestPrompt.provider }}</span>
        </div>
      </div>
    </section>

    <!-- Generate Storyboard Image -->
    <section v-if="latestPrompt" class="section">
      <h2>Storyboard Image</h2>
      <button
        class="btn-primary"
        :disabled="generatingImage"
        @click="generateStoryboardImage"
      >
        {{ generatingImage ? 'Generating...' : 'Generate Storyboard Image' }}
      </button>

      <div v-if="latestImage" class="image-preview">
        <img :src="latestImage.url" alt="Storyboard" />
        <div class="image-actions">
          <button class="btn-success" @click="approve">✓ Approve</button>
          <button class="btn-danger" @click="reject">✗ Reject</button>
          <button class="btn-secondary" @click="generateStoryboardImage">↻ Regenerate</button>
        </div>
      </div>
    </section>

    <!-- Lineage -->
    <section v-if="selectedScene" class="section">
      <h2>Lineage</h2>
      <div class="lineage">
        <div class="lineage-node">
          <span class="node-label">Scene</span>
          <span class="node-value">{{ selectedScene.concept }}</span>
        </div>
        <div class="lineage-arrow">→</div>
        <div class="lineage-node" :class="{ active: latestPrompt }">
          <span class="node-label">Prompt</span>
          <span class="node-value">{{ latestPrompt ? 'Generated' : 'Pending' }}</span>
        </div>
        <div class="lineage-arrow">→</div>
        <div class="lineage-node" :class="{ active: latestImage }">
          <span class="node-label">Image</span>
          <span class="node-value">{{ latestImage ? 'Generated' : 'Pending' }}</span>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'

const projectId = ref('')
const scenes = ref<any[]>([])
const selectedScene = ref<any>(null)
const latestPrompt = ref<any>(null)
const latestImage = ref<any>(null)
const generatingPrompt = ref(false)
const generatingImage = ref(false)

async function fetchScenes() {
  if (!projectId.value) return
  try {
    const data = await $fetch<any[]>(`/api/scenes?projectId=${projectId.value}`)
    scenes.value = data
    // Auto-select the selected scene
    const selected = data.find(s => s.selected)
    if (selected) {
      selectedScene.value = selected
    }
  } catch (e) {
    console.error('Failed to fetch scenes:', e)
  }
}

async function fetchLatestPrompt() {
  if (!projectId.value) return
  try {
    const data = await $fetch<any[]>(`/api/prompt-records?projectId=${projectId.value}`)
    const prompts = data.filter(p => p.template_key === 'storyboard_prompt_v1')
    if (prompts.length > 0) {
      latestPrompt.value = prompts[0]
    }
  } catch (e) {
    console.error('Failed to fetch prompts:', e)
  }
}

async function fetchLatestImage() {
  if (!projectId.value) return
  try {
    const assets = await $fetch<any[]>(`/api/assets?projectId=${projectId.value}&type=generated`)
    const storyboardImage = assets.find(asset => {
      const metadata = safeJsonParse(asset.metadata, {})
      return metadata.imageType === 'storyboard'
    })

    if (storyboardImage) {
      latestImage.value = storyboardImage
    }
  } catch (e) {
    console.error('Failed to fetch storyboard image:', e)
  }
}

async function generateStoryboardPrompt() {
  if (!selectedScene.value) return

  generatingPrompt.value = true
  try {
    const result = await $fetch<any>('/api/prompts/storyboard', {
      method: 'POST',
      body: {
        projectId: projectId.value,
        userInput: `Generate a storyboard prompt for the following scene:\n\nConcept: ${selectedScene.value.concept}\nDialogue: ${selectedScene.value.dialogue}\nTimeline: ${JSON.stringify(selectedScene.value.timeline)}`,
      },
    })

    // Poll for completion
    await pollJob(result.jobId)
    await fetchLatestPrompt()
  } catch (e: any) {
    alert('Failed to generate prompt: ' + e.message)
  } finally {
    generatingPrompt.value = false
  }
}

async function generateStoryboardImage() {
  if (!latestPrompt.value) return

  generatingImage.value = true
  try {
    const result = await $fetch<any>('/api/generate/image', {
      method: 'POST',
      body: {
        projectId: projectId.value,
        imageType: 'storyboard',
        promptRecordId: latestPrompt.value.id,
        referenceAssetIds: [],
      },
    })

    // Poll for completion
    const job = await pollJob(result.jobId)

    // Fetch the generated image
    if (job.result_asset_id) {
      latestImage.value = await $fetch<any>(`/api/assets/${job.result_asset_id}`)
    } else {
      await fetchLatestImage()
    }
  } catch (e: any) {
    alert('Failed to generate image: ' + e.message)
  } finally {
    generatingImage.value = false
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

function safeJsonParse(value: string | null, fallback: any) {
  if (!value) return fallback
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

async function approve() {
  if (!latestImage.value) return
  try {
    const jobs = await $fetch<any[]>(`/api/jobs?projectId=${projectId.value}`)
    const imageJob = jobs.find(j => j.result_asset_id === latestImage.value.id)
    if (imageJob) {
      await $fetch(`/api/reviews/${imageJob.id}/approve`, { method: 'POST' })
      alert('Storyboard approved!')
    }
  } catch (e: any) {
    alert('Failed to approve: ' + e.message)
  }
}

async function reject() {
  if (!latestImage.value) return
  try {
    const jobs = await $fetch<any[]>(`/api/jobs?projectId=${projectId.value}`)
    const imageJob = jobs.find(j => j.result_asset_id === latestImage.value.id)
    if (imageJob) {
      await $fetch(`/api/reviews/${imageJob.id}/reject`, { method: 'POST' })
      alert('Storyboard rejected')
    }
  } catch (e: any) {
    alert('Failed to reject: ' + e.message)
  }
}

onMounted(() => {
  projectId.value = localStorage.getItem('clipcraft_selected_project') || ''
  fetchScenes()
  fetchLatestPrompt()
  fetchLatestImage()
})
</script>

<style scoped>
.storyboard-page {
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
  font-size: 1.125rem;
  margin: 0 0 1rem;
}

.scenes-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.scene-option {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  cursor: pointer;
}

.scene-option:hover {
  background: #f5f5f5;
}

.scene-option.selected {
  border-color: #1976d2;
  background: #f8f9ff;
}

.scene-option strong {
  display: block;
  margin-bottom: 0.25rem;
}

.scene-option p {
  margin: 0;
  font-size: 0.8125rem;
  color: #666;
}

.selected-badge {
  margin-left: auto;
  font-size: 0.6875rem;
  background: #1976d2;
  color: #fff;
  padding: 0.125rem 0.5rem;
  border-radius: 4px;
  font-weight: 600;
}

.prompt-preview {
  margin-top: 1rem;
  background: #f5f5f5;
  padding: 1rem;
  border-radius: 6px;
}

.prompt-preview pre {
  margin: 0;
  white-space: pre-wrap;
  font-size: 0.8125rem;
  max-height: 200px;
  overflow-y: auto;
}

.prompt-meta {
  display: flex;
  gap: 1rem;
  margin-top: 0.5rem;
  font-size: 0.75rem;
  color: #888;
}

.image-preview {
  margin-top: 1rem;
}

.image-preview img {
  max-width: 100%;
  max-height: 400px;
  border-radius: 6px;
  margin-bottom: 1rem;
}

.image-actions {
  display: flex;
  gap: 0.5rem;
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

.empty-state {
  text-align: center;
  padding: 2rem;
  color: #888;
}
</style>
