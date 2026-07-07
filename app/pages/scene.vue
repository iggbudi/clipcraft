<template>
  <div class="scene-page">
    <h1>🎬 Scene Studio</h1>
    <p class="subtitle">Brainstorm dan pilih konsep scene untuk video iklan.</p>

    <!-- Scene Generation Form -->
    <section class="section">
      <h2>Generate New Scene</h2>
      <div class="form-grid">
        <div class="form-group">
          <label>Brief</label>
          <textarea v-model="form.brief" placeholder="Describe the ad concept..." rows="3"></textarea>
        </div>
        <div class="form-group">
          <label>Target Audience</label>
          <input v-model="form.targetAudience" placeholder="e.g., Young adults 18-25" />
        </div>
        <div class="form-group">
          <label>Offer / CTA</label>
          <input v-model="form.offer" placeholder="e.g., 50% off first order" />
        </div>
        <div class="form-group">
          <label>Duration (seconds)</label>
          <input v-model.number="form.duration" type="number" min="5" max="60" />
        </div>
      </div>
      <button
        class="btn-primary"
        :disabled="generating"
        @click="generateScene"
      >
        {{ generating ? 'Generating...' : 'Generate Scene' }}
      </button>
    </section>

    <!-- Scenes List -->
    <section class="section">
      <h2>Generated Scenes ({{ scenes.length }})</h2>

      <div v-if="loading" class="loading">Loading scenes...</div>

      <div v-else-if="scenes.length === 0" class="empty-state">
        <p>No scenes generated yet</p>
      </div>

      <div v-else class="scenes-list">
        <div
          v-for="scene in scenes"
          :key="scene.id"
          class="scene-card"
          :class="{ selected: scene.selected }"
        >
          <div class="scene-header">
            <div class="scene-select">
              <input
                type="radio"
                :name="'scene-' + scene.project_id"
                :checked="scene.selected"
                @change="selectScene(scene.id)"
              />
              <span class="selected-badge" v-if="scene.selected">SELECTED</span>
            </div>
            <div class="scene-actions">
              <button class="btn-small" @click="editScene(scene)">Edit</button>
            </div>
          </div>

          <div class="scene-content">
            <h3>{{ scene.concept || 'Untitled Scene' }}</h3>

            <div v-if="scene.hooks && scene.hooks.length > 0" class="scene-hooks">
              <h4>Hook Options:</h4>
              <ul>
                <li v-for="(hook, i) in scene.hooks" :key="i">{{ hook }}</li>
              </ul>
            </div>

            <div v-if="scene.timeline && scene.timeline.length > 0" class="scene-timeline">
              <h4>Timeline:</h4>
              <div v-for="(beat, i) in scene.timeline" :key="i" class="beat">
                <span class="beat-time">{{ beat.time || `Beat ${i + 1}` }}</span>
                <span class="beat-action">{{ beat.action }}</span>
              </div>
            </div>

            <div v-if="scene.dialogue" class="scene-dialogue">
              <h4>Dialogue:</h4>
              <p>{{ scene.dialogue }}</p>
            </div>

            <div v-if="scene.ending" class="scene-ending">
              <h4>Ending:</h4>
              <p>{{ scene.ending }}</p>
            </div>

            <div v-if="scene.production_notes" class="scene-notes">
              <h4>Production Notes:</h4>
              <p>{{ scene.production_notes }}</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Tutorial Section -->
    <section class="section tutorial-section">
      <div class="tutorial-header">
        <h2>📖 Tutorial — Contoh: Scene Iklan Serum Vitamin C GlowUp</h2>
        <button class="toggle-btn" @click="showTutorial = !showTutorial">
          {{ showTutorial ? 'Tutup' : 'Buka Tutorial' }}
        </button>
      </div>

      <div v-if="showTutorial" class="tutorial-content">
        <!-- Step 1: Isi Form -->
        <div class="tutorial-step">
          <div class="step-header">
            <span class="step-num">1</span>
            <h3>Isi Form Generate Scene</h3>
          </div>
          <div class="step-body">
            <p>Form di atas digunakan untuk memberikan konteks kepada AI tentang iklan yang ingin dibuat. Isi dengan detail yang jelas:</p>
            
            <div class="example-grid">
              <div class="example-item">
                <div class="example-label">Brief</div>
                <div class="example-value">
                  "Serum Vitamin C 15% untuk mencerahkan kulit kusam. Target wanita Indonesia usia 25-35 tahun. Video harus menunjukkan transformasi before-after penggunaan 7 hari."
                </div>
              </div>

              <div class="example-item">
                <div class="example-label">Target Audience</div>
                <div class="example-value">
                  "Wanita 25-35 tahun, urban, peduli skincare, suka belanja online di Shopee/Tokopedia"
                </div>
              </div>

              <div class="example-item">
                <div class="example-label">Offer / CTA</div>
                <div class="example-value">
                  "Beli 1 Gratis 1, hanya minggu ini! Klik link di bio."
                </div>
              </div>

              <div class="example-item">
                <div class="example-label">Durasi</div>
                <div class="example-value">
                  15 detik (ideal untuk Reels/TikTok)
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Step 2: Hasil Generate -->
        <div class="tutorial-step">
          <div class="step-header">
            <span class="step-num">2</span>
            <h3>Hasil Generate Scene</h3>
          </div>
          <div class="step-body">
            <p>Setelah klik "Generate Scene", AI akan membuat beberapa komponen scene:</p>

            <div class="example-output">
              <div class="output-item">
                <h4>🎯 Concept</h4>
                <p>Konsep utama iklan. Contoh:</p>
                <div class="code-block">
                  "UGC-style video seorang wanita sedang melakukan skincare routine di meja rias, menunjukkan perubahan kulit selama 7 hari menggunakan GlowUp Vitamin C Serum."
                </div>
              </div>

              <div class="output-item">
                <h4>🎣 Hook Options</h4>
                <p>Pembuka video yang menarik perhatian (1-3 detik pertama). Contoh:</p>
                <ul>
                  <li>"Kulit kusam bikin nggak PD? Aku punya solusinya!"</li>
                  <li>"7 hari pakai ini, teman-teman pada tanya skincare apa"</li>
                  <li>"Before-after yang bikin shock!"</li>
                </ul>
              </div>

              <div class="output-item">
                <h4>⏱️ Timeline</h4>
                <p>Pembagian waktu dalam video. Contoh untuk 15 detik:</p>
                <div class="timeline-example">
                  <div class="timeline-beat">
                    <span class="beat-time">0-3s</span>
                    <span class="beat-desc">Hook — close-up wajah dengan ekspresi kusam/lelah</span>
                  </div>
                  <div class="timeline-beat">
                    <span class="beat-time">3-7s</span>
                    <span class="beat-desc">Aplikasi serum — teteskan ke tangan, aplikasi ke wajah</span>
                  </div>
                  <div class="timeline-beat">
                    <span class="beat-time">7-12s</span>
                    <span class="beat-desc">Hasil — wajah glowing, senyum percaya diri</span>
                  </div>
                  <div class="timeline-beat">
                    <span class="beat-time">12-15s</span>
                    <span class="beat-desc">CTA — tampilkan produk + promo "Beli 1 Gratis 1"</span>
                  </div>
                </div>
              </div>

              <div class="output-item">
                <h4>💬 Dialogue</h4>
                <p>Narasi yang akan diucapkan. Contoh:</p>
                <div class="code-block">
                  "Aku dulu punya masalah kulit kusam yang bikin nggak PD. Tapi setelah pakai GlowUp Vitamin C Serum selama 7 hari, kulitku berubah banget! Sekarang glowing dan sehat. Mau coba?"
                </div>
              </div>

              <div class="output-item">
                <h4>🎬 Ending</h4>
                <p>Penutup video dengan CTA. Contoh:</p>
                <div class="code-block">
                  "GlowUp Vitamin C Serum — Beli 1 Gratis 1, hanya minggu ini! Klik link di bio sekarang!"
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Step 3: Pilih Scene -->
        <div class="tutorial-step">
          <div class="step-header">
            <span class="step-num">3</span>
            <h3>Pilih Scene Terbaik</h3>
          </div>
          <div class="step-body">
            <p>Setelah generate, Anda bisa:</p>
            <ul>
              <li><strong>Pilih scene</strong> — klik radio button untuk memilih scene yang paling cocok</li>
              <li><strong>Edit scene</strong> — klik tombol "Edit" untuk mengubah konsep, dialog, atau ending</li>
              <li><strong>Generate ulang</strong> — generate lagi dengan brief yang berbeda jika hasil belum cocok</li>
            </ul>
            <div class="tip-box">
              <strong>💡 Tips:</strong> Pilih hook yang paling "relate" dengan target audience. Untuk skincare, gunakan hook yang menyentuh masalah (kulit kusam, nggak PD) lalu tawarkan solusi.
            </div>
          </div>
        </div>

        <!-- Step 4: Next Step -->
        <div class="tutorial-step">
          <div class="step-header">
            <span class="step-num">4</span>
            <h3>Lanjut ke Storyboard</h3>
          </div>
          <div class="step-body">
            <p>Setelah scene dipilih dan di-approve, langkah selanjutnya:</p>
            <div class="next-step-link">
              <NuxtLink to="/storyboard" class="workflow-link">
                <span class="wf-icon">🖼️</span>
                <div>
                  <strong>Storyboard Studio</strong>
                  <span class="wf-desc">Generate prompt storyboard dari scene → Generate gambar storyboard</span>
                </div>
              </NuxtLink>
            </div>
            <div class="tip-box">
              <strong>💡 Ingat:</strong> Scene harus dipilih (SELECTED) dulu sebelum bisa digenerate di Storyboard Studio.
            </div>
          </div>
        </div>

        <!-- Summary -->
        <div class="tutorial-summary">
          <h4>📋 Ringkasan</h4>
          <div class="summary-items">
            <div class="summary-item">
              <span class="summary-icon">1️⃣</span>
              <span>Isi form dengan brief, audience, offer, durasi</span>
            </div>
            <div class="summary-item">
              <span class="summary-icon">2️⃣</span>
              <span>Klik "Generate Scene" dan tunggu hasilnya</span>
            </div>
            <div class="summary-item">
              <span class="summary-icon">3️⃣</span>
              <span>Pilih scene terbaik atau edit sesuai keinginan</span>
            </div>
            <div class="summary-item">
              <span class="summary-icon">4️⃣</span>
              <span>Lanjut ke Storyboard Studio untuk generate gambar</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Edit Modal -->
    <div v-if="editingScene" class="modal-overlay" @click.self="editingScene = null">
      <div class="modal">
        <h2>Edit Scene</h2>
        <div class="form-group">
          <label>Concept</label>
          <textarea v-model="editForm.concept" rows="2"></textarea>
        </div>
        <div class="form-group">
          <label>Dialogue</label>
          <textarea v-model="editForm.dialogue" rows="4"></textarea>
        </div>
        <div class="form-group">
          <label>Ending</label>
          <textarea v-model="editForm.ending" rows="2"></textarea>
        </div>
        <div class="form-group">
          <label>Production Notes</label>
          <textarea v-model="editForm.production_notes" rows="3"></textarea>
        </div>
        <div class="modal-actions">
          <button class="btn-secondary" @click="editingScene = null">Cancel</button>
          <button class="btn-primary" @click="saveScene">Save</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'

