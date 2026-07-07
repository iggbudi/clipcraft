<template>
  <div class="layout">
    <aside class="sidebar">
      <div class="logo">
        <h1>ClipCraft</h1>
      </div>

      <div class="project-selector">
        <label>Active Project</label>
        <select v-model="selectedProjectId" @change="onProjectChange">
          <option value="">-- Pilih Project --</option>
          <option v-for="project in projects" :key="project.id" :value="project.id">
            {{ project.name }}
          </option>
        </select>
        <NuxtLink to="/projects/new" class="new-project-link">+ Baru</NuxtLink>
      </div>

      <div v-if="isDryRun" class="dry-run-indicator">DRY RUN</div>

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
import { onMounted, ref } from 'vue'

const isDryRun = ref(false)
const projects = ref<any[]>([])
const selectedProjectId = ref('')

async function fetchProjects() {
  try {
    projects.value = await $fetch<any[]>('/api/projects')
    const savedId = localStorage.getItem('clipcraft_selected_project')

    if (savedId && projects.value.some(project => project.id === savedId)) {
      selectedProjectId.value = savedId
    }
  } catch (e) {
    console.error('Failed to fetch projects:', e)
  }
}

function onProjectChange() {
  localStorage.setItem('clipcraft_selected_project', selectedProjectId.value)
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
})
</script>

<style scoped>
.layout {
  display: flex;
  min-height: 100vh;
  background: #f5f5f5;
  color: #222;
}

.sidebar {
  display: flex;
  flex-direction: column;
  width: 240px;
  min-height: 100vh;
  padding: 1rem;
  background: #1a1a2e;
  color: #fff;
}

.logo h1 {
  margin: 0 0 1.5rem;
  font-size: 1.25rem;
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
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  font-size: 0.8125rem;
}

.project-selector option {
  background: #1a1a2e;
  color: #fff;
}

.new-project-link {
  color: #64b5f6;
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
  background: #ff9800;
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

.sidebar nav a {
  border-radius: 6px;
  color: #ccc;
  font-size: 0.875rem;
  padding: 0.5rem 0.75rem;
  text-decoration: none;
  transition: background 0.15s, color 0.15s;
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
  opacity: 0.5;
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
</style>
