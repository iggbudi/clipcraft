<template>
  <div class="layout">
    <aside class="sidebar">
      <div class="logo">
        <h1>ClipCraft</h1>
      </div>

      <!-- Project Selector -->
      <div class="project-selector">
        <label>Active Project</label>
        <select v-model="selectedProjectId" @change="onProjectChange">
          <option value="">-- Pilih Project --</option>
          <option v-for="p in projects" :key="p.id" :value="p.id">
            {{ p.name }}
          </option>
        </select>
        <NuxtLink to="/projects/new" class="new-project-link">+ Baru</NuxtLink>
      </div>

      <div v-if="isDryRun" class="dry-run-indicator">
        ⚠️ DRY RUN
      </div>

      <nav>
        <NuxtLink to="/">Dashboard</NuxtLink>
        <NuxtLink to="/projects">Projects</NuxtLink>
        <div class="nav-divider"></div>
        <NuxtLink to="/character" :class="{ disabled: !selectedProjectId }">Character</NuxtLink>
        <NuxtLink to="/product" :class="{ disabled: !selectedProjectId }">Product</NuxtLink>
        <NuxtLink to="/environment" :class="{ disabled: !selectedProjectId }">Environment</NuxtLink>
        <NuxtLink to="/scene" :class="{ disabled: !selectedProjectId }">Scene</NuxtLink>
        <NuxtLink to="/storyboard" :class="{ disabled: !selectedProjectId }">Storyboard</NuxtLink>
        <NuxtLink to="/audio" :class="{ disabled: !selectedProjectId }">Audio</NuxtLink>
        <NuxtLink to="/video" :class="{ disabled: !selectedProjectId }">Video</NuxtLink>
        <div class="nav-divider"></div>
        <NuxtLink to="/library">Library</NuxtLink>
        <NuxtLink to="/queue">Queue</NuxtLink>
        <NuxtLink to="/settings">Settings</NuxtLink>
      </nav>
    </aside>
    <main class="main">
      <slot />
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'

const router = useRouter()
const isDryRun = ref(false)
const projects = ref<any[]>([])
const selectedProjectId = ref('')

async function fetchProjects() {
  try {
    projects.value = await $fetch<any[]>('/api/projects')
    // Restore from localStorage
    const savedId = localStorage.getItem('clipcraft_selected_project')
    if (savedId && projects.value.find(p => p.id === savedId)) {
      selectedProjectId.value = savedId
    }
  } catch (e) {
    console.error('Failed to fetch projects:', e)
  }
}

function onProjectChange() {
  localStorage.setItem('clipcraft_selected_project', selectedProjectId.value)
}

onMounted(async () => {
  await fetchProjects()
  try {
    const data = await $fetch('/api/settings')
    isDryRun.value = data.providers?.dryRun || false
  } catch (e) {
    // Ignore error
  }
})
</script>

<style scoped>
.layout {
  display: flex;
  min-height: 100vh;
}

.sidebar {
  width: 240px;
  background: #1a1a2e;
  color: #eee;
  padding: 1rem;
  display: flex;
  flex-direction: column;
}

.sidebar .logo h1 {
  font-size: 1.25rem;
  margin: 0 0 1rem;
  color: #fff;
}

/* Project Selector */
.project-selector {
  margin-bottom: 1.25rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.project-selector label {
  display: block;
  font-size: 0.6875rem;
  text-transform: uppercase;
  color: #888;
  margin-bottom: 0.375rem;
  letter-spacing: 0.5px;
}

.project-selector select {
  width: 100%;
  padding: 0.5rem;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 4px;
  color: #fff;
  font-size: 0.8125rem;
  margin-bottom: 0.375rem;
}

.project-selector select option {
  background: #1a1a2e;
  color: #fff;
}

.new-project-link {
  display: inline-block;
  color: #64b5f6;
  text-decoration: none;
  font-size: 0.75rem;
}

.new-project-link:hover {
  text-decoration: underline;
}

/* Dry Run */
.dry-run-indicator {
  background: #ff9800;
  color: #fff;
  padding: 0.5rem;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 700;
  text-align: center;
  margin-bottom: 1rem;
  text-transform: uppercase;
  letter-spacing: 1px;
}

/* Navigation */
.sidebar nav {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  flex: 1;
}

.sidebar nav a {
  color: #ccc;
  text-decoration: none;
  padding: 0.5rem 0.75rem;
  border-radius: 6px;
  font-size: 0.875rem;
  transition: all 0.15s;
}

.sidebar nav a:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.sidebar nav a.router-link-active {
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
  font-weight: 500;
}

.sidebar nav a.disabled {
  opacity: 0.35;
  pointer-events: none;
}

.nav-divider {
  height: 1px;
  background: rgba(255, 255, 255, 0.1);
  margin: 0.375rem 0;
}

/* Main */
.main {
  flex: 1;
  padding: 1.5rem;
  background: #f5f5f5;
  overflow-y: auto;
}
</style>
