<template>
  <div class="upload-picker">
    <div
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
import { ref } from 'vue'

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

function triggerFileInput() {
  fileInput.value?.click()
}

async function handleDrop(e: DragEvent) {
  isDragging.value = false
  const files = e.dataTransfer?.files
  if (files && files.length > 0) {
    await uploadFile(files[0])
  }
}

async function handleFileSelect(e: Event) {
  const target = e.target as HTMLInputElement
  const files = target.files
  if (files && files.length > 0) {
    await uploadFile(files[0])
  }
  // Reset input
  target.value = ''
}

async function uploadFile(file: File) {
  error.value = null
  uploading.value = true
  progress.value = 0

  try {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('projectId', props.projectId)
    formData.append('type', props.type || 'extra')

    // Simulate progress (since we can't track real upload progress easily)
    const progressInterval = setInterval(() => {
      if (progress.value < 90) {
        progress.value += 10
      }
    }, 100)

    const response = await $fetch('/api/assets/upload', {
      method: 'POST',
      body: formData,
    })

    clearInterval(progressInterval)
    progress.value = 100

    // Emit success
    emit('uploaded', response)

    // Reset after a moment
    setTimeout(() => {
      uploading.value = false
      progress.value = 0
    }, 1000)

  } catch (e: any) {
    error.value = e.message || 'Upload failed'
    uploading.value = false
    progress.value = 0
  }
}
</script>

<style scoped>
.upload-picker {
  width: 100%;
}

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
