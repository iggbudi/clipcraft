<template>
  <div class="dashboard">
    <!-- Primary Action Hero -->
    <section class="section hero-action">
      <div class="hero-content">
        <h1>ClipCraft</h1>
        <p>Pipeline pembuatan video iklan pendek dari referensi foto aktor, produk, dan tempat.</p>
        <NuxtLink to="/projects/new" class="btn-primary btn-large">
          <Plus :size="18" class="btn-icon" />
          Project Baru
        </NuxtLink>
      </div>
      <div class="hero-status">
        <div class="status-row">
          <div class="status-dot" :class="health && health.database?.ok ? 'up' : 'down'" :aria-label="health && health.database?.ok ? 'Database terhubung' : 'Database gagal'"></div>
          <span>Database</span>
        </div>
        <div class="status-row">
          <div class="status-dot" :class="health && health.kie?.ok ? 'up' : 'down'" :aria-label="health && health.kie?.ok ? 'Kie.ai terhubung' : 'Kie.ai gagal'"></div>
          <span>Kie.ai</span>
        </div>
        <div class="status-row">
          <div class="status-dot" :class="health && health.ffmpeg?.ok ? 'up' : 'down'" :aria-label="health && health.ffmpeg?.ok ? 'FFmpeg tersedia' : 'FFmpeg tidak tersedia'"></div>
          <span>FFmpeg</span>
        </div>
      </div>
    </section>

    <!-- Queue Summary -->
    <section class="section queue-dashboard">
      <div class="section-head">
        <h2>Antrean</h2>
        <NuxtLink to="/queue" class="view-link">Lihat semua</NuxtLink>
      </div>
      <div class="queue-stats" role="list" aria-label="Status antrean">
        <div class="stat-card queued" role="listitem" :aria-label="'Menunggu: ' + queueStats.queued">
          <span class="stat-value">{{ queueStats.queued }}</span>
          <span class="stat-label">Menunggu</span>
        </div>
        <div class="stat-card running" role="listitem" :aria-label="'Berjalan: ' + queueStats.running">
          <span class="stat-value">{{ queueStats.running }}</span>
          <span class="stat-label">Berjalan</span>
        </div>
        <div class="stat-card completed" role="listitem" :aria-label="'Selesai: ' + queueStats.completed">
          <span class="stat-value">{{ queueStats.completed }}</span>
          <span class="stat-label">Selesai</span>
        </div>
        <div class="stat-card failed" role="listitem" :aria-label="'Gagal: ' + queueStats.failed">
          <span class="stat-value">{{ queueStats.failed }}</span>
          <span class="stat-label">Gagal</span>
        </div>
        <div class="stat-card needs_review" role="listitem" :aria-label="'Perlu ditinjau: ' + queueStats.needsReview">
          <span class="stat-value">{{ queueStats.needsReview }}</span>
          <span class="stat-label">Perlu Ditinjau</span>
        </div>
      </div>
    </section>

    <!-- Continue Work -->
    <section class="section projects-section">
      <div class="section-head">
        <h2>Project Aktif</h2>
        <NuxtLink to="/projects" class="view-link">Semua project</NuxtLink>
      </div>
      <ContextualEmptyState v-if="projects.length === 0" title="Belum ada project" description="Buat project pertama, isi brief kampanye, lalu unggah referensi produk." to="/projects/new" action-label="Buat project" />
      <div v-else class="projects-list">
        <NuxtLink
          v-for="project in projects"
          :key="project.id"
          :to="`/projects/${project.id}`"
          class="project-card"
        >
          <div class="project-info">
            <h3>{{ project.name }}</h3>
            <p v-if="project.brief">{{ project.brief }}</p>
          </div>
          <div class="project-meta">
            <span class="step-badge">{{ project.current_step }}</span>
            <span class="date">{{ formatDate(project.created_at) }}</span>
          </div>
        </NuxtLink>
      </div>
    </section>

    <!-- Recent Outputs -->
    <section class="section outputs-section">
      <div class="section-head">
        <h2>Hasil Terbaru</h2>
        <NuxtLink to="/library" class="view-link">Buka pustaka</NuxtLink>
      </div>
      <ContextualEmptyState v-if="recentAssets.length === 0" title="Belum ada hasil generasi" description="Pilih project aktif dan unggah referensi untuk memulai lembar identitas." to="/library" action-label="Buka pustaka" />
      <div v-else class="assets-grid">
        <div v-for="asset in recentAssets" :key="asset.id" class="asset-card">
          <div class="asset-preview">
            <img v-if="asset.mime?.startsWith('image/')" :src="asset.url" :alt="asset.filename" />
            <Music v-else-if="asset.mime?.startsWith('audio/')" class="media-icon" :size="28" />
            <Film v-else-if="asset.mime?.startsWith('video/')" class="media-icon" :size="28" />
            <File v-else class="media-icon" :size="28" />
          </div>
          <div class="asset-info">
            <span class="asset-type">{{ asset.type }}</span>
            <span class="asset-name">{{ asset.filename }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Tutorial -->
    <section class="section tutorial">
      <HelpDrawer title="Alur Pembuatan Video Iklan" trigger-label="Panduan alur kerja">
      <div class="tutorial-content">
        <p class="tutorial-intro">
          ClipCraft membuat video iklan pendek dari referensi foto aktor, produk, dan tempat.
          Ikuti langkah-langkah berikut secara berurutan:
        </p>

        <div class="pipeline">
          <div class="pipeline-step">
            <div class="step-number">1</div>
            <div class="step-body">
              <h3>Buat Project</h3>
              <p>Buat project baru dan isi brief: nama produk, durasi video, target audiens, gaya komunikasi, dan penawaran.</p>
              <NuxtLink to="/projects/new" class="step-link">Buat Project</NuxtLink>
            </div>
          </div>

          <div class="pipeline-step">
            <div class="step-number">2</div>
            <div class="step-body">
              <h3>Unggah Referensi</h3>
              <p>Unggah 3 foto referensi:</p>
              <ul>
                <li><strong>Aktor</strong> — foto orang yang akan jadi karakter di video</li>
                <li><strong>Produk</strong> — foto produk yang akan diiklankan</li>
                <li><strong>Tempat</strong> — foto lokasi/background untuk scene</li>
              </ul>
              <NuxtLink to="/library" class="step-link">Upload di Library</NuxtLink>
            </div>
          </div>

          <div class="pipeline-step">
            <div class="step-number">3</div>
            <div class="step-body">
              <h3>Buat Lembar Identitas (Karakter, Produk, Lingkungan)</h3>
              <p>Untuk setiap referensi, lakukan 2 langkah:</p>
              <ol>
                <li><strong>Buat Prompt</strong> — AI membuat prompt deskripsi dari foto referensi</li>
                <li><strong>Buat Gambar</strong> — AI membuat gambar lembar dari prompt tersebut</li>
              </ol>
              <p class="note">Setiap hasil harus di-<strong>approve</strong> sebelum lanjut ke step berikutnya.</p>
              <div class="step-links">
                <NuxtLink to="/character" class="step-link">Karakter</NuxtLink>
                <NuxtLink to="/product" class="step-link">Produk</NuxtLink>
                <NuxtLink to="/environment" class="step-link">Lingkungan</NuxtLink>
              </div>
            </div>
          </div>

          <div class="pipeline-step">
            <div class="step-number">4</div>
            <div class="step-body">
              <h3>Buat Konsep Scene</h3>
              <p>AI akan membuat konsep scene: hook, alur waktu, dialog, dan penutup. Pilih scene terbaik atau edit sesuai kebutuhan.</p>
              <NuxtLink to="/scene" class="step-link">Scene</NuxtLink>
            </div>
          </div>

          <div class="pipeline-step">
            <div class="step-number">5</div>
            <div class="step-body">
              <h3>Buat Storyboard</h3>
              <p>Buat prompt storyboard dari scene yang dipilih, lalu buat gambar storyboard.</p>
              <NuxtLink to="/storyboard" class="step-link">Storyboard</NuxtLink>
            </div>
          </div>

          <div class="pipeline-step">
            <div class="step-number">6</div>
            <div class="step-body">
              <h3>Buat Audio</h3>
              <p>3 langkah audio:</p>
              <ol>
                <li><strong>Audio Script</strong> — AI membuat script narasi dengan tag performa</li>
                <li><strong>Audio Mentah</strong> — Buat audio dari naskah</li>
                <li><strong>Audio Disesuaikan</strong> — Sesuaikan durasi audio agar pas dengan video</li>
              </ol>
              <NuxtLink to="/audio" class="step-link">Audio</NuxtLink>
            </div>
          </div>

          <div class="pipeline-step">
            <div class="step-number">7</div>
            <div class="step-body">
              <h3>Buat Video Final</h3>
              <p>Buat prompt video, lalu kirim proses generasi. Video memakai referensi karakter, produk, lingkungan, dan audio yang sudah disetujui.</p>
              <NuxtLink to="/video" class="step-link">Video</NuxtLink>
            </div>
          </div>
        </div>

        <div class="tutorial-footer">
          <h3>Tips Penting</h3>
          <ul>
            <li>Setiap step punya <strong>review gate</strong> — approve dulu sebelum lanjut</li>
            <li>Semua job bisa di-<strong>retry</strong> kalau gagal</li>
            <li>Cek <NuxtLink to="/queue">Queue</NuxtLink> untuk monitor status semua job</li>
            <li>Cek <NuxtLink to="/settings">Settings</NuxtLink> untuk konfigurasi provider dan dry run mode</li>
          </ul>
        </div>
      </div>
      </HelpDrawer>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { Plus, Music, Film, File } from '@lucide/vue'

const health = ref<any>(null)
const projects = ref<any[]>([])
const jobs = ref<any[]>([])
const recentAssets = ref<any[]>([])

const queueStats = computed(() => {
  const stats = { queued: 0, running: 0, completed: 0, failed: 0, needsReview: 0 }
  for (const job of jobs.value) {
    if (job.status === 'queued') stats.queued++
    else if (job.status === 'running') stats.running++
    else if (job.status === 'completed') stats.completed++
    else if (job.status === 'failed') stats.failed++
    else if (job.status === 'needs_review') stats.needsReview++
  }
  return stats
})

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString()
}

