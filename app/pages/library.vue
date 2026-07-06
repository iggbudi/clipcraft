<template>
  <div class="library">
    <h1>Library</h1>

    <div class="filters">
      <select v-model="filterType" class="filter-select">
        <option value="">All Types</option>
        <option value="actor">Actor</option>
        <option value="product">Product</option>
        <option value="place">Place</option>
        <option value="extra">Extra</option>
        <option value="generated">Generated</option>
      </select>
    </div>

    <div v-if="loading" class="loading">Loading assets...</div>

    <div v-else-if="error" class="error">{{ error }}</div>

    <div v-else-if="assets.length === 0" class="empty-state">
      <span class="icon">📁</span>
      <p>No assets uploaded yet</p>
      <p class="hint">Upload images, audio, or video from the project workspace</p>
    </div>

    <div v-else class="assets-grid">
      <MediaCard
        v-for="asset in assets"
        :key="asset.id"
        :asset="asset"
        :show-actions="true"
        :show-assign="true"
        @assign="handleAssign(asset.id, $event)"
        @delete="handleDelete(asset.id)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'

const assets = ref<any[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const filterType = ref('')

async function fetchAssets() {
  loading.value = true
  error.value = null
  try {
    const params = new URLSearchParams()
    if (filterType.value) {
      params.set('type', filterType.value)
    }
    const data = await $fetch<any[]>(`/api/assets?${params.toString()}`)
    assets.value = data
  } catch (e: any) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}

async function handleAssign(assetId: string, type: string) {
  try {
    await $fetch(`/api/assets/${assetId}`, {
      method: 'PATCH',
      body: { type },
    })
    await fetchAssets()
  } catch (e: any) {
    alert('Failed to update asset: ' + e.message)
  }
}

async function handleDelete(assetId: string) {
  try {
    await $fetch(`/api/assets/${assetId}`, { method: 'DELETE' })
    await fetchAssets()
  } catch (e: any) {
    alert('Failed to delete asset: ' + e.message)
  }
}

watch(filterType, fetchAssets)
onMounted(fetchAssets)
</script>

<style scoped>
.library {
  max-width: 1200px;
}

.filters {
  margin-bottom: 1.5rem;
}

.filter-select {
  padding: 0.5rem 1rem;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 0.875rem;
}

.loading,
.error,
.empty-state {
  text-align: center;
  padding: 3rem;
  color: #666;
}

.empty-state .icon {
  font-size: 3rem;
  display: block;
  margin-bottom: 1rem;
}

.empty-state .hint {
  font-size: 0.875rem;
  color: #888;
}

.assets-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 1rem;
}
</style>
