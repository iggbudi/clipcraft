<template>
  <section class="video-references">
    <div class="reference-head">
      <div>
        <h3>Visual aktif</h3>
        <p v-if="resolution">{{ strategyLabel }} · {{ resolution.model }} · maksimal {{ resolution.maxReferences }} gambar</p>
      </div>
      <span>{{ selectedReferences.length }} akan dikirim</span>
    </div>

    <div v-if="loading" class="reference-state">Menentukan visual aktif...</div>
    <div v-else-if="errorMessage" class="provider-warning" role="alert">
      <strong>Provider tidak mendukung workflow video</strong>
      <p>{{ errorMessage }}</p>
    </div>
    <template v-else-if="resolution">
      <div class="source-grid">
        <article v-for="reference in sourceReferences" :key="reference.id" class="reference-card" :class="{ sent: selectedIds.includes(reference.id) }">
          <img :src="reference.url" :alt="`${roleLabel(reference.role)} aktif`" />
          <div>
            <strong>{{ roleLabel(reference.role) }}</strong>
            <small>{{ reference.filename || reference.id }}</small>
            <span class="usage-badge" :class="selectedIds.includes(reference.id) ? 'will-send' : 'prompt-only'">
              {{ selectedIds.includes(reference.id) ? 'akan dikirim' : 'hanya untuk prompt' }}
            </span>
          </div>
        </article>
      </div>
      <p class="reference-note">{{ resolution.strategy === 'prompt_only' ? 'Semua visual aktif, termasuk storyboard, hanya membentuk prompt.' : 'Referensi terpilih dikirim ke provider. Character, produk, environment, dan storyboard tetap membentuk prompt continuity.' }}</p>
      <p v-if="resolution.invalidated?.length" class="reset-note">Approval lama di-reset karena selection referensi berubah.</p>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

const props = defineProps<{ projectId: string; variationKey: string; model: string }>()
const emit = defineEmits<{ change: [ids: string[]]; resolved: [resolution: any | null] }>()
const resolution = ref<any>(null)
const loading = ref(false)
const errorMessage = ref('')
const sourceReferences = computed(() => resolution.value?.sourceReferences || [])
const selectedReferences = computed(() => resolution.value?.selectedReferences || [])
const selectedIds = computed(() => resolution.value?.selectedAssetIds || [])
const strategyLabel = computed(() => resolution.value?.strategy === 'prompt_only'
  ? 'Visual approved digunakan melalui prompt'
  : 'Referensi dikirim berurutan berdasarkan peran')

async function resolveReferences() {
  resolution.value = null
  errorMessage.value = ''
  emit('change', [])
  emit('resolved', null)
  if (!props.projectId) return
  loading.value = true
  try {
    resolution.value = await $fetch('/api/video/references/resolve', {
      method: 'POST',
      body: { projectId: props.projectId, variationKey: props.variationKey || 'default', model: props.model },
    })
    emit('change', selectedIds.value)
    emit('resolved', resolution.value)
  } catch (error: any) {
    const raw = error.data?.message || error.message || ''
    errorMessage.value = /unsupported|capability/i.test(raw)
      ? 'Model video yang dikonfigurasi belum memiliki capability contract yang aman untuk reference dan audio workflow ini.'
      : (/Missing active video reference roles/i.test(raw)
          ? 'Talent, produk, environment, dan storyboard aktif harus lengkap sebelum video dibuat.'
          : (raw || 'Referensi video tidak dapat ditentukan dari input yang disetujui.'))
  } finally {
    loading.value = false
  }
}

function roleLabel(role: string) {
  return ({ character: 'Talent', product: 'Produk', environment: 'Environment', storyboard: 'Storyboard' } as Record<string, string>)[role] || role
}

watch(() => [props.projectId, props.variationKey, props.model], resolveReferences)
onMounted(resolveReferences)
</script>

<style scoped>
.video-references{margin-top:1rem}.reference-head{display:flex;justify-content:space-between;gap:1rem;align-items:flex-start}.reference-head h3{margin:0;font-size:.9rem}.reference-head p{margin:.3rem 0;color:#64748b;font-size:.78rem}.reference-head>span,.usage-badge{padding:.2rem .5rem;border-radius:999px;font-size:.7rem;font-weight:650}.reference-head>span,.will-send{background:#dcfce7;color:#166534}.prompt-only{background:#e0e7ff;color:#3730a3}.source-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.7rem;margin-top:.85rem}.reference-card{overflow:hidden;border:1px solid #c7d2fe;border-radius:8px;background:#f8fafc}.reference-card.sent{border:2px solid #22c55e;background:#f0fdf4}.reference-card img{display:block;width:100%;height:105px;object-fit:cover;background:#e2e8f0}.reference-card div{display:flex;align-items:flex-start;flex-direction:column;gap:.2rem;padding:.55rem}.reference-card strong{font-size:.8rem}.reference-card small{max-width:100%;overflow:hidden;color:#64748b;font-size:.68rem;text-overflow:ellipsis;white-space:nowrap}.usage-badge{margin-top:.25rem}.reference-state,.provider-warning,.reference-note,.reset-note{margin-top:.8rem;padding:.65rem;border-radius:6px;font-size:.78rem}.reference-state{background:#f1f5f9}.provider-warning{border:2px solid #ef4444;background:#fff1f2;color:#991b1b}.provider-warning p{margin:.3rem 0 0}.reference-note{background:#eff6ff;color:#1e40af}.reset-note{background:#fff7ed;color:#9a3412}@media(max-width:800px){.source-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:520px){.reference-head{flex-direction:column}.source-grid{grid-template-columns:1fr}.reference-card{display:grid;grid-template-columns:110px 1fr}.reference-card img{height:100%}}
</style>
