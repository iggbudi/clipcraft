<template>
  <div class="reference-studio">
    <div class="studio-header">
      <h2>{{ title }}</h2>
      <div class="actions">
        <button class="btn-secondary" @click="selectAll">Select All</button>
        <button class="btn-secondary" @click="clearSelection">Clear</button>
        <button
          class="btn-primary"
          :disabled="selectedRefs.length === 0 || generatingPrompt"
          @click="generatePrompt"
        >
          {{ generatingPrompt ? 'Generating...' : 'Generate Prompt' }}
        </button>
      </div>
    </div>

    <!-- Reference Selection -->
    <div class="references-section">
      <h3>References ({{ selectedRefs.length }}/{{ references.length }} selected)</h3>
      <div class="references-grid">
        <MediaCard
          v-for="ref in references"
          :key="ref.id"
          :asset="ref"
          :selectable="true"
          :selected="selectedRefs.includes(ref.id)"
          @select="toggleSelection(ref.id)"
        />
      </div>
      <div v-if="references.length === 0" class="empty-state">
        <p>No {{ type }} references uploaded yet</p>
      </div>
    </div>

    <!-- Generated Prompt -->
    <div v-if="latestPrompt" class="prompt-section">
      <h3>Generated Prompt</h3>
      <div class="prompt-content">
        <pre>{{ latestPrompt.output_text }}</pre>
      </div>
      <div class="prompt-meta">
        <span>Model: {{ latestPrompt.model }}</span>
        <span>Provider: {{ latestPrompt.provider }}</span>
      </div>
      <button
        class="btn-primary"
        :disabled="generatingImage"
        @click="generateImage"
      >
        {{ generatingImage ? 'Generating...' : 'Generate Image' }}
      </button>
    </div>

    <!-- Generated Image -->
    <div v-if="latestImage" class="image-section">
      <h3>Generated {{ title }} Sheet</h3>
      <div class="image-preview">
        <img :src="latestImage.url" :alt="latestImage.filename" />
      </div>
      <div class="image-actions">
        <button class="btn-success" @click="approve">✓ Approve</button>
        <button class="btn-danger" @click="reject">✗ Reject</button>
        <button class="btn-secondary" @click="generateImage">↻ Regenerate</button>
      </div>
      <div class="image-meta">
        <span>Filename: {{ latestImage.filename }}</span>
        <span>Size: {{ formatSize(latestImage.size) }}</span>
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

const title = computed(() => {
  const titles: Record<string, string> = {
    character: 'Character',
    product: 'Product',
    environment: 'Environment',
  }
  return titles[props.type] || props.type
})

const references = ref<any[]>([])
const selectedRefs = ref<string[]>([])
const latestPrompt = ref<any>(null)
const latestImage = ref<any>(null)
const generatingPrompt = ref(false)
const generatingImage = ref(false)

async function fetchReferences() {
  try {
    const typeMap: Record<string, string> = {
      character: 'actor',
      product: 'product',
      environment: 'place',
    }
    const assetType = typeMap[props.type] || props.type
    const data = await $fetch<any[]>(`/api/assets?projectId=${props.projectId}&type=${assetType}`)
    references.value = data
  } catch (e) {
    console.error('Failed to fetch references:', e)
  }
}

async function fetchLatestPrompt() {
  try {
    const data = await $fetch<any[]>(`/api/prompt-records?projectId=${props.projectId}`)
    const templateKey = `${props.type}_sheet_prompt_v1`
    const prompts = data.filter(p => p.template_key === templateKey)
    if (prompts.length > 0) {
      latestPrompt.value = prompts[0]
    }
  } catch (e) {
    console.error('Failed to fetch prompts:', e)
  }
}

function toggleSelection(id: string) {
  const index = selectedRefs.value.indexOf(id)
  if (index === -1) {
    selectedRefs.value.push(id)
  } else {
    selectedRefs.value.splice(index, 1)
  }
}

function selectAll() {
  selectedRefs.value = references.value.map(r => r.id)
}

function clearSelection() {
  selectedRefs.value = []
}

async function generatePrompt() {
  generatingPrompt.value = true
  try {
    // Build references context
    const refs: Record<string, string> = {}
    for (const refId of selectedRefs.value) {
      const ref = references.value.find(r => r.id === refId)
      if (ref) {
        refs[ref.filename] = `Image: ${ref.url}`
      }
    }

    const result = await $fetch<any>('/api/prompts/' + props.type, {
      method: 'POST',
      body: {
        projectId: props.projectId,
        references: refs,
        referenceIds: selectedRefs.value,
      },
    })

    // Wait a bit and fetch the latest prompt
    await new Promise(resolve => setTimeout(resolve, 2000))
    await fetchLatestPrompt()
  } catch (e: any) {
    alert('Failed to generate prompt: ' + e.message)
  } finally {
    generatingPrompt.value = false
  }
}

async function generateImage() {
  if (!latestPrompt.value) {
    alert('Generate a prompt first')
    return
  }

  generatingImage.value = true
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

    // Poll for completion
    await pollJob(result.jobId)
  } catch (e: any) {
    alert('Failed to generate image: ' + e.message)
  } finally {
    generatingImage.value = false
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
      await $fetch(`/api/reviews/${imageJob.id}/approve`, { method: 'POST' })
      alert('Image approved!')
    }
  } catch (e: any) {
    alert('Failed to approve: ' + e.message)
  }
}

async function reject() {
  if (!latestImage.value) return
  try {
    const jobs = await $fetch<any[]>(`/api/jobs?projectId=${props.projectId}`)
    const imageJob = jobs.find(j => j.result_asset_id === latestImage.value.id)
    if (imageJob) {
      await $fetch(`/api/reviews/${imageJob.id}/reject`, { method: 'POST' })
      alert('Image rejected')
    }
  } catch (e: any) {
    alert('Failed to reject: ' + e.message)
  }
}

function formatSize(bytes: number): string {
  if (!bytes) return ''
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

onMounted(() => {
  fetchReferences()
  fetchLatestPrompt()
})
</script>

<style scoped>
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

.image-meta {
  display: flex;
  gap: 1rem;
  font-size: 0.75rem;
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
