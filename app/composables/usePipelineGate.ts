import { computed, readonly, ref, watch, type Ref } from 'vue'

export function usePipelineGate(projectId: Ref<string>, stage: string) {
  const step = ref<any>(null)
  const loading = ref(false)

  async function refresh() {
    step.value = null
    if (!projectId.value) return
    loading.value = true
    try {
      const pipeline = await $fetch<any>(`/api/projects/${projectId.value}/pipeline`)
      step.value = pipeline.steps?.find((item: any) => item.key === stage) || null
    } catch {
      step.value = null
    } finally {
      loading.value = false
    }
  }

  watch(projectId, refresh, { immediate: true })

  return {
    allowed: computed(() => Boolean(step.value && step.value.status !== 'blocked')),
    blocker: computed(() => !projectId.value ? 'Pilih project terlebih dahulu' : step.value?.blocker || (loading.value ? 'Memeriksa prerequisite...' : 'Prerequisite tahap ini belum tersedia')),
    loading: readonly(loading),
    refresh,
  }
}
