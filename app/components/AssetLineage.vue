<template>
  <section class="lineage-card">
    <div class="title">
      <h3>Lineage Produksi</h3>
      <span v-if="lineage?.run">{{ lineage.run.stage }} · {{ shortId(lineage.run.id) }}</span>
    </div>
    <p v-if="loading" class="muted">Memuat lineage...</p>
    <p v-else-if="error" class="error">{{ error }}</p>
    <p v-else-if="!lineage?.run" class="muted">Aset sumber/manual — tidak memiliki generation run.</p>
    <template v-else>
      <div v-if="lineage.lineage?.planned?.length" class="audit-grid">
        <section>
          <h4>Direncanakan saat preflight</h4>
          <article v-for="item in lineage.lineage.comparison" :key="`planned-${item.kind}-${item.id}`" class="audit-item">
            <div><span>{{ kindLabel(item.kind) }}</span><strong>{{ item.label }}</strong></div>
            <em :class="statusClass(item.status)">{{ statusLabel(item.status) }}</em>
            <code>SHA-256 {{ shortHash(item.checksum) }}</code>
          </article>
        </section>
        <section>
          <h4>Benar-benar dikirim provider</h4>
          <article v-for="item in lineage.lineage.sent" :key="`sent-${item.kind}-${item.id}`" class="audit-item sent">
            <div><span>{{ kindLabel(item.kind) }}</span><strong>{{ item.label }}</strong></div>
            <em class="ok">Dikirim</em>
            <code>SHA-256 {{ shortHash(item.checksum) }}</code>
          </article>
          <p v-if="!lineage.lineage.sent.length" class="muted">Tidak ada input yang tercatat dikirim.</p>
          <article v-for="item in lineage.lineage.postProcess" :key="`post-${item.kind}-${item.id}`" class="audit-item post">
            <div><span>Pasca-provider</span><strong>{{ item.label }}</strong></div>
            <em class="post-badge">Dimux, bukan dikirim</em>
            <code>SHA-256 {{ shortHash(item.checksum) }}</code>
          </article>
        </section>
      </div>

      <div v-else class="flow">
        <div v-for="(input,index) in lineage.inputs" :key="`${input.kind}-${input.id||index}`" class="node">
          <span>{{ kindLabel(input.kind) }}</span><strong>{{ input.label }}</strong>
        </div>
        <div class="arrow">→</div>
        <div class="node output"><span>Output · {{ lineage.run.status }}</span><strong>{{ lineage.asset.filename }}</strong></div>
      </div>

      <details v-if="lineage.providerContract" class="provider-details">
        <summary>Metadata provider dan checksum output</summary>
        <dl>
          <dt>Model / mode</dt><dd>{{ lineage.providerContract.model }} · {{ lineage.providerContract.mode }}</dd>
          <dt>Task ID</dt><dd>{{ lineage.providerContract.taskId }}</dd>
          <dt>Output provider</dt><dd><code>{{ lineage.lineage?.checksums?.providerOutput || 'Belum tersedia' }}</code></dd>
          <dt>Output final</dt><dd><code>{{ lineage.lineage?.checksums?.finalOutput || 'Belum tersedia' }}</code></dd>
          <dt>Status lineage</dt><dd>{{ lineage.lineage?.immutable ? 'Terkunci (write-once)' : 'Belum dikirim' }}</dd>
        </dl>
      </details>
    </template>
  </section>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
const props=defineProps<{assetId:string}>()
const lineage=ref<any>(null),loading=ref(false),error=ref('')
const labels:Record<string,string>={scene:'Scene',prompt:'Prompt',audio:'Audio',reference:'Referensi',parameter:'Parameter',verification:'Verifikasi'}
const statuses:Record<string,string>={sent_exact:'Sama persis dan dikirim',post_process_verified:'Diverifikasi pasca-provider',planned_only:'Tidak dikirim provider'}
const kindLabel=(kind:string)=>labels[kind]||kind
const statusLabel=(status:string)=>statuses[status]||status
const statusClass=(status:string)=>status==='planned_only'?'warn':(status==='post_process_verified'?'post-badge':'ok')
const shortId=(value:string)=>value.length>12?`${value.slice(0,8)}…`:value
const shortHash=(value:string)=>value?`${value.slice(0,12)}…`:'Tidak tersedia'
async function load(){lineage.value=null;error.value='';if(!props.assetId)return;loading.value=true;try{lineage.value=await $fetch(`/api/assets/${encodeURIComponent(props.assetId)}/lineage`)}catch(e:any){error.value=e.data?.message||e.message||'Lineage gagal dimuat'}finally{loading.value=false}}
watch(()=>props.assetId,load,{immediate:true})
</script>

<style scoped>
.lineage-card{padding:1rem;border:1px solid #dbe4ee;border-radius:8px;background:#fafcff}.title{display:flex;justify-content:space-between;gap:1rem}.title h3{margin:0;font-size:.95rem}.title span,.node span,.audit-item span{font-size:.7rem;color:#64748b}.audit-grid{display:grid;grid-template-columns:1fr 1fr;gap:1rem;margin-top:1rem}.audit-grid h4{margin:.2rem 0 .6rem;font-size:.8rem}.audit-item{display:grid;grid-template-columns:1fr auto;gap:.35rem;padding:.65rem;margin:.45rem 0;border:1px solid #dbe4ee;border-radius:6px;background:#fff}.audit-item div>*{display:block}.audit-item strong{font-size:.78rem}.audit-item code{grid-column:1/-1;color:#64748b;font-size:.68rem;overflow-wrap:anywhere}.audit-item em{align-self:start;padding:.15rem .4rem;border-radius:999px;font-size:.65rem;font-style:normal}.audit-item.sent{border-color:#86efac}.audit-item.post{border-color:#c4b5fd}.ok{background:#dcfce7;color:#166534}.warn{background:#ffedd5;color:#9a3412}.post-badge{background:#ede9fe;color:#6d28d9}.provider-details{margin-top:1rem;border-top:1px solid #dbe4ee;padding-top:.75rem}.provider-details summary{cursor:pointer;font-size:.78rem;font-weight:650}.provider-details dl{display:grid;grid-template-columns:130px 1fr;gap:.4rem;margin-bottom:0;font-size:.72rem}.provider-details dt{color:#64748b}.provider-details dd{margin:0;overflow-wrap:anywhere}.flow{display:flex;align-items:stretch;gap:.6rem;margin-top:1rem;overflow-x:auto;padding-bottom:.3rem}.node{min-width:130px;padding:.65rem;border:1px solid #dbe4ee;border-radius:6px;background:#fff}.node span,.node strong{display:block}.node strong{margin-top:.25rem;font-size:.78rem;overflow-wrap:anywhere}.output{border-color:#60a5fa;background:#eff6ff}.arrow{align-self:center;color:#64748b}.muted{color:#64748b;font-size:.8rem}.error{color:#b91c1c;font-size:.8rem}@media(max-width:700px){.audit-grid{grid-template-columns:1fr}.flow{flex-direction:column}.arrow{transform:rotate(90deg)}}
</style>
