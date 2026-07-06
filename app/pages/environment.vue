<template>
  <div class="environment-page">
    <h1>Environment Studio</h1>
    <p>Place reference upload and environment sheet generation.</p>

    <ReferenceStudio
      v-if="projectId"
      type="environment"
      :project-id="projectId"
    />

    <div v-else class="no-project">
      <p>Select a project first to use Environment Studio</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const route = useRoute()
const projectId = computed(() => {
  return route.query.projectId as string || ''
})
</script>

<style scoped>
.environment-page {
  max-width: 1200px;
}

.no-project {
  text-align: center;
  padding: 3rem;
  color: #888;
}
</style>