const projectId = ref('')

onMounted(() => {
  projectId.value = localStorage.getItem('clipcraft_selected_project') || ''
  fetchScenes()
})

const scenes = ref<any[]>([])
const loading = ref(true)
const generating = ref(false)
const editingScene = ref<any>(null)
const showTutorial = ref(false)

const form = ref({
  brief: '',
  targetAudience: '',
  offer: '',
  duration: 20,
})

const editForm = ref({
  concept: '',
  dialogue: '',
  ending: '',
  production_notes: '',
})

async function fetchScenes() {
  if (!projectId.value) return
  loading.value = true
  try {
    const data = await $fetch<any[]>(`/api/scenes?projectId=${projectId.value}`)
    scenes.value = data
  } catch (e) {
    console.error('Failed to fetch scenes:', e)
  } finally {
    loading.value = false
  }
}

async function generateScene() {
  if (!projectId.value) {
    alert('Select a project first')
    return
  }

  generating.value = true
  try {
    const result = await $fetch<any>('/api/scenes/generate', {
      method: 'POST',
      body: {
        projectId: projectId.value,
        ...form.value,
      },
    })

    if (!result?.jobId) {
      throw new Error('Scene generate endpoint did not return a jobId')
    }

    // Poll for completion
    await pollJob(result.jobId)
    await fetchScenes()
  } catch (e: any) {
    alert('Failed to generate scene: ' + e.message)
  } finally {
    generating.value = false
  }
}

