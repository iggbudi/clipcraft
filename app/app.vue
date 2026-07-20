<template>
  <div>
    <NuxtLayout>
      <NuxtPage :page-key="`${route.fullPath}:${activeProjectId || 'no-project'}`" />
    </NuxtLayout>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
const activeProjectId = useState<string>('active-project-id', () => {
  if (import.meta.client) {
    return localStorage.getItem('clipcraft_selected_project') || ''
  }
  return ''
})
</script>
