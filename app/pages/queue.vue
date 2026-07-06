<template>
  <div class="queue-page">
    <h1>Queue</h1>
    <p>Job status, retry, approve, reject, delete.</p>

    <!-- Filters -->
    <div class="filters">
      <select v-model="filterStatus" class="filter-select">
        <option value="">All Status</option>
        <option value="queued">Queued</option>
        <option value="running">Running</option>
        <option value="completed">Completed</option>
        <option value="failed">Failed</option>
        <option value="needs_review">Needs Review</option>
      </select>

      <select v-model="filterKind" class="filter-select">
        <option value="">All Types</option>
        <option value="prompt_character">Prompt: Character</option>
        <option value="prompt_product">Prompt: Product</option>
        <option value="prompt_environment">Prompt: Environment</option>
        <option value="prompt_scene">Prompt: Scene</option>
        <option value="prompt_storyboard">Prompt: Storyboard</option>
        <option value="prompt_audio_script">Prompt: Audio Script</option>
        <option value="prompt_video">Prompt: Video</option>
        <option value="image">Image</option>
        <option value="audio">Audio</option>
        <option value="audio_fit">Audio Fit</option>
        <option value="video">Video</option>
      </select>

      <div class="bulk-actions">
        <button class="btn-small" @click="retryAllFailed">Retry All Failed</button>
        <button class="btn-small btn-danger" @click="deleteAllCompleted">Delete All Completed</button>
      </div>
    </div>

    <!-- Jobs Table -->
    <div v-if="loading" class="loading">Loading jobs...</div>

    <div v-else-if="filteredJobs.length === 0" class="empty-state">
      <span class="icon">📋</span>
      <p>No jobs found</p>
    </div>

    <div v-else class="jobs-table-wrapper">
      <table class="jobs-table">
        <thead>
          <tr>
            <th>Kind</th>
            <th>Status</th>
            <th>Created</th>
            <th>Provider</th>
            <th>Output</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="job in filteredJobs" :key="job.id" :class="job.status">
            <td>
              <span class="kind-badge">{{ formatKind(job.kind) }}</span>
            </td>
            <td>
              <span class="status-badge" :class="job.status">
                {{ job.status }}
              </span>
            </td>
            <td class="date-cell">{{ formatDate(job.created_at) }}</td>
            <td>{{ job.metadata?.provider || '-' }}</td>
            <td>
              <span v-if="job.result_asset_id" class="output-link" @click="previewOutput(job)">
                View Output
              </span>
              <span v-else-if="job.last_error" class="error-text" :title="job.last_error">
                Error
              </span>
              <span v-else>-</span>
            </td>
            <td class="actions-cell">
              <button v-if="job.status === 'failed'" class="btn-small" @click="retryJob(job.id)" title="Retry">
                ↻
              </button>
              <button v-if="job.status === 'needs_review'" class="btn-small btn-success" @click="approveJob(job.id)" title="Approve">
                ✓
              </button>
              <button v-if="job.status === 'needs_review'" class="btn-small btn-danger" @click="rejectJob(job.id)" title="Reject">
                ✗
              </button>
              <button class="btn-small btn-danger" @click="deleteJob(job.id)" title="Delete">
                🗑
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Preview Modal -->
    <div v-if="previewAsset" class="modal-overlay" @click.self="previewAsset = null">
      <div class="modal">
        <h2>Output Preview</h2>
        <div class="preview-content">
          <img v-if="previewAsset.mime?.startsWith('image/')" :src="previewAsset.url" alt="Preview" />
          <audio v-else-if="previewAsset.mime?.startsWith('audio/')" controls :src="previewAsset.url"></audio>
          <video v-else-if="previewAsset.mime?.startsWith('video/')" controls :src="previewAsset.url"></video>
        </div>
        <div class="preview-meta">
          <span>Filename: {{ previewAsset.filename }}</span>
          <span>Type: {{ previewAsset.mime }}</span>
        </div>
        <button class="btn-secondary" @click="previewAsset = null">Close</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'

const jobs = ref<any[]>([])
const loading = ref(true)
const filterStatus = ref('')
const filterKind = ref('')
const previewAsset = ref<any>(null)
let refreshInterval: NodeJS.Timeout | null = null

const filteredJobs = computed(() => {
  return jobs.value.filter(job => {
    if (filterStatus.value && job.status !== filterStatus.value) return false
    if (filterKind.value && job.kind !== filterKind.value) return false
    return true
  })
})

async function fetchJobs() {
  try {
    const data = await $fetch<any[]>('/api/jobs')
    jobs.value = data
  } catch (e) {
    console.error('Failed to fetch jobs:', e)
  } finally {
    loading.value = false
  }
}

function formatKind(kind: string): string {
  const map: Record<string, string> = {
    'prompt_character': 'Character',
    'prompt_product': 'Product',
    'prompt_environment': 'Environment',
    'prompt_scene': 'Scene',
    'prompt_storyboard': 'Storyboard',
    'prompt_audio_script': 'Audio Script',
    'prompt_video': 'Video Prompt',
    'image': 'Image',
    'audio': 'Audio',
    'audio_fit': 'Audio Fit',
    'video': 'Video',
  }
  return map[kind] || kind
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr)
  return date.toLocaleString()
}

async function retryJob(jobId: string) {
  try {
    await $fetch(`/api/jobs/${jobId}/retry`, { method: 'POST' })
    await fetchJobs()
  } catch (e: any) {
    alert('Failed to retry: ' + e.message)
  }
}

