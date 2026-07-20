<template>
  <div class="layout">
    <ToastHost />
    <aside class="sidebar">
      <div class="logo">
        <img src="/logo.png" alt="ClipCraft" />
      </div>

      <div class="project-selector">
        <label>Proyek Aktif</label>
        <select v-model="selectedProjectId" @change="onProjectChange">
          <option value="">-- Pilih Proyek --</option>
          <option v-for="project in projects" :key="project.id" :value="project.id">
            {{ project.name }}
          </option>
        </select>
        <NuxtLink to="/projects/new" class="new-project-link">+ Baru</NuxtLink>
      </div>

      <div v-if="isDryRun" class="dry-run-indicator">DRY RUN</div>

      <nav>
        <NuxtLink to="/">Dashboard</NuxtLink>
        <NuxtLink to="/projects">Daftar Proyek</NuxtLink>
        <div class="nav-divider"></div>
        <template v-for="item in workflowLinks" :key="item.to">
          <NuxtLink v-if="canNavigate(item.stage)" :to="item.to">{{ item.label }}</NuxtLink>
          <span v-else class="nav-link disabled" aria-disabled="true" :title="blockerFor(item.stage)">{{ item.label }}</span>
        </template>
        <div class="nav-divider"></div>
        <NuxtLink to="/library">Pustaka</NuxtLink>
        <NuxtLink to="/queue">Antrean</NuxtLink>
        <NuxtLink to="/settings">Pengaturan</NuxtLink>
      </nav>
    </aside>

    <main class="main">
      <slot />
    </main>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const isDryRun = ref(false)
const projects = ref<any[]>([])
const activeProjectId = useState<string>('active-project-id', () => '')
const selectedProjectId = ref(activeProjectId.value)
const pipeline = ref<any>(null)
const { notify } = useNotifications()
const knownStatuses = new Map<string,string>()
let jobTimer: ReturnType<typeof setInterval> | undefined
const workflowLinks = [
  { to: '/character', label: 'Karakter', stage: 'identity' },
  { to: '/product', label: 'Produk', stage: 'identity' },
  { to: '/environment', label: 'Lingkungan', stage: 'identity' },
  { to: '/scene', label: 'Konsep Scene', stage: 'scene' },
  { to: '/storyboard', label: 'Storyboard', stage: 'storyboard' },
  { to: '/audio', label: 'Audio', stage: 'audio' },
  { to: '/video', label: 'Video', stage: 'video' },
  { to: '/publish', label: 'Paket Publikasi', stage: 'publish' },
]

function pipelineStep(stage: string) {
  return pipeline.value?.steps?.find((step: any) => step.key === stage)
}

function canNavigate(stage: string) {
  const step = pipelineStep(stage)
  return Boolean(selectedProjectId.value && step && step.status !== 'blocked')
}

function blockerFor(stage: string) {
  return !selectedProjectId.value ? 'Pilih proyek terlebih dahulu' : pipelineStep(stage)?.blocker || 'Tahap sebelumnya belum selesai'
}

async function fetchPipeline() {
  if (!selectedProjectId.value) { pipeline.value = null; return }
  try {
    pipeline.value = await $fetch(`/api/projects/${selectedProjectId.value}/pipeline`)
  } catch (e) {
    pipeline.value = null
    console.error('Failed to fetch project pipeline:', e)
  }
}

async function fetchProjects() {
  try {
    projects.value = await $fetch<any[]>('/api/projects')
    const savedId = localStorage.getItem('clipcraft_selected_project')

    if (savedId && projects.value.some(project => project.id === savedId)) {
      selectedProjectId.value = savedId
      activeProjectId.value = savedId
      await fetchPipeline()
    } else if (savedId) {
      localStorage.removeItem('clipcraft_selected_project')
      selectedProjectId.value = ''
      activeProjectId.value = ''
    }
  } catch (e) {
    console.error('Failed to fetch projects:', e)
  }
}

async function onProjectChange() {
  if (selectedProjectId.value) {
    localStorage.setItem('clipcraft_selected_project', selectedProjectId.value)
  } else {
    localStorage.removeItem('clipcraft_selected_project')
  }
  knownStatuses.clear()
  activeProjectId.value = selectedProjectId.value
  await fetchPipeline()
  notify(selectedProjectId.value ? 'Proyek aktif diganti. Data halaman telah disesuaikan.' : 'Proyek aktif dikosongkan.', 'info')
}

