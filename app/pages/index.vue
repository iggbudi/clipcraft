<template>
  <div class="dashboard">
    <h1>Dashboard</h1>

    <!-- Quick Start -->
    <section class="section quick-start">
      <h2>Quick Start</h2>
      <NuxtLink to="/projects/new" class="btn-primary">
        + New Project
      </NuxtLink>
    </section>

    <!-- Tutorial -->
    <section class="section tutorial">
      <div class="tutorial-header">
        <h2>📖 Tutorial — Alur Pembuatan Video Iklan</h2>
        <button class="toggle-btn" @click="showTutorial = !showTutorial">
          {{ showTutorial ? 'Tutup' : 'Buka Tutorial' }}
        </button>
      </div>

      <div v-if="showTutorial" class="tutorial-content">
        <p class="tutorial-intro">
          ClipCraft membuat video iklan pendek dari referensi foto aktor, produk, dan tempat.
          Ikuti langkah-langkah berikut secara berurutan:
        </p>

        <div class="pipeline">
          <!-- Step 1 -->
          <div class="pipeline-step">
            <div class="step-number">1</div>
            <div class="step-body">
              <h3>Buat Project</h3>
              <p>Buat project baru dan isi brief: nama produk, durasi video, target audience, tone, dan offer.</p>
              <NuxtLink to="/projects/new" class="step-link">→ Buat Project</NuxtLink>
            </div>
          </div>

          <!-- Step 2 -->
          <div class="pipeline-step">
            <div class="step-number">2</div>
            <div class="step-body">
              <h3>Upload Referensi</h3>
              <p>Upload 3 foto referensi:</p>
              <ul>
                <li><strong>Aktor</strong> — foto orang yang akan jadi karakter di video</li>
                <li><strong>Produk</strong> — foto produk yang akan diiklankan</li>
                <li><strong>Tempat</strong> — foto lokasi/background untuk scene</li>
              </ul>
              <NuxtLink to="/library" class="step-link">→ Upload di Library</NuxtLink>
            </div>
          </div>

          <!-- Step 3 -->
          <div class="pipeline-step">
            <div class="step-number">3</div>
            <div class="step-body">
              <h3>Generate Sheet (Karakter, Produk, Lingkungan)</h3>
              <p>Untuk setiap referensi, lakukan 2 langkah:</p>
              <ol>
                <li><strong>Buat Prompt</strong> — AI membuat prompt deskripsi dari foto referensi</li>
                <li><strong>Generate Image</strong> — AI membuat gambar sheet dari prompt tersebut</li>
              </ol>
              <p class="note">⚠️ Setiap hasil harus di-<strong>approve</strong> sebelum lanjut ke step berikutnya.</p>
              <div class="step-links">
                <NuxtLink to="/character" class="step-link">→ Karakter</NuxtLink>
                <NuxtLink to="/product" class="step-link">→ Produk</NuxtLink>
                <NuxtLink to="/environment" class="step-link">→ Lingkungan</NuxtLink>
              </div>
            </div>
          </div>

          <!-- Step 4 -->
          <div class="pipeline-step">
            <div class="step-number">4</div>
            <div class="step-body">
              <h3>Brainstorm Scene</h3>
              <p>AI akan membuat konsep scene: hook, timeline, dialog, dan ending. Pilih scene terbaik atau edit sesuai keinginan.</p>
              <NuxtLink to="/scene" class="step-link">→ Scene</NuxtLink>
            </div>
          </div>

          <!-- Step 5 -->
          <div class="pipeline-step">
            <div class="step-number">5</div>
            <div class="step-body">
              <h3>Generate Storyboard</h3>
              <p>Buat prompt storyboard dari scene yang dipilih, lalu generate gambar storyboard.</p>
              <NuxtLink to="/storyboard" class="step-link">→ Storyboard</NuxtLink>
            </div>
          </div>

          <!-- Step 6 -->
          <div class="pipeline-step">
            <div class="step-number">6</div>
            <div class="step-body">
              <h3>Generate Audio</h3>
              <p>3 langkah audio:</p>
              <ol>
                <li><strong>Audio Script</strong> — AI membuat script narasi dengan tag performa</li>
                <li><strong>Raw Audio</strong> — Generate audio dari script</li>
                <li><strong>Fitted Audio</strong> — Sesuaikan durasi audio agar pas dengan video</li>
              </ol>
              <NuxtLink to="/audio" class="step-link">→ Audio</NuxtLink>
            </div>
          </div>

          <!-- Step 7 -->
          <div class="pipeline-step">
            <div class="step-number">7</div>
            <div class="step-body">
              <h3>Generate Video Final</h3>
              <p>Buat prompt video (Seedance 2), lalu submit job video. Video akan di-generate dengan referensi aktor, produk, tempat, dan audio yang sudah di-approve.</p>
              <NuxtLink to="/video" class="step-link">→ Video</NuxtLink>
            </div>
          </div>
        </div>

        <div class="tutorial-footer">
          <h3>💡 Tips Penting</h3>
          <ul>
            <li>Setiap step punya <strong>review gate</strong> — approve dulu sebelum lanjut</li>
            <li>Semua job bisa di-<strong>retry</strong> kalau gagal</li>
            <li>Cek <NuxtLink to="/queue">Queue</NuxtLink> untuk monitor status semua job</li>
            <li>Cek <NuxtLink to="/settings">Settings</NuxtLink> untuk konfigurasi provider dan dry run mode</li>
          </ul>
        </div>
      </div>
    </section>

    <!-- Provider Health -->
    <section class="section">
      <h2>Provider Health</h2>
      <div v-if="health" class="health-grid">
        <div class="health-card" :class="{ ok: health.database?.ok }">
          <span class="health-icon">{{ health.database?.ok ? '✅' : '❌' }}</span>
          <span class="health-label">Database</span>
        </div>
        <div class="health-card" :class="{ ok: health.storage?.ok }">
          <span class="health-icon">{{ health.storage?.ok ? '✅' : '❌' }}</span>
          <span class="health-label">Storage</span>
        </div>
        <div class="health-card" :class="{ ok: health.ffmpeg?.ok }">
          <span class="health-icon">{{ health.ffmpeg?.ok ? '✅' : '❌' }}</span>
          <span class="health-label">FFmpeg</span>
        </div>
        <div class="health-card" :class="{ ok: health.promptLlm?.ok }">
          <span class="health-icon">{{ health.promptLlm?.ok ? '✅' : '❌' }}</span>
          <span class="health-label">Prompt LLM</span>
        </div>
        <div class="health-card" :class="{ ok: health.kie?.ok }">
          <span class="health-icon">{{ health.kie?.ok ? '✅' : '❌' }}</span>
          <span class="health-label">Kie.ai</span>
        </div>
      </div>
      <div v-else class="loading">Loading health status...</div>
    </section>

    <!-- Queue Summary -->
    <section class="section">
      <h2>Queue Summary</h2>
      <div class="queue-stats">
        <div class="stat-card queued">
          <span class="stat-value">{{ queueStats.queued }}</span>
          <span class="stat-label">Queued</span>
        </div>
        <div class="stat-card running">
          <span class="stat-value">{{ queueStats.running }}</span>
          <span class="stat-label">Running</span>
        </div>
        <div class="stat-card completed">
          <span class="stat-value">{{ queueStats.completed }}</span>
          <span class="stat-label">Completed</span>
        </div>
        <div class="stat-card failed">
          <span class="stat-value">{{ queueStats.failed }}</span>
          <span class="stat-label">Failed</span>
        </div>
        <div class="stat-card needs_review">
          <span class="stat-value">{{ queueStats.needsReview }}</span>
          <span class="stat-label">Needs Review</span>
        </div>
      </div>
      <NuxtLink to="/queue" class="view-link">View All Jobs →</NuxtLink>
    </section>

    <!-- Continue Work -->
    <section class="section">
      <h2>Continue Work</h2>
      <div v-if="projects.length === 0" class="empty-state">
        <p>No projects yet. Create one to get started!</p>
      </div>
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
    <section class="section">
      <h2>Recent Outputs</h2>
      <div v-if="recentAssets.length === 0" class="empty-state">
        <p>No outputs generated yet.</p>
      </div>
      <div v-else class="assets-grid">
        <div v-for="asset in recentAssets" :key="asset.id" class="asset-card">
          <div class="asset-preview">
            <img v-if="asset.mime?.startsWith('image/')" :src="asset.url" :alt="asset.filename" />
            <span v-else-if="asset.mime?.startsWith('audio/')" class="icon">🎵</span>
            <span v-else-if="asset.mime?.startsWith('video/')" class="icon">🎬</span>
            <span v-else class="icon">📄</span>
          </div>
          <div class="asset-info">
            <span class="asset-type">{{ asset.type }}</span>
            <span class="asset-name">{{ asset.filename }}</span>
          </div>
        </div>
      </div>
      <NuxtLink to="/library" class="view-link">View Library →</NuxtLink>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'

