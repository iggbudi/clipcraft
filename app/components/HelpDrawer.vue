<template>
  <div class="help-drawer-host">
    <button class="help-trigger" type="button" @click="open = true">{{ triggerLabel }}</button>
    <Teleport to="body">
      <div v-if="open" class="drawer-backdrop" @click.self="open = false">
        <aside class="help-drawer" role="dialog" aria-modal="true" :aria-label="title">
          <header><h2>{{ title }}</h2><button type="button" aria-label="Tutup panduan" @click="open = false">×</button></header>
          <div class="drawer-content"><slot /></div>
        </aside>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
withDefaults(defineProps<{ title: string; triggerLabel?: string }>(), { triggerLabel: 'Buka panduan' })
const open = ref(false)
</script>

<style scoped>
.help-trigger{border:1px solid #cbd5e1;border-radius:7px;background:#fff;padding:.55rem .8rem;color:#334155;font-weight:600;cursor:pointer}.drawer-backdrop{position:fixed;inset:0;z-index:1000;background:rgba(15,23,42,.45);display:flex;justify-content:flex-end}.help-drawer{width:min(42rem,100%);height:100%;background:#fff;box-shadow:-8px 0 30px rgba(15,23,42,.18);overflow:auto}.help-drawer header{position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:1rem 1.25rem;border-bottom:1px solid #e2e8f0;background:#fff}.help-drawer h2{margin:0;font-size:1.15rem}.help-drawer header button{border:0;background:transparent;font-size:1.8rem;cursor:pointer}.drawer-content{padding:1.25rem}@media(max-width:640px){.help-drawer{width:100%}}
</style>
