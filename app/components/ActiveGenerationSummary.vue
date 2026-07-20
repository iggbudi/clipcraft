<template>
  <aside class="summary" aria-live="polite">
    <div class="heading">
      <div>
        <h3>Input Aktif</h3>
        <p>Input berikut akan dipakai pada proses selanjutnya.</p>
      </div>
      <span class="version">{{ versionLabel }}</span>
    </div>
    <dl>
      <template v-for="item in visibleItems" :key="item.label">
        <dt>{{ item.label }}</dt>
        <dd>{{ item.value }}</dd>
      </template>
      <dt>Referensi</dt>
      <dd>{{ referenceIds.length ? `${referenceIds.length} aset dipilih` : 'Tidak ada referensi dipilih' }}</dd>
    </dl>
  </aside>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

type SummaryItem = { label: string; value?: string | number | null }

const props = defineProps<{
  projectId: string
  stage: string
  prompt?: { id?: string; created_at?: string } | null
  referenceIds?: string[]
  items?: SummaryItem[]
}>()

const activeVersion = ref<any>(null)
const referenceIds = computed(() => props.referenceIds || [])
const visibleItems = computed(() => (props.items || []).filter(item => item.value !== undefined && item.value !== null && item.value !== ''))
const versionLabel = computed(() => {
  if (activeVersion.value?.version_id) return `Versi aktif · ${shortId(activeVersion.value.version_id)}`
  if (props.prompt?.id) return `Prompt · ${shortId(props.prompt.id)}`
  return 'Belum berversi'
})

function shortId(value: string) {
  return value.length > 12 ? `${value.slice(0, 8)}…` : value
}

async function loadActiveVersion() {
  activeVersion.value = null
  if (!props.projectId) return
  try {
    const pipeline = await $fetch<any>(`/api/projects/${encodeURIComponent(props.projectId)}/pipeline`)
    activeVersion.value = pipeline.activeVersions?.find((version: any) => version.stage === props.stage) || null
  } catch {
    // The summary remains useful from the visible prompt and selections.
  }
}

watch(() => [props.projectId, props.stage], loadActiveVersion)
onMounted(loadActiveVersion)
</script>

<style scoped>
.summary{margin:1rem 0;padding:1rem;border:1px solid #bfdbfe;border-radius:8px;background:#eff6ff}.heading{display:flex;justify-content:space-between;gap:1rem;align-items:start}.heading h3{margin:0;font-size:.95rem}.heading p{margin:.25rem 0 0;color:#475569;font-size:.78rem}.version{padding:.25rem .5rem;border-radius:999px;background:#dbeafe;color:#1d4ed8;font-size:.72rem;font-weight:600;white-space:nowrap}dl{display:grid;grid-template-columns:minmax(90px,140px) 1fr;gap:.4rem .75rem;margin:1rem 0 0;font-size:.8rem}dt{color:#64748b}dd{margin:0;font-weight:500;overflow-wrap:anywhere}@media(max-width:600px){.heading{flex-direction:column}.version{white-space:normal}dl{grid-template-columns:1fr;gap:.2rem}dd{margin-bottom:.45rem}}
</style>