async function pollJob(jobId: string) {
  const maxAttempts = 60
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise(resolve => setTimeout(resolve, 2000))

    const job = await $fetch<any>(`/api/jobs/${jobId}`)

    if (job.status === 'completed') {
      return
    }

    if (job.status === 'failed') {
      throw new Error(job.last_error || 'Job failed')
    }
  }
  throw new Error('Job timeout')
}

async function selectScene(sceneId: string) {
  try {
    await $fetch(`/api/scenes/${sceneId}/select`, { method: 'POST' })
    await fetchScenes()
  } catch (e: any) {
    alert('Failed to select scene: ' + e.message)
  }
}

function editScene(scene: any) {
  editingScene.value = scene
  editForm.value = {
    concept: scene.concept || '',
    dialogue: scene.dialogue || '',
    ending: scene.ending || '',
    production_notes: scene.production_notes || '',
  }
}

async function saveScene() {
  if (!editingScene.value) return

  try {
    await $fetch(`/api/scenes/${editingScene.value.id}`, {
      method: 'PATCH',
      body: editForm.value,
    })
    editingScene.value = null
    await fetchScenes()
  } catch (e: any) {
    alert('Failed to save scene: ' + e.message)
  }
}

</script>

<style scoped>
.scene-page {
  max-width: 1200px;
}

.section {
  margin-bottom: 2rem;
}

