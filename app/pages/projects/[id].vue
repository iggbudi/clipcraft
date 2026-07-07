<template>
  <div class="project-workspace">
    <h1>Project Workspace</h1>
    <p class="project-id">ID: {{ projectId }}</p>

    <!-- References Section -->
    <section class="section">
      <h2>References</h2>

      <div class="ref-groups">
        <!-- Actor References -->
        <div class="ref-group">
          <h3>🎭 Actor References</h3>
          <p class="ref-desc">Foto model/orang yang akan menjadi karakter di video</p>
          <div class="ref-assets">
            <MediaCard
              v-for="asset in actorAssets"
              :key="asset.id"
              :asset="asset"
              :show-actions="true"
              @delete="handleDelete(asset.id)"
            />
          </div>
          <UploadPicker
            :project-id="projectId"
            type="actor"
            accept="image/*"
            label="Upload actor image"
            @uploaded="handleUploaded"
          />
        </div>

        <!-- Product References -->
        <div class="ref-group">
          <h3>📦 Product References</h3>
          <p class="ref-desc">Foto produk yang akan diiklankan</p>
          <div class="ref-assets">
            <MediaCard
              v-for="asset in productAssets"
              :key="asset.id"
              :asset="asset"
              :show-actions="true"
              @delete="handleDelete(asset.id)"
            />
          </div>
          <UploadPicker
            :project-id="projectId"
            type="product"
            accept="image/*"
            label="Upload product image"
            @uploaded="handleUploaded"
          />
        </div>

        <!-- Place References -->
        <div class="ref-group">
          <h3>🏠 Place References</h3>
          <p class="ref-desc">Foto lokasi/background untuk scene video</p>
          <div class="ref-assets">
            <MediaCard
              v-for="asset in placeAssets"
              :key="asset.id"
              :asset="asset"
              :show-actions="true"
              @delete="handleDelete(asset.id)"
            />
          </div>
          <UploadPicker
            :project-id="projectId"
            type="place"
            accept="image/*"
            label="Upload place image"
            @uploaded="handleUploaded"
          />
        </div>

        <!-- Extra References -->
        <div class="ref-group">
          <h3>📎 Extra References</h3>
          <p class="ref-desc">Referensi tambahan (opsional)</p>
          <div class="ref-assets">
            <MediaCard
              v-for="asset in extraAssets"
              :key="asset.id"
              :asset="asset"
              :show-actions="true"
              @delete="handleDelete(asset.id)"
            />
          </div>
          <UploadPicker
            :project-id="projectId"
            type="extra"
            label="Upload additional reference"
            @uploaded="handleUploaded"
          />
        </div>
      </div>
    </section>

    <!-- Tutorial Section -->
    <section class="section tutorial-section">
      <div class="tutorial-header">
        <h2>📖 Tutorial — Contoh: Iklan Serum Vitamin C GlowUp</h2>
        <button class="toggle-btn" @click="showTutorial = !showTutorial">
          {{ showTutorial ? 'Tutup' : 'Buka Tutorial' }}
        </button>
      </div>

      <div v-if="showTutorial" class="tutorial-content">
        <!-- Step 1: Upload -->
        <div class="tutorial-step">
          <div class="step-header">
            <span class="step-num">1</span>
            <h3>Upload Referensi Foto</h3>
          </div>
          <div class="step-body">
            <p>Untuk project <strong>"Iklan Serum Vitamin C GlowUp"</strong>, upload 3 foto referensi utama:</p>
            
            <div class="example-grid">
              <div class="example-item">
                <div class="example-icon">🎭</div>
                <div class="example-info">
                  <strong>Actor</strong>
                  <p>Foto model wanita yang akan menjadi karakter di iklan. Pilih foto dengan pencahayaan bagus, wajah jelas, dan ekspresi yang sesuai dengan tone "elegant".</p>
                  <span class="example-tip">💡 Contoh: Foto selfie model, foto portrait, atau foto dari photoshoot</span>
                </div>
              </div>

              <div class="example-item">
                <div class="example-icon">📦</div>
                <div class="example-info">
                  <strong>Product</strong>
                  <p>Foto serum Vitamin C GlowUp. Pastikan foto menunjukkan kemasan produk dengan jelas, termasuk label dan warna produk.</p>
                  <span class="example-tip">💡 Contoh: Foto produk di atas meja, foto close-up kemasan, atau foto flat lay</span>
                </div>
              </div>

              <div class="example-item">
                <div class="example-icon">🏠</div>
                <div class="example-info">
                  <strong>Place</strong>
                  <p>Foto tempat yang akan menjadi background video. Untuk skincare, biasanya menggunakan foto kamar tidur, meja rias, atau kamar mandi yang aesthetic.</p>
                  <span class="example-tip">💡 Contoh: Foto meja rias dengan cermin, kamar tidur minimalis, atau bathroom aesthetic</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Step 2: Generate Sheets -->
        <div class="tutorial-step">
          <div class="step-header">
            <span class="step-num">2</span>
            <h3>Generate Karakter, Produk & Lingkungan</h3>
          </div>
          <div class="step-body">
            <p>Setelah upload referensi, buka menu di sidebar untuk generate sheet:</p>
            
            <div class="workflow-links">
              <NuxtLink to="/character" class="workflow-link">
                <span class="wf-icon">🎭</span>
                <div>
                  <strong>Character Studio</strong>
                  <span class="wf-desc">Upload foto actor → Generate prompt → Generate karakter sheet</span>
                </div>
              </NuxtLink>
              <NuxtLink to="/product" class="workflow-link">
                <span class="wf-icon">📦</span>
                <div>
                  <strong>Product Studio</strong>
                  <span class="wf-desc">Upload foto produk → Generate prompt → Generate produk sheet</span>
                </div>
              </NuxtLink>
              <NuxtLink to="/environment" class="workflow-link">
                <span class="wf-icon">🏠</span>
                <div>
                  <strong>Environment Studio</strong>
                  <span class="wf-desc">Upload foto tempat → Generate prompt → Generate lingkungan sheet</span>
                </div>
              </NuxtLink>
            </div>

            <div class="example-note">
              <strong>Contoh untuk project skincare:</strong>
              <ul>
                <li><strong>Character Sheet</strong> → AI membuat deskripsi karakter dari foto model (warna kulit, rambut, ekspresi)</li>
                <li><strong>Product Sheet</strong> → AI membuat deskripsi produk dari foto serum (bentuk botol, warna, label)</li>
                <li><strong>Environment Sheet</strong> → AI membuat deskripsi tempat dari foto meja rias (pencahayaan, dekorasi, suasana)</li>
              </ul>
            </div>
          </div>
        </div>

        <!-- Step 3: Scene -->
        <div class="tutorial-step">
          <div class="step-header">
            <span class="step-num">3</span>
            <h3>Buat Scene & Storyboard</h3>
          </div>
          <div class="step-body">
            <div class="workflow-links">
              <NuxtLink to="/scene" class="workflow-link">
                <span class="wf-icon">🎬</span>
                <div>
                  <strong>Scene Studio</strong>
                  <span class="wf-desc">Generate konsep scene → Pilih hook, dialog, timeline</span>
                </div>
              </NuxtLink>
              <NuxtLink to="/storyboard" class="workflow-link">
                <span class="wf-icon">🖼️</span>
                <div>
                  <strong>Storyboard Studio</strong>
                  <span class="wf-desc">Generate prompt storyboard → Generate gambar storyboard</span>
                </div>
              </NuxtLink>
            </div>

            <div class="example-note">
              <strong>Contoh scene skincare:</strong>
              <ul>
                <li><strong>Hook</strong>: "Kulit kusam bikin nggak PD?" (pertanyaan yang relate)</li>
                <li><strong>Timeline</strong>: Close-up wajah → Aplikasi serum → Before-after → CTA</li>
                <li><strong>Dialog</strong>: "Aku pakai GlowUp selama 7 hari, hasilnya bikin shock!"</li>
                <li><strong>Ending</strong>: Tampilkan produk + promo "Beli 1 Gratis 1"</li>
              </ul>
            </div>
          </div>
        </div>

        <!-- Step 4: Audio -->
        <div class="tutorial-step">
          <div class="step-header">
            <span class="step-num">4</span>
            <h3>Generate Audio</h3>
          </div>
          <div class="step-body">
            <NuxtLink to="/audio" class="workflow-link">
              <span class="wf-icon">🎵</span>
              <div>
                <strong>Audio Studio</strong>
                <span class="wf-desc">Generate script audio → Generate raw audio → Fit durasi</span>
              </div>
            </NuxtLink>

            <div class="example-note">
              <strong>Contoh audio skincare:</strong>
              <ul>
                <li>AI akan membuat script dengan tag performa: <code>[excited] "Kulit kusam bikin nggak PD?"</code></li>
                <li>Generate audio dari script → dapat file MP3</li>
                <li>Fit durasi audio agar pas dengan video (misal 15 detik)</li>
              </ul>
            </div>
          </div>
        </div>

        <!-- Step 5: Video -->
        <div class="tutorial-step">
          <div class="step-header">
            <span class="step-num">5</span>
            <h3>Generate Video Final</h3>
          </div>
          <div class="step-body">
            <NuxtLink to="/video" class="workflow-link">
              <span class="wf-icon">🎥</span>
              <div>
                <strong>Video Studio</strong>
                <span class="wf-desc">Generate video prompt → Submit Seedance 2 → Tunggu video jadi</span>
              </div>
            </NuxtLink>

            <div class="example-note">
              <strong>Hasil akhir:</strong>
              <ul>
                <li>Video 15 detik dengan model yang mirip foto actor</li>
                <li>Produk serum terlihat jelas di video</li>
                <li>Background sesuai foto tempat yang diupload</li>
                <li>Audio narasi sudah ter-sync dengan video</li>
              </ul>
            </div>
          </div>
        </div>

        <!-- Summary -->
        <div class="tutorial-summary">
          <h4>📋 Ringkasan Alur</h4>
          <div class="summary-flow">
            <span class="flow-step">Upload Foto</span>
            <span class="flow-arrow">→</span>
            <span class="flow-step">Generate Sheet</span>
            <span class="flow-arrow">→</span>
            <span class="flow-step">Buat Scene</span>
            <span class="flow-arrow">→</span>
            <span class="flow-step">Storyboard</span>
            <span class="flow-arrow">→</span>
            <span class="flow-step">Audio</span>
            <span class="flow-arrow">→</span>
            <span class="flow-step active">Video</span>
          </div>
          <p class="summary-note">Setiap step harus di-<strong>approve</strong> sebelum lanjut ke step berikutnya.</p>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'

