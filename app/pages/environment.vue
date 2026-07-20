<template>
  <div class="environment-page">
    <h1>🏠 Environment Studio</h1>
    <p class="subtitle">Upload foto tempat dan generate environment sheet untuk video iklan.</p>

    <ReferenceStudio
      v-if="projectId"
      type="environment"
      :project-id="projectId"
    />

    <div v-else class="no-project">
      <div class="no-project-icon">🏠</div>
      <h3>Belum ada project yang dipilih</h3>
      <p>Pilih project di sidebar atau buat project baru untuk mulai.</p>
      <div class="no-project-actions">
        <NuxtLink to="/projects/new" class="btn-primary">+ Buat Project Baru</NuxtLink>
        <NuxtLink to="/projects" class="btn-secondary">Lihat Semua Project</NuxtLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const projectId = ref('')

onMounted(() => {
  projectId.value = localStorage.getItem('clipcraft_selected_project') || ''
})
</script>

<style scoped>
.environment-page {
  max-width: 1200px;
}

.subtitle {
  color: #666;
  margin-bottom: 1.5rem;
}

.no-project {
  text-align: center;
  padding: 4rem 2rem;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
}

.no-project-icon {
  font-size: 3rem;
  margin-bottom: 1rem;
}

.no-project h3 {
  margin: 0 0 0.5rem;
  color: #333;
}

.no-project p {
  margin: 0 0 1.5rem;
  color: #666;
}

.no-project-actions {
  display: flex;
  justify-content: center;
  gap: 0.75rem;
}

.btn-primary {
  background: var(--color-primary);
  color: #fff;
  padding: 0.625rem 1.25rem;
  border-radius: 6px;
  text-decoration: none;
  font-size: 0.875rem;
}

.btn-primary:hover {
  background: var(--color-primary-hover);
}

.btn-secondary {
  background: #f5f5f5;
  color: #333;
  border: 1px solid #ddd;
  padding: 0.625rem 1.25rem;
  border-radius: 6px;
  text-decoration: none;
  font-size: 0.875rem;
}

.btn-secondary:hover {
  background: #eee;
}
</style>
