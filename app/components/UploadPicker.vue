<template>
  <div class="upload-picker">
    <div class="source-tabs" role="tablist" aria-label="Sumber aset">
      <button type="button" role="tab" :aria-selected="sourceMode === 'upload'" :class="{ active: sourceMode === 'upload' }" @click="sourceMode = 'upload'">Unggah baru</button>
      <button type="button" role="tab" :aria-selected="sourceMode === 'library'" :class="{ active: sourceMode === 'library' }" @click="sourceMode = 'library'">Dari pustaka</button>
    </div>

    <div
      v-if="sourceMode === 'upload'"
      class="drop-zone"
      :class="{ dragging: isDragging }"
      @dragover.prevent="isDragging = true"
      @dragleave="isDragging = false"
      @drop.prevent="handleDrop"
      @click="triggerFileInput"
    >
      <div class="drop-content">
        <span class="icon">📁</span>
        <p class="label">{{ label || 'Drop file here or click to upload' }}</p>
        <p class="hint">Max 20MB • Images, Audio, Video</p>
      </div>
    </div>

    <AssetLibraryPicker
      v-else
      :project-id="projectId"
      :type="libraryType"
      :accept="accept"
      @selected="handleLibrarySelected"
    />

    <input
      ref="fileInput"
      type="file"
      :accept="accept || 'image/*,audio/*,video/*'"
      style="display: none"
      @change="handleFileSelect"
    />

    <div v-if="uploading" class="progress-bar">
      <div class="progress-fill" :style="{ width: progress + '%' }"></div>
      <span class="progress-text">{{ progress }}%</span>
    </div>

    <div v-if="error" class="error-message">{{ error }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

const MAX_UPLOAD_SIZE = 20 * 1024 * 1024
const ALLOWED_UPLOADS: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/gif': ['.gif'],
  'image/webp': ['.webp'],
  'audio/mpeg': ['.mp3'],
  'audio/mp3': ['.mp3'],
  'video/mp4': ['.mp4'],
}

const props = defineProps<{
  projectId: string
  type?: string
  accept?: string
  label?: string
}>()

const emit = defineEmits<{
  uploaded: [asset: any]
}>()

const fileInput = ref<HTMLInputElement | null>(null)
const isDragging = ref(false)
const uploading = ref(false)
const progress = ref(0)
const error = ref<string | null>(null)
const sourceMode = ref<'upload' | 'library'>('upload')
const libraryType = computed(() => {
  const type = props.type || 'extra'
  return ['actor', 'product', 'place', 'extra'].includes(type) ? type as 'actor' | 'product' | 'place' | 'extra' : 'extra'
})

function handleLibrarySelected(asset: any) {
  emit('uploaded', asset)
  sourceMode.value = 'upload'
}

function triggerFileInput() {
  fileInput.value?.click()
}

async function handleDrop(e: DragEvent) {
  isDragging.value = false
  const files = e.dataTransfer?.files
  if (files && files.length > 0) {
    await uploadFile(files[0]!)
  }
}

async function handleFileSelect(e: Event) {
  const target = e.target as HTMLInputElement
  const files = target.files
  if (files && files.length > 0) {
    await uploadFile(files[0]!)
  }
  // Reset input
  target.value = ''
}

async function uploadFile(file: File) {
  error.value = null

  const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
  const allowedExtensions = ALLOWED_UPLOADS[String(file.type || '').toLowerCase()]
  if (!allowedExtensions?.includes(extension)) {
    error.value = 'Format tidak didukung. Gunakan JPG, PNG, GIF, WebP, MP3, atau MP4.'
    return
  }
  if (file.size > MAX_UPLOAD_SIZE) {
    error.value = 'File terlalu besar. Ukuran maksimal 20MB.'
    return
  }
  if (!props.projectId) {
    error.value = 'Project belum siap. Muat ulang halaman lalu coba lagi.'
    return
  }

  uploading.value = true
  progress.value = 0
  let progressInterval: ReturnType<typeof setInterval> | null = null

  try {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('projectId', props.projectId)
    formData.append('type', props.type || 'extra')

    // Simulate progress (since we can't track real upload progress easily)
    progressInterval = setInterval(() => {
      if (progress.value < 90) {
        progress.value += 10
      }
    }, 100)

    const response = await $fetch('/api/assets/upload', {
      method: 'POST',
      body: formData,
    })

    progress.value = 100

    // Emit success
    emit('uploaded', response)

    // Reset after a moment
    setTimeout(() => {
      uploading.value = false
      progress.value = 0
    }, 1000)

  } catch (e: any) {
    const responseMessage = e?.data?.message || e?.data?.statusMessage || e?.statusMessage
    error.value = responseMessage || (e?.cause ? 'Koneksi upload terputus. Periksa server atau jaringan, lalu coba lagi.' : e?.message) || 'Upload gagal.'
    uploading.value = false
    progress.value = 0
  } finally {
    if (progressInterval) clearInterval(progressInterval)
  }
}
</script>

<style scoped>
.upload-picker {
  width: 100%;
}

.source-tabs{display:grid;grid-template-columns:1fr 1fr;gap:.35rem;margin-bottom:.6rem;padding:.25rem;border-radius:8px;background:#eef2f7}.source-tabs button{padding:.5rem;border:0;border-radius:6px;background:transparent;color:#64748b;font-size:.75rem;font-weight:700;cursor:pointer}.source-tabs button.active{background:#fff;color:var(--color-primary);box-shadow:0 1px 4px rgba(15,23,42,.1)}

.drop-zone {
  border: 2px dashed #ccc;
  border-radius: 8px;
  padding: 2rem;
  text-align: center;
  cursor: pointer;
  transition: all 0.2s;
  background: #fafafa;
}

.drop-zone:hover,
.drop-zone.dragging {
  border-color: #666;
  background: #f0f0f0;
}

.drop-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}

.icon {
  font-size: 2rem;
}

.label {
  margin: 0;
  font-weight: 500;
  color: #333;
}

.hint {
  margin: 0;
  font-size: 0.75rem;
  color: #888;
}

.progress-bar {
  margin-top: 0.5rem;
  height: 24px;
  background: #e0e0e0;
  border-radius: 12px;
  overflow: hidden;
  position: relative;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #4caf50, #8bc34a);
  transition: width 0.3s;
  border-radius: 12px;
}

.progress-text {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: 0.75rem;
  font-weight: 600;
  color: #333;
}

.error-message {
  margin-top: 0.5rem;
  padding: 0.5rem;
  background: #ffebee;
  color: #c62828;
  border-radius: 4px;
  font-size: 0.875rem;
}
</style>