const route = useRoute()
const projectId = computed(() => route.params.id as string)

const assets = ref<any[]>([])
const loading = ref(true)
const showTutorial = ref(false)

const actorAssets = computed(() => assets.value.filter(a => a.type === 'actor'))
const productAssets = computed(() => assets.value.filter(a => a.type === 'product'))
const placeAssets = computed(() => assets.value.filter(a => a.type === 'place'))
const extraAssets = computed(() => assets.value.filter(a => a.type === 'extra'))

async function fetchAssets() {
  loading.value = true
  try {
    const data = await $fetch<any[]>(`/api/assets?projectId=${projectId.value}`)
    assets.value = data
  } catch (e: any) {
    console.error('Failed to fetch assets:', e)
  } finally {
    loading.value = false
  }
}

function handleUploaded(asset: any) {
  assets.value.unshift(asset)
}

async function handleDelete(assetId: string) {
  try {
    await $fetch(`/api/assets/${assetId}`, { method: 'DELETE' })
    assets.value = assets.value.filter(a => a.id !== assetId)
  } catch (e: any) {
    alert('Failed to delete asset: ' + e.message)
  }
}

onMounted(fetchAssets)
</script>

<style scoped>
.project-workspace {
  max-width: 1200px;
}

.project-id {
  color: #888;
  font-size: 0.875rem;
  margin-bottom: 1.5rem;
}

