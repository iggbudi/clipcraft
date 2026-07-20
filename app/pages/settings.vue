<template>
  <div class="settings">
    <h1>Pengaturan</h1>

    <!-- Dry Run Banner -->
    <div v-if="isDryRun" class="dry-run-banner">
      ⚠️ DRY RUN MODE ACTIVE — No API calls will be made. Mock responses will be used.
    </div>

    <!-- Dry Run Toggle -->
    <section class="section">
      <h2>🧪 Mode Pengujian</h2>
      <div class="dry-run-toggle">
        <div class="toggle-info">
          <strong>Mode Simulasi</strong>
          <p>Jika aktif, panggilan API ke Kie.ai dan 9router dilewati dan aplikasi memakai respons simulasi.</p>
        </div>
        <label class="toggle-switch">
          <input
            type="checkbox"
            :checked="isDryRun"
            @change="toggleDryRun"
          />
          <span class="toggle-slider"></span>
        </label>
      </div>
      <div v-if="dryRunLoading" class="loading-text">Memperbarui...</div>
    </section>

    <section class="section">
      <h2>Status Layanan</h2>
      <div class="status-grid">
        <div class="status-card">
          <div class="status-icon" :class="{ ok: providers?.promptLlm?.configured }">
            {{ providers?.promptLlm?.configured ? '✅' : '❌' }}
          </div>
          <div>
            <strong>Prompt LLM ({{ providers?.promptLlm?.provider || '9router' }})</strong>
            <p>{{ providers?.promptLlm?.configured ? 'Terhubung' : 'API key belum tersedia' }}</p>
            <details v-if="providers?.promptLlm?.model" class="model"><summary>Lanjutan</summary>Model: {{ providers.promptLlm.model }}</details>
          </div>
        </div>

        <div class="status-card">
          <div class="status-icon" :class="{ ok: providers?.kie?.configured }">
            {{ providers?.kie?.configured ? '✅' : '❌' }}
          </div>
          <div>
            <strong>Kie.ai</strong>
            <p>{{ providers?.kie?.configured ? 'Terhubung' : 'API key belum tersedia' }}</p>
          </div>
        </div>

        <div class="status-card">
          <div class="status-icon" :class="{ ok: providers?.database?.configured }">
            {{ providers?.database?.configured ? '✅' : '❌' }}
          </div>
          <div>
            <strong>Database (Turso)</strong>
            <p>{{ providers?.database?.configured ? 'Terhubung' : 'Belum dikonfigurasi' }}</p>
          </div>
        </div>

        <div class="status-card">
          <div class="status-icon" :class="{ ok: providers?.ffmpeg?.configured }">
            {{ providers?.ffmpeg?.configured ? '✅' : '❌' }}
          </div>
          <div>
            <strong>FFmpeg</strong>
            <p>{{ providers?.ffmpeg?.configured ? 'Tersedia' : 'Tidak ditemukan' }}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <h2>Template Prompt</h2>
      <div v-if="loading">Memuat...</div>
      <div v-else-if="error" class="error">{{ error }}</div>
      <table v-else class="templates-table">
        <thead>
          <tr>
            <th>Kunci</th>
            <th>Judul</th>
            <th>Versi</th>
            <th>Dibuat</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="t in templates" :key="t.key">
            <td><code>{{ t.key }}</code></td>
            <td>{{ t.title }}</td>
            <td>v{{ t.version }}</td>
            <td>{{ formatDate(t.created_at) }}</td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
</template>

<script setup lang="ts">
const loading = ref(true)
const error = ref<string | null>(null)
const providers = ref<any>(null)
const templates = ref<any[]>([])
const isDryRun = ref(false)
const dryRunLoading = ref(false)

async function fetchSettings() {
  loading.value = true
  error.value = null
  try {
    const data: any = await $fetch('/api/settings')
    providers.value = data.providers
    templates.value = data.templates
    // Check if dry run is active
    isDryRun.value = data.providers?.dryRun || false
  } catch (e: any) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}

async function toggleDryRun() {
  dryRunLoading.value = true
  try {
    const result = await $fetch<any>('/api/settings', {
      method: 'PATCH',
      body: { dryRun: !isDryRun.value },
    })
    isDryRun.value = result.dryRun
  } catch (e: any) {
    alert('Gagal memperbarui mode simulasi: ' + e.message)
  } finally {
    dryRunLoading.value = false
  }
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString()
}

onMounted(fetchSettings)
</script>

<style scoped>
.settings {
  max-width: 800px;
}
.section {
  margin-bottom: 2rem;
}
.section h2 {
  margin-bottom: 1rem;
  font-size: 1.125rem;
}
.status-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 1rem;
}
.status-card {
  display: flex;
  gap: 0.75rem;
  padding: 1rem;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
}
.status-icon {
  font-size: 1.25rem;
}
.status-card p {
  margin: 0.25rem 0 0;
  font-size: 0.875rem;
  color: #666;
}
.model {
  font-size: 0.75rem !important;
  color: #888 !important;
}
.templates-table {
  width: 100%;
  border-collapse: collapse;
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
}
.templates-table th,
.templates-table td {
  padding: 0.75rem 1rem;
  text-align: left;
  border-bottom: 1px solid #e0e0e0;
}
.templates-table th {
  background: #f5f5f5;
  font-weight: 600;
  font-size: 0.875rem;
}
.templates-table code {
  background: #f0f0f0;
  padding: 0.125rem 0.375rem;
  border-radius: 4px;
  font-size: 0.8125rem;
}
.error {
  color: #dc3545;
  padding: 1rem;
  background: #fff;
  border: 1px solid #dc3545;
  border-radius: 8px;
}
.dry-run-banner {
  background: #fff3e0;
  color: #e65100;
  padding: 1rem;
  border: 1px solid #ff9800;
  border-radius: 8px;
  margin-bottom: 1.5rem;
  font-weight: 500;
}
.dry-run-toggle {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  background: #f9f9f9;
  border-radius: 8px;
}
.toggle-info {
  flex: 1;
}
.toggle-info strong {
  display: block;
  margin-bottom: 0.25rem;
}
.toggle-info p {
  margin: 0;
  font-size: 0.8125rem;
  color: #666;
}
.toggle-switch {
  position: relative;
  display: inline-block;
  width: 50px;
  height: 24px;
  margin-left: 1rem;
}
.toggle-switch input {
  opacity: 0;
  width: 0;
  height: 0;
}
.toggle-slider {
  position: absolute;
  cursor: pointer;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: #ccc;
  transition: 0.3s;
  border-radius: 24px;
}
.toggle-slider:before {
  position: absolute;
  content: "";
  height: 18px;
  width: 18px;
  left: 3px;
  bottom: 3px;
  background-color: white;
  transition: 0.3s;
  border-radius: 50%;
}
input:checked + .toggle-slider {
  background-color: #ff9800;
}
input:checked + .toggle-slider:before {
  transform: translateX(26px);
}
.loading-text {
  margin-top: 0.5rem;
  font-size: 0.8125rem;
  color: #888;
}
</style>
