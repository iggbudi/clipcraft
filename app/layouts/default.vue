<template>
  <div class="layout">
    <aside class="sidebar">
      <div class="logo">
        <h1>ClipCraft</h1>
      </div>
      <div v-if="isDryRun" class="dry-run-indicator">
        ⚠️ DRY RUN
      </div>
      <nav>
        <NuxtLink to="/">Dashboard</NuxtLink>
        <NuxtLink to="/projects">Projects</NuxtLink>
        <NuxtLink to="/character">Character</NuxtLink>
        <NuxtLink to="/product">Product</NuxtLink>
        <NuxtLink to="/environment">Environment</NuxtLink>
        <NuxtLink to="/scene">Scene</NuxtLink>
        <NuxtLink to="/storyboard">Storyboard</NuxtLink>
        <NuxtLink to="/audio">Audio</NuxtLink>
        <NuxtLink to="/video">Video</NuxtLink>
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

const isDryRun = ref(false)

onMounted(async () => {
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
  width: 220px;
  background: #1a1a2e;
  color: #eee;
  padding: 1rem;
}
.sidebar .logo h1 {
  font-size: 1.25rem;
  margin-bottom: 1.5rem;
  color: #fff;
}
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
.sidebar nav {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.sidebar nav a {
  color: #ccc;
  text-decoration: none;
  padding: 0.5rem 0.75rem;
  border-radius: 6px;
  font-size: 0.875rem;
}
.sidebar nav a:hover,
.sidebar nav a.router-link-active {
  background: rgba(255,255,255,0.1);
  color: #fff;
}
.main {
  flex: 1;
  padding: 1.5rem;
  background: #f5f5f5;
}
</style>
