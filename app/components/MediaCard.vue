<template>
  <div class="media-card" :class="{ selected, selectable }" @click="handleSelect">
    <div class="preview">
      <!-- Image preview -->
      <div v-if="!mediaAvailable" class="preview-missing" role="status">
        <span class="icon" aria-hidden="true">⚠</span>
        <span>Berkas tidak tersedia</span>
      </div>

      <img
        v-else-if="isImage"
        :src="asset.url"
        :alt="asset.filename"
        class="preview-image"
      />

      <!-- Audio preview -->
      <div v-else-if="isAudio" class="preview-audio">
        <span class="icon">🎵</span>
        <audio controls :src="asset.url" @click.stop></audio>
      </div>

      <!-- Video preview -->
      <video
        v-else-if="isVideo"
        :src="asset.url"
        controls
        class="preview-video"
        @click.stop
      ></video>

      <!-- Unknown type -->
      <div v-else class="preview-unknown">
        <span class="icon">📄</span>
      </div>

      <!-- Selection indicator -->
      <div v-if="selectable" class="select-indicator">
        <span v-if="selected">✓</span>
      </div>
    </div>

    <div class="info">
      <p class="filename" :title="asset.filename">{{ asset.filename }}</p>
      <div class="meta">
        <span class="type-badge">{{ asset.type }}</span>
        <span class="size">{{ formatSize(asset.size) }}</span>
      </div>
    </div>

    <div v-if="showActions" class="actions">
      <select
        v-if="showAssign"
        class="assign-select"
        :value="asset.type"
        @change="handleAssign($event)"
        @click.stop
      >
        <option value="actor">Karakter</option>
        <option value="product">Produk</option>
        <option value="place">Lingkungan</option>
        <option value="extra">Tambahan</option>
      </select>

      <button class="delete-btn" @click.stop="handleDelete" title="Hapus">
        🗑️
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  asset: any
  selectable?: boolean
  selected?: boolean
  showActions?: boolean
  showAssign?: boolean
}>()

const emit = defineEmits<{
  select: []
  assign: [type: string]
  delete: []
}>()

const mediaAvailable = computed(() => props.asset.available !== false)
const isImage = computed(() => props.asset.mime?.startsWith('image/'))
const isAudio = computed(() => props.asset.mime?.startsWith('audio/'))
const isVideo = computed(() => props.asset.mime?.startsWith('video/'))

function formatSize(bytes: number): string {
  if (!bytes) return ''
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

function handleSelect() {
  if (props.selectable) {
    emit('select')
  }
}

function handleAssign(e: Event) {
  const target = e.target as HTMLSelectElement
  emit('assign', target.value)
}

function handleDelete() {
  if (confirm('Hapus aset ini?')) {
    emit('delete')
  }
}
</script>

<style scoped>
.media-card {
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
  transition: all 0.2s;
}

.media-card:hover {
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.media-card.selectable {
  cursor: pointer;
}

.media-card.selected {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 2px rgba(25, 118, 210, 0.2);
}

.preview {
  position: relative;
  aspect-ratio: 16/10;
  background: #f5f5f5;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.preview-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.preview-audio {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 1rem;
}

.preview-audio audio {
  width: 100%;
  max-width: 200px;
}

.preview-video {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.preview-unknown {
  font-size: 2rem;
}

.preview-missing {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  padding: 1rem;
  color: #9a3412;
  font-size: 0.75rem;
  font-weight: 600;
  text-align: center;
}

.icon {
  font-size: 2rem;
}

.select-indicator {
  position: absolute;
  top: 0.5rem;
  right: 0.5rem;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--color-primary);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.75rem;
  font-weight: bold;
}

.info {
  padding: 0.75rem;
}

.filename {
  margin: 0 0 0.25rem;
  font-size: 0.8125rem;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.meta {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.type-badge {
  font-size: 0.6875rem;
  padding: 0.125rem 0.375rem;
  background: #e3f2fd;
  color: var(--color-primary-hover);
  border-radius: 4px;
  text-transform: uppercase;
}

.size {
  font-size: 0.6875rem;
  color: #888;
}

.actions {
  padding: 0.5rem 0.75rem;
  border-top: 1px solid #e0e0e0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.assign-select {
  flex: 1;
  padding: 0.25rem;
  font-size: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
}

.delete-btn {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 1rem;
  padding: 0.25rem;
  border-radius: 4px;
}

.delete-btn:hover {
  background: #ffebee;
}
</style>
