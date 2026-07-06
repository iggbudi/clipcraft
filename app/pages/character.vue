<template>
  <div class="character-page">
    <h1>Character Studio</h1>
    <p>Actor reference upload and character sheet generation.</p>

    <ReferenceStudio
      v-if="projectId"
      type="character"
      :project-id="projectId"
    />

    <div v-else class="no-project">
      <p>Select a project first to use Character Studio</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const route = useRoute()
const projectId = computed(() => {
  // Get project ID from query or from selected project
  return route.query.projectId as string || ''
})
</script>

<style scoped>
.character-page {
  max-width: 1200px;
}

.no-project {
  text-align: center;
  padding: 3rem;
  color: #888;
}
</style>