.section h2 {
  font-size: 1.125rem;
  margin-bottom: 1rem;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 1rem;
  margin-bottom: 1rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.form-group label {
  font-size: 0.875rem;
  font-weight: 500;
}

.form-group input,
.form-group textarea {
  padding: 0.5rem;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 0.875rem;
}

.scenes-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.scene-card {
  background: #fff;
  border: 2px solid #e0e0e0;
  border-radius: 8px;
  padding: 1rem;
}

.scene-card.selected {
  border-color: #1976d2;
  background: #f8f9ff;
}

.scene-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.scene-select {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.selected-badge {
  font-size: 0.6875rem;
  background: #1976d2;
  color: #fff;
  padding: 0.125rem 0.5rem;
  border-radius: 4px;
  font-weight: 600;
}

.scene-content h3 {
  margin: 0 0 1rem;
  font-size: 1rem;
}

.scene-content h4 {
  margin: 1rem 0 0.5rem;
  font-size: 0.875rem;
  color: #666;
}

.scene-hooks ul {
  margin: 0;
  padding-left: 1.5rem;
}

.scene-hooks li {
  margin-bottom: 0.25rem;
  font-size: 0.875rem;
}

.beat {
  display: flex;
  gap: 0.75rem;
  margin-bottom: 0.5rem;
  font-size: 0.875rem;
}

.beat-time {
  font-weight: 500;
  min-width: 60px;
}

.scene-dialogue p,
.scene-ending p,
.scene-notes p {
  margin: 0;
  font-size: 0.875rem;
  white-space: pre-wrap;
}

.btn-primary {
  background: #1976d2;
  color: #fff;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.875rem;
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-secondary {
  background: #f5f5f5;
  color: #333;
  border: 1px solid #ddd;
  padding: 0.5rem 1rem;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.875rem;
}

.btn-small {
  background: #f5f5f5;
  color: #333;
  border: 1px solid #ddd;
  padding: 0.25rem 0.75rem;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.75rem;
}

.loading,
.empty-state {
  text-align: center;
  padding: 2rem;
  color: #888;
}

.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0,0,0,0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal {
  background: #fff;
  border-radius: 8px;
  padding: 1.5rem;
  max-width: 600px;
  width: 90%;
  max-height: 80vh;
  overflow-y: auto;
}

.modal h2 {
  margin: 0 0 1rem;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 1.5rem;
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

.step-body ul {
  margin: 0 0 1rem;
  padding-left: 1.25rem;
  font-size: 0.875rem;
  color: #555;
  line-height: 1.7;
}

/* Example Grid */
.example-grid {
  display: grid;
  gap: 0.75rem;
}

.example-item {
  padding: 0.75rem 1rem;
  background: #f9f9f9;
  border-radius: 6px;
  border: 1px solid #eee;
}

.example-label {
  font-size: 0.75rem;
  text-transform: uppercase;
  color: #888;
  font-weight: 500;
  margin-bottom: 0.25rem;
}

.example-value {
  font-size: 0.875rem;
  color: #333;
  line-height: 1.5;
  font-style: italic;
}

/* Example Output */
.example-output {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.output-item {
  padding: 1rem;
  background: #f9f9f9;
  border-radius: 6px;
  border: 1px solid #eee;
}

.output-item h4 {
  margin: 0 0 0.5rem;
  font-size: 0.9375rem;
  color: #333;
}

.output-item > p {
  margin: 0 0 0.5rem;
  font-size: 0.8125rem;
  color: #666;
}

.output-item ul {
  margin: 0;
  padding-left: 1.25rem;
  font-size: 0.875rem;
  color: #333;
}

.output-item li {
  margin-bottom: 0.375rem;
}

.code-block {
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  padding: 0.75rem 1rem;
  font-size: 0.875rem;
  color: #333;
  line-height: 1.6;
  font-style: italic;
}

/* Timeline Example */
.timeline-example {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-top: 0.5rem;
}

.timeline-beat {
  display: flex;
  gap: 0.75rem;
  padding: 0.5rem 0.75rem;
  background: #fff;
  border-radius: 4px;
  border: 1px solid #e0e0e0;
}

.timeline-beat .beat-time {
  font-weight: 600;
  font-size: 0.8125rem;
  color: #1976d2;
  min-width: 40px;
}

.timeline-beat .beat-desc {
  font-size: 0.8125rem;
  color: #555;
}

.tip-box {
  background: #e3f2fd;
  border-left: 3px solid #1976d2;
  padding: 0.75rem 1rem;
  border-radius: 0 6px 6px 0;
  font-size: 0.8125rem;
  color: #333;
}

.tip-box strong {
  color: #1565c0;
}

/* Next Step Link */
.next-step-link {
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

.summary-items {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.summary-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-size: 0.875rem;
  color: #333;
}

.summary-icon {
  font-size: 1rem;
}
</style>