.section {
  margin-bottom: 2rem;
}

.section h2 {
  font-size: 1.25rem;
  margin-bottom: 1rem;
}

/* References */
.ref-groups {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1.5rem;
}

.ref-group {
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 1rem;
}

.ref-group h3 {
  font-size: 1rem;
  margin: 0 0 0.25rem;
}

.ref-desc {
  font-size: 0.8125rem;
  color: #666;
  margin: 0 0 1rem;
}

.ref-assets {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 0.75rem;
  margin-bottom: 1rem;
}

/* Tutorial */
.tutorial-section {
  background: #fafafa;
  border: 1px solid #e0e0e0;
}

.tutorial-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.tutorial-header h2 {
  margin: 0;
  font-size: 1.125rem;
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
  margin-top: 1.5rem;
}

.tutorial-step {
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  margin-bottom: 1.25rem;
  overflow: hidden;
}

.step-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 1rem 1.25rem;
  background: #f5f5f5;
  border-bottom: 1px solid #e0e0e0;
}

.step-num {
  width: 32px;
  height: 32px;
  background: #1976d2;
  color: #fff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 0.875rem;
  flex-shrink: 0;
}

.step-header h3 {
  margin: 0;
  font-size: 1rem;
  color: #333;
}

.step-body {
  padding: 1.25rem;
}