async function deleteJob(jobId: string) {
  if (!confirm('Delete this job?')) return
  try {
    await $fetch(`/api/jobs/${jobId}`, { method: 'DELETE' })
    await fetchJobs()
  } catch (e: any) {
    alert('Failed to delete: ' + e.message)
  }
}

async function approveJob(jobId: string) {
  try {
    await $fetch(`/api/reviews/${jobId}/approve`, { method: 'POST' })
    await fetchJobs()
  } catch (e: any) {
    alert('Failed to approve: ' + e.message)
  }
}

async function rejectJob(jobId: string) {
  try {
    await $fetch(`/api/reviews/${jobId}/reject`, { method: 'POST' })
    await fetchJobs()
  } catch (e: any) {
    alert('Failed to reject: ' + e.message)
  }
}

async function retryAllFailed() {
  const failed = jobs.value.filter(j => j.status === 'failed')
  if (failed.length === 0) {
    alert('No failed jobs to retry')
    return
  }
  if (!confirm(`Retry ${failed.length} failed jobs?`)) return

  for (const job of failed) {
    await retryJob(job.id)
  }
}

async function deleteAllCompleted() {
  const completed = jobs.value.filter(j => j.status === 'completed')
  if (completed.length === 0) {
    alert('No completed jobs to delete')
    return
  }
  if (!confirm(`Delete ${completed.length} completed jobs?`)) return

  for (const job of completed) {
    await deleteJob(job.id)
  }
}

async function previewOutput(job: any) {
  if (!job.result_asset_id) return
  try {
    previewAsset.value = await $fetch(`/api/assets/${job.result_asset_id}`)
  } catch (e: any) {
    alert('Failed to load preview: ' + e.message)
  }
}

onMounted(() => {
  fetchJobs()
  // Auto-refresh every 5 seconds
  refreshInterval = setInterval(fetchJobs, 5000)
})

onUnmounted(() => {
  if (refreshInterval) {
    clearInterval(refreshInterval)
  }
})
</script>

<style scoped>
.queue-page {
  max-width: 1200px;
}

.filters {
  display: flex;
  gap: 1rem;
  align-items: center;
  margin-bottom: 1.5rem;
  flex-wrap: wrap;
}

.filter-select {
  padding: 0.5rem 1rem;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 0.875rem;
}

.bulk-actions {
  margin-left: auto;
  display: flex;
  gap: 0.5rem;
}

.loading,
.empty-state {
  text-align: center;
  padding: 3rem;
  color: #888;
}

.empty-state .icon {
  font-size: 3rem;
  display: block;
  margin-bottom: 1rem;
}

.jobs-table-wrapper {
  overflow-x: auto;
}

.jobs-table {
  width: 100%;
  border-collapse: collapse;
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
}

.jobs-table th,
.jobs-table td {
  padding: 0.75rem 1rem;
  text-align: left;
  border-bottom: 1px solid #e0e0e0;
}

.jobs-table th {
  background: #f5f5f5;
  font-weight: 600;
  font-size: 0.8125rem;
  text-transform: uppercase;
  color: #666;
}

.jobs-table tr:hover {
  background: #f9f9f9;
}

.jobs-table tr.failed {
  background: #fff5f5;
}

.jobs-table tr.needs_review {
  background: #fff8e1;
}

.kind-badge {
  font-size: 0.75rem;
  padding: 0.125rem 0.5rem;
  background: #e3f2fd;
  color: #1565c0;
  border-radius: 4px;
}

.status-badge {
  font-size: 0.6875rem;
  padding: 0.125rem 0.5rem;
  border-radius: 4px;
  font-weight: 600;
  text-transform: uppercase;
}

.status-badge.queued { background: #e3f2fd; color: #1565c0; }
.status-badge.running { background: #fff3e0; color: #e65100; }
.status-badge.completed { background: #e8f5e9; color: #2e7d32; }
.status-badge.needs_review { background: #fff3e0; color: #e65100; }
.status-badge.failed { background: #ffebee; color: #c62828; }

.date-cell {
  font-size: 0.8125rem;
  color: #666;
}

.output-link {
  color: #1976d2;
  cursor: pointer;
  font-size: 0.8125rem;
}

.output-link:hover {
  text-decoration: underline;
}

.error-text {
  color: #c62828;
  font-size: 0.8125rem;
  cursor: help;
}

.actions-cell {
  display: flex;
  gap: 0.25rem;
}

.btn-small {
  background: #f5f5f5;
  color: #333;
  border: 1px solid #ddd;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.75rem;
}

.btn-small.btn-success {
  background: #4caf50;
  color: #fff;
  border-color: #4caf50;
}

.btn-small.btn-danger {
  background: #f44336;
  color: #fff;
  border-color: #f44336;
}

.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0,0,0,0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal {
  background: #fff;
  border-radius: 8px;
  padding: 1.5rem;
  max-width: 600px;
  width: 90%;
}

.modal h2 {
  margin: 0 0 1rem;
}

.preview-content {
  margin-bottom: 1rem;
}

.preview-content img,
.preview-content video {
  max-width: 100%;
  max-height: 400px;
  border-radius: 6px;
}

.preview-content audio {
  width: 100%;
}

.preview-meta {
  display: flex;
  gap: 1rem;
  font-size: 0.75rem;
  color: #888;
  margin-bottom: 1rem;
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
</style>
