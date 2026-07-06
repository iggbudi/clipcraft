<template>
  <div class="product-page">
    <h1>Product Studio</h1>
    <p>Product reference upload and product sheet generation.</p>

    <ReferenceStudio
      v-if="projectId"
      type="product"
      :project-id="projectId"
    />

    <div v-else class="no-project">
      <p>Select a project first to use Product Studio</p>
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
.product-page {
  max-width: 1200px;
}

.no-project {
  text-align: center;
  padding: 3rem;
  color: #888;
}
</style>