async function fetchHealth() {
  try {
    health.value = await $fetch('/api/health')
  } catch (e) {
    console.error('Failed to fetch health:', e)
  }
}

async function fetchProjects() {
  try {
    projects.value = await $fetch<any[]>('/api/projects')
  } catch (e) {
    console.error('Failed to fetch projects:', e)
  }
}

async function fetchJobs() {
  try {
    jobs.value = await $fetch<any[]>('/api/jobs')
  } catch (e) {
    console.error('Failed to fetch jobs:', e)
  }
}

async function fetchRecentAssets() {
  try {
    const allAssets = await $fetch<any[]>('/api/assets')
    recentAssets.value = allAssets.slice(0, 6)
  } catch (e) {
    console.error('Failed to fetch assets:', e)
  }
}

onMounted(() => {
  fetchHealth()
  fetchProjects()
  fetchJobs()
  fetchRecentAssets()
})
</script>

<style scoped>
.dashboard {
  max-width: 1000px;
}

/* Hero Action — primary focus area */
.hero-action {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 2rem;
  padding: 2rem;
  background: linear-gradient(135deg, var(--color-primary-soft), #fff);
  border: 1px solid var(--color-primary);
  border-left-width: 4px;
  border-radius: 8px;
}

.hero-content h1 {
  margin: 0 0 0.375rem;
  font-size: var(--text-3xl);
  color: var(--color-text);
}

.hero-content p {
  margin: 0 0 1.25rem;
  color: var(--color-text-secondary);
  font-size: var(--text-base);
  line-height: 1.6;
  max-width: 480px;
}

.btn-large {
  padding: 0.75rem 1.75rem;
  font-size: var(--text-lg);
  border-radius: 8px;
}

.btn-icon {
  margin-right: 0.5rem;
}

.hero-status {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  padding: 0.875rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  min-width: 160px;
}

.status-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: var(--text-xs);
  color: var(--color-text-secondary);
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.status-dot.up { background: var(--color-success); }
.status-dot.down { background: var(--color-error); }

/* Sections */
.section {
  margin-bottom: 1.5rem;
  padding: 1.25rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
}

.section-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.section-head h2 {
  margin: 0;
  font-size: var(--text-xl);
}

.view-link {
  color: var(--color-primary);
  text-decoration: none;
  font-size: var(--text-sm);
}

.view-link:hover {
  text-decoration: underline;
}

/* Queue Stats */
.queue-stats {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.stat-card {
  padding: 0.875rem 1rem;
  border-radius: 6px;
  text-align: center;
  min-width: 90px;
  flex: 1;
}

.stat-card.queued { background: var(--color-info-bg); }
.stat-card.running { background: var(--color-warning-bg); }
.stat-card.completed { background: var(--color-success-bg); }
.stat-card.failed { background: var(--color-error-bg); }
.stat-card.needs_review { background: var(--color-warning-bg); }

.stat-value {
  display: block;
  font-size: var(--text-3xl);
  font-weight: 700;
  color: var(--color-text);
}

.stat-label {
  display: block;
  font-size: var(--text-xs);
  color: var(--color-text-secondary);
  margin-top: 0.125rem;
}

/* Projects List */
.projects-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.project-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.875rem;
  background: #fafafa;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  text-decoration: none;
  color: inherit;
  transition: background 0.15s, border-color 0.15s;
}

.project-card:hover {
  background: var(--color-primary-soft);
  border-color: var(--color-primary);
}

.project-info h3 {
  margin: 0 0 0.25rem;
  font-size: var(--text-lg);
}

.project-info p {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
}

.project-meta {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.step-badge {
  font-size: var(--text-xs);
  padding: 0.125rem 0.5rem;
  background: var(--color-primary-light);
  color: var(--color-primary-hover);
  border-radius: 4px;
  text-transform: uppercase;
  font-weight: 500;
}

.date {
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}

/* Assets Grid */
.assets-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 0.75rem;
}

.asset-card {
  border: 1px solid var(--color-border);
  border-radius: 6px;
  overflow: hidden;
  transition: border-color 0.15s;
}

.asset-card:hover {
  border-color: var(--color-primary);
}

.asset-preview {
  aspect-ratio: 16/10;
  background: #f8f8f8;
  display: flex;
  align-items: center;
  justify-content: center;
}

.asset-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.media-icon {
  color: var(--color-text-muted);
}

.asset-info {
  padding: 0.5rem;
}

.asset-type {
  display: block;
  font-size: 0.625rem;
  text-transform: uppercase;
  color: var(--color-text-muted);
}

.asset-name {
  display: block;
  font-size: var(--text-xs);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.loading {
  text-align: center;
  padding: 1rem;
  color: var(--color-text-muted);
}

/* Tutorial */
.tutorial-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.tutorial-header h2 {
  margin: 0;
}

.toggle-btn {
  background: var(--color-primary);
  color: #fff;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 6px;
  cursor: pointer;
  font-size: var(--text-sm);
}

.toggle-btn:hover {
  background: var(--color-primary-hover);
}

.tutorial-content {
  margin-top: 1rem;
}

.tutorial-intro {
  color: var(--color-text-secondary);
  margin-bottom: 1.25rem;
  line-height: 1.6;
}

.pipeline {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.pipeline-step {
  display: flex;
  gap: 1rem;
  padding: 1.25rem 0;
  border-bottom: 1px solid var(--color-border);
}

.pipeline-step:last-child {
  border-bottom: none;
}

.step-number {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  background: var(--color-primary);
  color: #fff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: var(--text-sm);
}

.step-body h3 {
  margin: 0 0 0.5rem;
  font-size: var(--text-lg);
  color: var(--color-text);
}

.step-body p {
  margin: 0 0 0.5rem;
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
  line-height: 1.5;
}

.step-body ul,
.step-body ol {
  margin: 0 0 0.5rem;
  padding-left: 1.25rem;
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
  line-height: 1.6;
}

.step-body li {
  margin-bottom: 0.25rem;
}

.note {
  background: var(--color-warning-bg);
  border-left: 3px solid var(--color-warning);
  padding: 0.5rem 0.75rem;
  border-radius: 0 4px 4px 0;
  font-size: var(--text-sm) !important;
}

.step-links {
  display: flex;
  gap: 0.75rem;
  margin-top: 0.5rem;
}

.step-link {
  color: var(--color-primary);
  text-decoration: none;
  font-size: var(--text-sm);
  font-weight: 500;
}

.step-link:hover {
  text-decoration: underline;
}

.tutorial-footer {
  margin-top: 1.5rem;
  padding: 1rem;
  background: #f9f9f9;
  border-radius: 6px;
}

.tutorial-footer h3 {
  margin: 0 0 0.75rem;
  font-size: var(--text-lg);
}

.tutorial-footer ul {
  margin: 0;
  padding-left: 1.25rem;
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
  line-height: 1.7;
}

.tutorial-footer a {
  color: var(--color-primary);
  text-decoration: none;
}

.tutorial-footer a:hover {
  text-decoration: underline;
}

@media (max-width: 700px) {
  .hero-action {
    flex-direction: column;
  }
  .hero-content {
    width: 100%;
  }
  .hero-content p {
    max-width: none;
  }
  .hero-status {
    flex-direction: row;
    width: 100%;
  }
  .btn-large {
    width: 100%;
    justify-content: center;
  }
}
</style>
