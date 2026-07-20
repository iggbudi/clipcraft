<template>
  <div class="library-picker">
    <button class="library-trigger" type="button" @click="togglePicker">
      <span aria-hidden="true">◫</span>
      Pilih dari Pustaka
    </button>

    <section v-if="open" class="library-panel" role="dialog" aria-label="Pilih aset dari pustaka">
      <div class="panel-head">
        <div>
          <span class="eyebrow">ASET TERSIMPAN</span>
          <h4>Pakai ulang tanpa upload</h4>
        </div>
        <button class="close-button" type="button" aria-label="Tutup pustaka" @click="open = false">×</button>
      </div>

      <label class="search-field">
        <span>Cari aset</span>
        <input v-model="search" type="search" placeholder="Nama file atau proyek…" />
      </label>

      <p v-if="loading" class="picker-state" role="status">Memuat pustaka…</p>
      <p v-else-if="errorMessage" class="picker-state error" role="alert">{{ errorMessage }}</p>
      <div v-else-if="filteredAssets.length" class="asset-grid">
        <button
          v-for="asset in filteredAssets"
          :key="asset.id"
          class="asset-option"
          type="button"
          :disabled="copyingAssetId === asset.id"
          @click="selectAsset(asset)"
        >
          <div class="preview">
            <img v-if="asset.mime?.startsWith('image/')" :src="asset.url" :alt="asset.filename" />
            <video v-else-if="asset.mime?.startsWith('video/')" :src="asset.url" muted preload="metadata" />
            <span v-else aria-hidden="true">♪</span>
            <span v-if="copyingAssetId === asset.id" class="copying">Menyalin…</span>
          </div>
          <span class="asset-name">{{ asset.filename }}</span>
          <small>{{ asset.project_name || `Proyek ${String(asset.project_id).slice(0, 8)}` }}</small>
        </button>
      </div>
      <p v-else class="picker-state">Tidak ada aset lain yang cocok di pustaka.</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{
  projectId: string
  type: 'actor' | 'product' | 'place' | 'extra'
  accept?: string
}>()

const emit = defineEmits<{ selected: [asset: any] }>()
const open = ref(false)
const loading = ref(false)
const assets = ref<any[]>([])
const search = ref('')
const errorMessage = ref('')
const copyingAssetId = ref('')

const filteredAssets = computed(() => {
  const needle = search.value.trim().toLocaleLowerCase('id-ID')
  if (!needle) return assets.value
  return assets.value.filter(asset => `${asset.filename || ''} ${asset.project_name || ''}`.toLocaleLowerCase('id-ID').includes(needle))
})

async function togglePicker() {
  open.value = !open.value
  if (open.value && !assets.value.length) await fetchLibraryAssets()
}

async function fetchLibraryAssets() {
  loading.value = true
  errorMessage.value = ''
  try {
    const params = new URLSearchParams({ libraryProjectId: props.projectId, libraryType: props.type })
    if (props.accept?.includes('image/*')) params.set('mimePrefix', 'image/')
    else if (props.accept?.includes('audio/*')) params.set('mimePrefix', 'audio/')
    else if (props.accept?.includes('video/*')) params.set('mimePrefix', 'video/')
    const libraryAssets = await $fetch<any[]>(`/api/assets?${params.toString()}`)
    assets.value = libraryAssets.filter(asset => asset.available !== false)
  } catch (error: any) {
    errorMessage.value = error.data?.message || error.message || 'Pustaka tidak dapat dimuat.'
  } finally {
    loading.value = false
  }
}

async function selectAsset(asset: any) {
  if (copyingAssetId.value) return
  copyingAssetId.value = asset.id
  errorMessage.value = ''
  try {
    const copied = await $fetch<any>(`/api/assets/${encodeURIComponent(asset.id)}/copy`, {
      method: 'POST',
      body: { targetProjectId: props.projectId, type: props.type },
    })
    emit('selected', copied)
    assets.value = assets.value.filter(item => item.id !== asset.id)
    open.value = false
  } catch (error: any) {
    errorMessage.value = error.data?.message || error.message || 'Aset gagal disalin ke proyek aktif.'
  } finally {
    copyingAssetId.value = ''
  }
}
</script>

<style scoped>
.library-picker{position:relative}.library-trigger{display:inline-flex;align-items:center;justify-content:center;gap:.45rem;width:100%;padding:.7rem .9rem;border:1px solid #94a3b8;border-radius:7px;background:#fff;color:#1e3a5f;font-weight:650;cursor:pointer}.library-trigger:hover{border-color:var(--color-primary);background:#f4f9ff}.library-panel{position:relative;z-index:2;margin-top:.65rem;padding:1rem;border:1px solid #bfdbfe;border-radius:10px;background:#f8fbff;box-shadow:0 14px 32px rgba(30,64,175,.12)}.panel-head{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem}.panel-head h4{margin:.15rem 0 0;font-size:1rem}.eyebrow{color:var(--color-primary);font-size:.65rem;font-weight:800;letter-spacing:.12em}.close-button{width:30px;height:30px;border:0;border-radius:50%;background:#e2e8f0;color:#334155;font-size:1.2rem;cursor:pointer}.search-field{display:block;margin-top:.8rem}.search-field span{display:block;margin-bottom:.3rem;color:#475569;font-size:.72rem;font-weight:700}.search-field input{box-sizing:border-box;width:100%;padding:.6rem .7rem;border:1px solid #cbd5e1;border-radius:7px;background:#fff}.asset-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.65rem;max-height:390px;margin-top:.8rem;overflow:auto}.asset-option{min-width:0;padding:0;overflow:hidden;border:1px solid #dbeafe;border-radius:8px;background:#fff;text-align:left;cursor:pointer}.asset-option:hover{border-color:var(--color-primary);box-shadow:0 4px 14px rgba(25,118,210,.1)}.asset-option:disabled{opacity:.65}.preview{position:relative;display:grid;height:110px;place-items:center;overflow:hidden;background:#e2e8f0;color:#475569;font-size:2rem}.preview img,.preview video{width:100%;height:100%;object-fit:cover}.copying{position:absolute;inset:auto .45rem .45rem;padding:.25rem .45rem;border-radius:999px;background:#0f172a;color:#fff;font-size:.65rem}.asset-name,.asset-option small{display:block;overflow:hidden;margin:.55rem .6rem 0;text-overflow:ellipsis;white-space:nowrap}.asset-name{font-size:.78rem;font-weight:700}.asset-option small{margin-top:.2rem;margin-bottom:.55rem;color:#64748b;font-size:.67rem}.picker-state{margin:.8rem 0 0;padding:.75rem;border-radius:7px;background:#eef2f7;color:#475569;font-size:.78rem}.picker-state.error{background:#fff1f2;color:#9f1239}@media(max-width:520px){.asset-grid{grid-template-columns:1fr}}
</style>
