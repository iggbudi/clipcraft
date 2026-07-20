<template>
  <div class="projects-page">
    <div class="page-header">
      <h1>Proyek</h1>
      <NuxtLink to="/projects/new" class="btn-primary">+ Proyek Baru</NuxtLink>
    </div>

    <div v-if="loading" class="loading">Loading projects...</div>

    <div v-else-if="error" class="error">{{ error }}</div>

    <div v-else-if="projects.length === 0" class="empty-state">
      <div class="empty-icon">📁</div>
      <h3>Belum ada project</h3>
      <p>Buat project pertama untuk memulai workflow pembuatan video iklan.</p>
      <NuxtLink to="/projects/new" class="btn-primary">+ Buat Proyek</NuxtLink>
    </div>

    <div v-else class="projects-grid">
      <div
        v-for="project in projects"
        :key="project.id"
        class="project-card"
      >
        <NuxtLink :to="`/projects/${project.id}`" class="card-link" @click="selectProject(project.id)">
          <div class="card-header">
            <h3>{{ project.name }}</h3>
            <span class="status-badge" :class="project.status">
              {{ project.status }}
            </span>
          </div>

          <p v-if="project.brief" class="brief">{{ project.brief }}</p>

          <div class="card-meta">
            <div class="meta-item">
              <span class="meta-label">Step</span>
              <span class="step-badge">{{ project.current_step }}</span>
            </div>
            <div v-if="project.duration" class="meta-item">
              <span class="meta-label">Durasi</span>
              <span>{{ project.duration }}s</span>
            </div>
            <div v-if="project.audience" class="meta-item">
              <span class="meta-label">Audience</span>
              <span>{{ project.audience }}</span>
            </div>
          </div>

          <div class="card-footer">
            <span class="date">{{ formatDate(project.created_at) }}</span>
          </div>
        </NuxtLink>

        <button
          class="delete-btn"
          title="Hapus project"
          @click.stop="deleteProject(project)"
        >
          🗑️
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const projects = ref<any[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const activeProjectId = useState<string>('active-project-id', () => '')

function selectProject(projectId: string) {
  localStorage.setItem('clipcraft_selected_project', projectId)
  activeProjectId.value = projectId
}

async function fetchProjects() {
  loading.value = true
  error.value = null
  try {
    projects.value = await $fetch<any[]>('/api/projects')
  } catch (e: any) {
    error.value = e.message || 'Gagal memuat projects'
  } finally {
    loading.value = false
  }
}

async function deleteProject(project: any) {
  if (!confirm(`Hapus project "${project.name}"? Tindakan ini tidak bisa dibatalkan.`)) {
    return
  }

  try {
    await $fetch(`/api/projects/${project.id}`, { method: 'DELETE' })
    projects.value = projects.value.filter(p => p.id !== project.id)
    if (activeProjectId.value === project.id) {
      localStorage.removeItem('clipcraft_selected_project')
      activeProjectId.value = ''
    }
  } catch (e: any) {
    alert('Gagal menghapus project: ' + (e.message || 'Unknown error'))
  }
}

function formatDate(dateStr: string): string {
  if (!dateStr) return '-'
  const date = new Date(dateStr)
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

onMounted(fetchProjects)
</script>

<style scoped>
.projects-page {
  max-width: 1200px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
}

.page-header h1 {
  margin: 0;
}

.btn-primary {
  background: var(--color-primary);
  color: #fff;
  border: none;
  padding: 0.625rem 1.25rem;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.875rem;
  font-weight: 500;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
}

.btn-primary:hover {
  background: var(--color-primary-hover);
}

.loading {
  text-align: center;
  padding: 3rem;
  color: #888;
}

.error {
  background: #ffebee;
  color: #c62828;
  padding: 1rem;
  border-radius: 6px;
}

.empty-state {
  text-align: center;
  padding: 4rem 2rem;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
}

.empty-icon {
  font-size: 3rem;
  margin-bottom: 1rem;
}

.empty-state h3 {
  margin: 0 0 0.5rem;
  color: #333;
}

.empty-state p {
  margin: 0 0 1.5rem;
  color: #666;
}

.projects-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 1rem;
}

.project-card {
  position: relative;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  transition: box-shadow 0.2s;
}

.project-card:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.card-link {
  display: block;
  padding: 1.25rem;
  text-decoration: none;
  color: inherit;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 0.5rem;
}

.card-header h3 {
  margin: 0;
  font-size: 1.0625rem;
  color: #222;
}

.status-badge {
  font-size: 0.6875rem;
  padding: 0.125rem 0.5rem;
  border-radius: 4px;
  text-transform: uppercase;
  font-weight: 500;
}

.status-badge.active {
  background: #e8f5e9;
  color: #2e7d32;
}

.status-badge.completed {
  background: #e3f2fd;
  color: var(--color-primary-hover);
}

.status-badge.paused {
  background: #fff3e0;
  color: #e65100;
}

.brief {
  margin: 0 0 0.75rem;
  font-size: 0.8125rem;
  color: #666;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-meta {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 0.75rem;
}

.meta-item {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

.meta-label {
  font-size: 0.625rem;
  text-transform: uppercase;
  color: #999;
}

.step-badge {
  font-size: 0.75rem;
  padding: 0.125rem 0.5rem;
  background: #e3f2fd;
  color: var(--color-primary-hover);
  border-radius: 4px;
  display: inline-block;
}

.card-footer {
  padding-top: 0.75rem;
  border-top: 1px solid #f0f0f0;
}

.date {
  font-size: 0.75rem;
  color: #999;
}

.delete-btn {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  background: none;
  border: none;
  cursor: pointer;
  font-size: 1rem;
  opacity: 0;
  transition: opacity 0.2s;
  padding: 0.25rem;
  border-radius: 4px;
}

.project-card:hover .delete-btn {
  opacity: 0.6;
}

.delete-btn:hover {
  opacity: 1 !important;
  background: #ffebee;
}
</style>
