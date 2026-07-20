<template>
  <div class="review-panel">
    <h4>Checklist Review</h4>
    <p v-if="consistencyLoading" class="consistency-status" role="status">Memeriksa consistency lintas tahap...</p>
    <div v-else-if="consistencyWarnings.length" class="consistency-warning" role="alert">
      <strong>Warning consistency sebelum approval</strong>
      <ul>
        <li v-for="warning in consistencyWarnings" :key="warning.key">
          <span>{{ stageLabel(warning.stage) }}</span> {{ warning.message }}
        </li>
      </ul>
      <label class="acknowledge"><input v-model="consistencyAcknowledged" type="checkbox"> Saya memahami warning ini; approval akan menginvalidasi hasil downstream yang lama.</label>
    </div>
    <div class="checks"><label v-for="item in items" :key="item.key"><input v-model="checklist[item.key]" type="checkbox"> {{ item.label }}</label></div>
    <label>Catatan<textarea v-model="notes" rows="2" placeholder="Apa yang sudah baik atau bermasalah?" /></label>
    <label>Instruksi regenerasi<textarea v-model="instruction" rows="3" placeholder="Jelaskan perubahan spesifik untuk hasil berikutnya" /></label>
    <div class="actions"><button class="approve" :disabled="busy || consistencyLoading || !allChecked || (consistencyWarnings.length > 0 && !consistencyAcknowledged)" @click="review('approve')">Setujui</button><button class="reject" :disabled="busy || !instruction.trim()" @click="review('reject')">Tolak & simpan instruksi</button></div>
    <p v-if="message" class="message">{{ message }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
const props = defineProps<{ jobId: string; projectId: string; outputType: 'identity'|'storyboard'|'audio'|'video' }>()
const emit = defineEmits<{ reviewed: [decision: string] }>()
const labels: any = { identity: [['identity','Identitas/bentuk konsisten'],['logo','Logo dan label akurat'],['quality','Kualitas visual layak']], storyboard: [['shots','Urutan shot jelas'],['continuity','Continuity konsisten'],['claims','Klaim promosi aman']], audio: [['pronunciation','Pelafalan merek benar'],['pacing','Pacing sesuai durasi'],['claims','Klaim dan CTA benar']], video: [['identity','Identitas dan produk konsisten'],['continuity','Continuity dan interaksi tangan aman'],['pacing','Pacing/audio sinkron'],['claims','Klaim, CTA, dan logo benar']] }
const items = computed(() => (labels[props.outputType] || []).map((item: any) => ({ key: item[0], label: item[1] })))
const checklist = reactive<Record<string, boolean>>({})
const notes = ref(''), instruction = ref(''), busy = ref(false), message = ref('')
const consistencyLoading = ref(false)
const consistencyAcknowledged = ref(false)
const consistencyWarnings = ref<Array<{ key:string; stage:string; message:string }>>([])
const allChecked = computed(() => items.value.every((item: any) => checklist[item.key]))

async function loadConsistencyWarnings() {
  consistencyLoading.value = true
  consistencyAcknowledged.value = false
  try {
    const result = await $fetch<any>(`/api/reviews/${props.jobId}/consistency`, { query: { projectId: props.projectId } })
    consistencyWarnings.value = result.warnings || []
  } catch (error:any) {
    consistencyWarnings.value = [{ key:'consistency_check_failed', stage:'project', message:error.data?.message || error.message || 'Pemeriksaan consistency gagal.' }]
  } finally { consistencyLoading.value = false }
}

function stageLabel(stage:string) {
  return ({ project:'Project', character:'Character', product:'Product', environment:'Environment', scene:'Scene', storyboard:'Storyboard', audio:'Audio' } as Record<string,string>)[stage] || stage
}

async function review(action: string) {
  busy.value = true; message.value = ''
  try {
    await $fetch(`/api/reviews/${props.jobId}/${action}`, { method: 'POST', body: { projectId: props.projectId, notes: notes.value, regenerationInstruction: instruction.value, checklist: { ...checklist }, consistencyAcknowledged: consistencyAcknowledged.value } })
    message.value = action === 'approve' ? 'Output disetujui.' : 'Penolakan dan instruksi regenerasi tersimpan.'
    emit('reviewed', action)
  } catch (error: any) { message.value = error.data?.message || error.message } finally { busy.value = false }
}
watch(() => [props.jobId, props.projectId], loadConsistencyWarnings)
onMounted(loadConsistencyWarnings)
</script>

<style scoped>
.review-panel{margin-top:1rem;padding:1rem;background:#fafafa;border:1px solid #ddd;border-radius:7px}.review-panel h4{margin:0 0 .7rem}.checks{display:grid;gap:.45rem;margin-bottom:.8rem}.review-panel>label{display:flex;flex-direction:column;gap:.3rem;font-size:.8rem;margin-top:.6rem}.review-panel textarea{padding:.5rem;border:1px solid #ccc;border-radius:5px}.actions{display:flex;gap:.6rem;margin-top:.8rem}.actions button{border:0;color:#fff;padding:.55rem .8rem;border-radius:5px}.approve{background:#2e7d32}.reject{background:#c62828}.actions button:disabled{opacity:.45}.message{font-size:.8rem;background:#fff;padding:.5rem}.consistency-status{color:#64748b;font-size:.8rem}.consistency-warning{margin-bottom:.8rem;padding:.75rem;border:1px solid #fdba74;border-radius:6px;background:#fff7ed;color:#9a3412;font-size:.8rem}.consistency-warning ul{margin:.45rem 0;padding-left:1.15rem}.consistency-warning li span{font-weight:700}.consistency-warning .acknowledge{display:flex;align-items:flex-start;gap:.4rem;color:#7c2d12}
</style>
