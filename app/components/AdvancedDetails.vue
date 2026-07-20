<template>
  <details v-if="visibleEntries.length" class="advanced-details">
    <summary>Lanjutan</summary>
    <dl>
      <template v-for="entry in visibleEntries" :key="entry.label">
        <dt>{{ entry.label }}</dt>
        <dd><pre v-if="entry.raw">{{ formatRaw(entry.value) }}</pre><span v-else>{{ entry.value }}</span></dd>
      </template>
    </dl>
  </details>
</template>

<script setup lang="ts">
import { computed } from 'vue'
type Entry = { label: string; value: unknown; raw?: boolean }
const props = defineProps<{ entries: Entry[] }>()
const visibleEntries = computed(() => props.entries.filter((entry) => entry.value !== null && entry.value !== undefined && entry.value !== ''))
function formatRaw(value: unknown) {
  if (typeof value !== 'string') return JSON.stringify(value, null, 2)
  try { return JSON.stringify(JSON.parse(value), null, 2) } catch { return value }
}
</script>

<style scoped>
.advanced-details { margin-top: .75rem; color: #64748b; font-size: .85rem; }
summary { cursor: pointer; font-weight: 600; }
dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: .35rem .75rem; margin: .65rem 0 0; }
dt { font-weight: 600; }
dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
pre { max-height: 12rem; margin: 0; overflow: auto; white-space: pre-wrap; }
</style>
