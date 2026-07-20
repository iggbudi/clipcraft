<template>
  <div class="library">
    <h1>Pustaka</h1>

    <div class="filters">
      <select v-model="filterType" class="filter-select">
        <option value="">Semua Jenis</option>
        <option value="actor">Karakter</option>
        <option value="product">Produk</option>
        <option value="place">Lingkungan</option>
        <option value="extra">Tambahan</option>
        <option value="generated">Hasil Generasi</option>
      </select>
    </div>

    <div v-if="loading" class="loading">Memuat aset...</div>

    <div v-else-if="error" class="error">{{ error }}</div>

    <div v-else-if="assets.length === 0" class="empty-state">
      <span class="icon">📁</span>
      <p>Belum ada aset yang diunggah</p>
      <p class="hint">Unggah gambar, audio, atau video dari ruang kerja project.</p>
    </div>

    <div v-else class="assets-grid">
      <div v-for="asset in assets" :key="asset.id" class="asset-entry">
        <MediaCard :asset="asset" :show-actions="true" :show-assign="true" @assign="handleAssign(asset.id, $event)" @delete="handleDelete(asset.id)" />
        <button class="lineage-toggle" @click="selectedAssetId = selectedAssetId === asset.id ? '' : asset.id">{{ selectedAssetId === asset.id ? 'Tutup riwayat asal' : 'Lihat riwayat asal' }}</button>
        <AssetLineage v-if="selectedAssetId === asset.id" :asset-id="asset.id" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'

const assets = ref<any[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const filterType = ref('')
const selectedAssetId = ref('')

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
    alert('Gagal memperbarui aset: ' + e.message)
  }
}

async function handleDelete(assetId: string) {
  try {
    await $fetch(`/api/assets/${assetId}`, { method: 'DELETE' })
    await fetchAssets()
  } catch (e: any) {
    alert('Gagal menghapus aset: ' + e.message)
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
.asset-entry{display:flex;flex-direction:column;gap:.5rem}.lineage-toggle{padding:.45rem;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#334155;cursor:pointer}.asset-entry :deep(.lineage-card){font-size:.75rem}.asset-entry :deep(.flow){flex-direction:column}.asset-entry :deep(.arrow){transform:rotate(90deg)}
</style>