watch(activeProjectId, projectId => {
  if (selectedProjectId.value === projectId) return
  selectedProjectId.value = projectId
  knownStatuses.clear()
  if (projectId) {
    localStorage.setItem('clipcraft_selected_project', projectId)
  } else {
    localStorage.removeItem('clipcraft_selected_project')
  }
  void fetchPipeline()
}, { flush: 'sync' })

async function monitorJobs() {
  if (!selectedProjectId.value || document.hidden) return
  try {
    const jobs = await $fetch<any[]>(`/api/jobs?projectId=${selectedProjectId.value}`)
    for (const job of jobs) {
      const previous = knownStatuses.get(job.id)
      if (previous && previous !== job.status && ['completed','needs_review','failed'].includes(job.status)) {
        notify(job.status==='failed'?`${job.kind} gagal: ${job.last_error||'lihat Antrean'}`:`${job.kind} ${job.status==='needs_review'?'siap ditinjau':'selesai'}`,job.status==='failed'?'error':'success')
      }
      knownStatuses.set(job.id,job.status)
    }
    await fetchPipeline()
  } catch {}
}

async function fetchSettings() {
  try {
    const data = await $fetch<any>('/api/settings')
    isDryRun.value = !!data.providers?.dryRun
  } catch (e) {
    console.error('Failed to fetch settings:', e)
  }
}

onMounted(() => {
  fetchProjects()
  fetchSettings()
  window.alert = (message?: any) => notify(message, String(message).toLowerCase().includes('fail') || String(message).toLowerCase().includes('gagal') ? 'error' : 'info')
  jobTimer = setInterval(monitorJobs, 5000)
})

onBeforeUnmount(() => { if (jobTimer) clearInterval(jobTimer) })
</script>

<style scoped>
.layout {
  display: flex;
  min-height: 100vh;
  background: #f5f5f5;
  color: #222;
}

.sidebar {
  --accent: #f85818;
  display: flex;
  flex-direction: column;
  width: 240px;
  min-height: 100vh;
  padding: 1rem;
  background: #1a1a2e;
  color: #fff;
}

.logo {
  display: flex;
  justify-content: center;
  margin-bottom: 1.5rem;
  padding-bottom: 1rem;
  border-bottom: 2px solid var(--accent);
}

.logo img {
  width: 100%;
  height: auto;
  object-fit: contain;
  border-radius: 8px;
}

.project-selector {
  margin-bottom: 1rem;
}

.project-selector label {
  display: block;
  margin-bottom: 0.375rem;
  color: #aaa;
  font-size: 0.6875rem;
  text-transform: uppercase;
}

.project-selector select {
  width: 100%;
  margin-bottom: 0.375rem;
  padding: 0.5rem;
  border: 1px solid rgba(248, 88, 24, 0.4);
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  font-size: 0.8125rem;
}

.project-selector select:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
  border-color: var(--accent);
}

.project-selector option {
  background: #1a1a2e;
  color: #fff;
}

.new-project-link {
  color: var(--accent);
  font-size: 0.75rem;
  text-decoration: none;
}

.new-project-link:hover {
  text-decoration: underline;
}

.dry-run-indicator {
  margin-bottom: 1rem;
  padding: 0.5rem;
  border-radius: 4px;
  background: var(--accent);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 700;
  text-align: center;
}

.sidebar nav {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.125rem;
}

.sidebar nav a,
.sidebar nav .nav-link {
  display: block;
  border-radius: 6px;
  color: #ccc;
  font-size: 0.875rem;
  padding: 0.5rem 0.75rem;
  text-decoration: none;
  transition: background 0.15s, color 0.15s;
}

.sidebar nav a:hover {
  background: rgba(248, 88, 24, 0.15);
  color: #fff;
}

.sidebar nav a.router-link-active {
  background: rgba(248, 88, 24, 0.25);
  color: #fff;
  font-weight: 600;
}

.sidebar nav .disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.nav-divider {
  height: 1px;
  margin: 0.375rem 0;
  background: rgba(255, 255, 255, 0.1);
}

.main {
  flex: 1;
  padding: 1.5rem;
  overflow-y: auto;
}
@media (max-width: 760px) {.layout{display:block}.sidebar{width:auto;min-height:auto}.sidebar nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.main{padding:1rem}}
</style>