.step-body > p {
  margin: 0 0 1rem;
  color: #555;
  font-size: 0.9375rem;
  line-height: 1.6;
}

/* Example Grid */
.example-grid {
  display: grid;
  gap: 1rem;
  margin-bottom: 1rem;
}

.example-item {
  display: flex;
  gap: 1rem;
  padding: 1rem;
  background: #f9f9f9;
  border-radius: 6px;
  border: 1px solid #eee;
}

.example-icon {
  font-size: 1.5rem;
  flex-shrink: 0;
}

.example-info strong {
  display: block;
  font-size: 0.9375rem;
  color: #333;
  margin-bottom: 0.25rem;
}

.example-info p {
  margin: 0 0 0.5rem;
  font-size: 0.8125rem;
  color: #555;
  line-height: 1.5;
}

.example-tip {
  display: block;
  font-size: 0.75rem;
  color: #1976d2;
  background: #e3f2fd;
  padding: 0.375rem 0.625rem;
  border-radius: 4px;
}

/* Workflow Links */
.workflow-links {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.workflow-link {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  text-decoration: none;
  color: inherit;
  transition: all 0.2s;
}

.workflow-link:hover {
  background: #e3f2fd;
  border-color: #90caf9;
}

.wf-icon {
  font-size: 1.25rem;
  flex-shrink: 0;
}

.workflow-link strong {
  display: block;
  font-size: 0.875rem;
  color: #333;
}

.wf-desc {
  display: block;
  font-size: 0.75rem;
  color: #666;
  margin-top: 0.125rem;
}

/* Example Note */
.example-note {
  background: #fff8e1;
  border-left: 3px solid #ffc107;
  padding: 0.75rem 1rem;
  border-radius: 0 6px 6px 0;
}

.example-note strong {
  display: block;
  font-size: 0.875rem;
  color: #f57f17;
  margin-bottom: 0.5rem;
}

.example-note ul {
  margin: 0;
  padding-left: 1.25rem;
  font-size: 0.8125rem;
  color: #555;
  line-height: 1.7;
}

.example-note li {
  margin-bottom: 0.25rem;
}

.example-note code {
  background: #f5f5f5;
  padding: 0.125rem 0.375rem;
  border-radius: 3px;
  font-size: 0.75rem;
}

/* Summary */
.tutorial-summary {
  background: #e8f5e9;
  border: 1px solid #81c784;
  border-radius: 8px;
  padding: 1.25rem;
  margin-top: 1.5rem;
}

.tutorial-summary h4 {
  margin: 0 0 1rem;
  font-size: 1rem;
  color: #2e7d32;
}

.summary-flow {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;
}

.flow-step {
  background: #fff;
  padding: 0.375rem 0.75rem;
  border-radius: 4px;
  font-size: 0.8125rem;
  font-weight: 500;
  color: #333;
  border: 1px solid #c8e6c9;
}

.flow-step.active {
  background: #4caf50;
  color: #fff;
  border-color: #4caf50;
}

.flow-arrow {
  color: #66bb6a;
  font-weight: 700;
}

.summary-note {
  margin: 0;
  font-size: 0.875rem;
  color: #2e7d32;
}
</style>