const health = ref<any>(null)
const projects = ref<any[]>([])
const jobs = ref<any[]>([])
const recentAssets = ref<any[]>([])
const showTutorial = ref(false)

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
  max-width: 1200px;
}

.section {
  margin-bottom: 2rem;
  padding: 1.5rem;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
}

.section h2 {
  font-size: 1.125rem;
  margin: 0 0 1rem;
}

.quick-start {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.quick-start h2 {
  margin: 0;
}

.btn-primary {
  background: #1976d2;
  color: #fff;
  border: none;
  padding: 0.75rem 1.5rem;
  border-radius: 6px;
  cursor: pointer;
  font-size: 1rem;
  text-decoration: none;
  display: inline-block;
}

.health-grid {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
}

.health-card {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  background: #f5f5f5;
  border-radius: 6px;
  min-width: 120px;
}

.health-card.ok {
  background: #e8f5e9;
}

.health-icon {
  font-size: 1.25rem;
}

.health-label {
  font-size: 0.875rem;
  font-weight: 500;
}

.queue-stats {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
}

.stat-card {
  padding: 1rem;
  border-radius: 6px;
  text-align: center;
  min-width: 100px;
}

.stat-card.queued { background: #e3f2fd; }
.stat-card.running { background: #fff3e0; }
.stat-card.completed { background: #e8f5e9; }
.stat-card.failed { background: #ffebee; }
.stat-card.needs_review { background: #fff3e0; }

.stat-value {
  display: block;
  font-size: 1.5rem;
  font-weight: 700;
}

.stat-label {
  display: block;
  font-size: 0.75rem;
  color: #666;
  margin-top: 0.25rem;
}

.view-link {
  display: inline-block;
  margin-top: 1rem;
  color: #1976d2;
  text-decoration: none;
  font-size: 0.875rem;
}

.view-link:hover {
  text-decoration: underline;
}

.projects-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.project-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  background: #f9f9f9;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  text-decoration: none;
  color: inherit;
}

.project-card:hover {
  background: #f0f0f0;
}

.project-info h3 {
  margin: 0 0 0.25rem;
  font-size: 1rem;
}

.project-info p {
  margin: 0;
  font-size: 0.8125rem;
  color: #666;
}

.project-meta {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.step-badge {
  font-size: 0.6875rem;
  padding: 0.125rem 0.5rem;
  background: #e3f2fd;
  color: #1565c0;
  border-radius: 4px;
  text-transform: uppercase;
}

.date {
  font-size: 0.75rem;
  color: #888;
}

.empty-state {
  text-align: center;
  padding: 2rem;
  color: #888;
}

.assets-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 1rem;
}

.asset-card {
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  overflow: hidden;
}

.asset-preview {
  aspect-ratio: 16/10;
  background: #f5f5f5;
  display: flex;
  align-items: center;
  justify-content: center;
}

.asset-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.asset-preview .icon {
  font-size: 2rem;
}

.asset-info {
  padding: 0.5rem;
}

.asset-type {
  display: block;
  font-size: 0.625rem;
  text-transform: uppercase;
  color: #888;
}

.asset-name {
  display: block;
  font-size: 0.75rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.loading {
  text-align: center;
  padding: 1rem;
  color: #888;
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
  background: #1976d2;
  color: #fff;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.875rem;
}

.toggle-btn:hover {
  background: #1565c0;
}

.tutorial-content {
  margin-top: 1rem;
}

.tutorial-intro {
  color: #555;
  margin-bottom: 1.5rem;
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
  border-bottom: 1px solid #eee;
}

.pipeline-step:last-child {
  border-bottom: none;
}

.step-number {
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  background: #1976d2;
  color: #fff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 0.875rem;
}

.step-body h3 {
  margin: 0 0 0.5rem;
  font-size: 1rem;
  color: #222;
}

.step-body p {
  margin: 0 0 0.5rem;
  color: #555;
  font-size: 0.875rem;
  line-height: 1.5;
}

.step-body ul,
.step-body ol {
  margin: 0 0 0.5rem;
  padding-left: 1.25rem;
  color: #555;
  font-size: 0.875rem;
  line-height: 1.6;
}

.step-body li {
  margin-bottom: 0.25rem;
}

.note {
  background: #fff8e1;
  border-left: 3px solid #ffc107;
  padding: 0.5rem 0.75rem;
  border-radius: 0 4px 4px 0;
  font-size: 0.8125rem !important;
}

.step-links {
  display: flex;
  gap: 0.75rem;
  margin-top: 0.5rem;
}

.step-link {
  color: #1976d2;
  text-decoration: none;
  font-size: 0.8125rem;
  font-weight: 500;
}

.step-link:hover {
  text-decoration: underline;
}

.tutorial-footer {
  margin-top: 1.5rem;
  padding: 1rem;
  background: #f5f5f5;
  border-radius: 6px;
}

.tutorial-footer h3 {
  margin: 0 0 0.75rem;
  font-size: 0.9375rem;
}

.tutorial-footer ul {
  margin: 0;
  padding-left: 1.25rem;
  font-size: 0.875rem;
  color: #555;
  line-height: 1.7;
}

.tutorial-footer a {
  color: #1976d2;
  text-decoration: none;
}

.tutorial-footer a:hover {
  text-decoration: underline;
}
</style>
