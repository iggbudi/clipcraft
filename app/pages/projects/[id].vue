<template>
  <div class="project-workspace">
    <h1>Project Workspace</h1>
    <p class="project-id">ID: {{ projectId }}</p>

    <!-- References Section -->
    <section class="section">
      <h2>References</h2>

      <div class="ref-groups">
        <!-- Actor References -->
        <div class="ref-group">
          <h3>🎭 Actor References</h3>
          <div class="ref-assets">
            <MediaCard
              v-for="asset in actorAssets"
              :key="asset.id"
              :asset="asset"
              :show-actions="true"
              @delete="handleDelete(asset.id)"
            />
          </div>
          <UploadPicker
            :project-id="projectId"
            type="actor"
            accept="image/*"
            label="Upload actor image"
            @uploaded="handleUploaded"
          />
        </div>

        <!-- Product References -->
        <div class="ref-group">
          <h3>📦 Product References</h3>
          <div class="ref-assets">
            <MediaCard
              v-for="asset in productAssets"
              :key="asset.id"
              :asset="asset"
              :show-actions="true"
              @delete="handleDelete(asset.id)"
            />
          </div>
          <UploadPicker
            :project-id="projectId"
            type="product"
            accept="image/*"
            label="Upload product image"
            @uploaded="handleUploaded"
          />
        </div>

        <!-- Place References -->
        <div class="ref-group">
          <h3>🏠 Place References</h3>
          <div class="ref-assets">
            <MediaCard
              v-for="asset in placeAssets"
              :key="asset.id"
              :asset="asset"
              :show-actions="true"
              @delete="handleDelete(asset.id)"
            />
          </div>
          <UploadPicker
            :project-id="projectId"
            type="place"
            accept="image/*"
            label="Upload place image"
            @uploaded="handleUploaded"
          />
        </div>

        <!-- Extra References -->
        <div class="ref-group">
          <h3>📎 Extra References</h3>
          <div class="ref-assets">
            <MediaCard
              v-for="asset in extraAssets"
              :key="asset.id"
              :asset="asset"
              :show-actions="true"
              @delete="handleDelete(asset.id)"
            />
          </div>
          <UploadPicker
            :project-id="projectId"
            type="extra"
            label="Upload additional reference"
            @uploaded="handleUploaded"
          />
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'

const route = useRoute()
const projectId = computed(() => route.params.id as string)

const assets = ref<any[]>([])
const loading = ref(true)

const actorAssets = computed(() => assets.value.filter(a => a.type === 'actor'))
const productAssets = computed(() => assets.value.filter(a => a.type === 'product'))
const placeAssets = computed(() => assets.value.filter(a => a.type === 'place'))
const extraAssets = computed(() => assets.value.filter(a => a.type === 'extra'))

async function fetchAssets() {
  loading.value = true
  try {
    const data = await $fetch<any[]>(`/api/assets?projectId=${projectId.value}`)
    assets.value = data
  } catch (e: any) {
    console.error('Failed to fetch assets:', e)
  } finally {
    loading.value = false
  }
}

function handleUploaded(asset: any) {
  assets.value.unshift(asset)
}

async function handleDelete(assetId: string) {
  try {
    await $fetch(`/api/assets/${assetId}`, { method: 'DELETE' })
    assets.value = assets.value.filter(a => a.id !== assetId)
  } catch (e: any) {
    alert('Failed to delete asset: ' + e.message)
  }
}

onMounted(fetchAssets)
</script>

<style scoped>
.project-workspace {
  max-width: 1200px;
}

.project-id {
  color: #888;
  font-size: 0.875rem;
  margin-bottom: 1.5rem;
}

.section {
  margin-bottom: 2rem;
}

.section h2 {
  font-size: 1.25rem;
  margin-bottom: 1rem;
}

.ref-groups {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1.5rem;
}

.ref-group {
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 1rem;
}

.ref-group h3 {
  font-size: 1rem;
  margin: 0 0 1rem;
}

.ref-assets {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 0.75rem;
  margin-bottom: 1rem;
}
</style>
