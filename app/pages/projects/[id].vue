<template>
  <div class="project-workspace">
    <h1>Ruang Kerja Proyek</h1>
    <p class="project-id">ID: {{ projectId }}</p>

    <section v-if="pipeline" class="section campaign-overview">
      <div class="overview-head"><div><span class="eyebrow">TINDAKAN BERIKUTNYA</span><h2>{{ pipeline.next.action }}</h2><p v-if="pipeline.next.blocker">{{ pipeline.next.blocker }}</p></div><NuxtLink :to="pipeline.next.href" class="primary-action">Lanjutkan</NuxtLink></div>
      <div class="pipeline-grid">
        <NuxtLink v-for="step in pipeline.steps" :key="step.key" :to="step.href" class="pipeline-card" :class="step.status">
          <span class="pipeline-status">{{ statusLabel(step.status) }}</span><strong>{{ step.label }}</strong><small>{{ step.action }}</small><span v-if="step.blocker" class="blocker">{{ step.blocker }}</span>
        </NuxtLink>
      </div>
    </section>

    <section v-if="briefForm" class="section">
      <div class="section-heading"><div><h2>Ringkasan Kampanye</h2><p>Snapshot ini menjadi sumber untuk adegan dan semua proses pembuatan berikutnya.</p></div><button class="primary-action" :disabled="savingBrief" @click="saveBrief">{{ savingBrief ? 'Menyimpan...' : 'Simpan Ringkasan' }}</button></div>
      <div class="brief-grid">
        <label>Nama<input v-model="briefForm.name" /></label><label>Objective<select v-model="briefForm.campaignObjective"><option value="awareness">Awareness</option><option value="engagement">Engagement</option><option value="conversion">Conversion</option><option value="leads">Leads</option></select></label>
        <label class="wide">Brief<textarea v-model="briefForm.brief" rows="3"></textarea></label><label>Durasi<input v-model.number="briefForm.duration" type="number" min="5" max="60" /></label><label>Audience<input v-model="briefForm.audience" /></label>
        <label>Format<select v-model="briefForm.creativeFormat"><option value="ugc">UGC</option><option value="testimonial">Testimonial</option><option value="demo">Demo</option><option value="problem_solution">Problem–Solution</option><option value="showcase">Showcase</option></select></label><label>Platform<input v-model="platformText" placeholder="tiktok, instagram_reels" /></label>
        <label>USP<textarea v-model="briefForm.usp" rows="2"></textarea></label><label>Pain points<textarea v-model="briefForm.painPoints" rows="2"></textarea></label><label>CTA<input v-model="briefForm.cta" /></label><label>Destination<input v-model="briefForm.destination" /></label>
        <label>Klaim wajib<textarea v-model="briefForm.mandatoryClaims" rows="2"></textarea></label><label>Klaim terlarang<textarea v-model="briefForm.prohibitedClaims" rows="2"></textarea></label><label>Bahasa<input v-model="briefForm.language" /></label><label>Tone<input v-model="briefForm.tone" /></label><label class="wide">Brand guideline<textarea v-model="briefForm.brandGuidelines" rows="2"></textarea></label>
      </div>
      <p v-if="briefMessage" class="save-message">{{ briefMessage }}</p>
    </section>

    <!-- References Section -->
    <section class="section">
      <h2>Referensi</h2>

      <div class="ref-groups">
        <!-- Actor References -->
        <div class="ref-group">
          <h3>🎭 Referensi Karakter</h3>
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
          <h3>📦 Referensi Produk</h3>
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
          <h3>🏠 Referensi Lingkungan</h3>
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
          <h3>📎 Referensi Tambahan</h3>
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
      <HelpDrawer title="Panduan Proyek dan Referensi" trigger-label="Buka panduan proyek">
      <div class="tutorial-content">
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
                  <strong>Karakter</strong>
                  <p>Foto model wanita yang akan menjadi karakter di iklan. Pilih foto dengan pencahayaan bagus, wajah jelas, dan ekspresi yang sesuai dengan tone "elegant".</p>
                  <span class="example-tip">💡 Contoh: Foto selfie model, foto portrait, atau foto dari photoshoot</span>
                </div>
              </div>

              <div class="example-item">
                <div class="example-icon">📦</div>
                <div class="example-info">
                  <strong>Produk</strong>
                  <p>Foto serum Vitamin C GlowUp. Pastikan foto menunjukkan kemasan produk dengan jelas, termasuk label dan warna produk.</p>
                  <span class="example-tip">💡 Contoh: Foto produk di atas meja, foto close-up kemasan, atau foto flat lay</span>
                </div>
              </div>

              <div class="example-item">
                <div class="example-icon">🏠</div>
                <div class="example-info">
                  <strong>Lingkungan</strong>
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
            <h3>Buat Karakter, Produk, dan Lingkungan</h3>
          </div>
          <div class="step-body">
            <p>Setelah upload referensi, buka menu di sidebar untuk generate sheet:</p>
            
            <div class="workflow-links">
              <NuxtLink to="/character" class="workflow-link">
                <span class="wf-icon">🎭</span>
                <div>
                  <strong>Character Studio</strong>
                  <span class="wf-desc">Unggah foto karakter → Buat prompt → Buat lembar karakter</span>
                </div>
              </NuxtLink>
              <NuxtLink to="/product" class="workflow-link">
                <span class="wf-icon">📦</span>
                <div>
                  <strong>Studio Produk</strong>
                  <span class="wf-desc">Unggah foto produk → Buat prompt → Buat lembar produk</span>
                </div>
              </NuxtLink>
              <NuxtLink to="/environment" class="workflow-link">
                <span class="wf-icon">🏠</span>
                <div>
                  <strong>Environment Studio</strong>
                  <span class="wf-desc">Unggah foto tempat → Buat prompt → Buat lembar lingkungan</span>
                </div>
              </NuxtLink>
            </div>

            <div class="example-note">
              <strong>Contoh untuk project skincare:</strong>
              <ul>
                <li><strong>Character Sheet</strong> → AI membuat deskripsi karakter dari foto model (warna kulit, rambut, ekspresi)</li>
                <li><strong>Lembar Produk</strong> → AI membuat deskripsi produk dari foto serum (bentuk botol, warna, label)</li>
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
                  <span class="wf-desc">Buat konsep adegan → Pilih pembuka, dialog, dan linimasa</span>
                </div>
              </NuxtLink>
              <NuxtLink to="/storyboard" class="workflow-link">
                <span class="wf-icon">🖼️</span>
                <div>
                  <strong>Storyboard Studio</strong>
                  <span class="wf-desc">Buat prompt storyboard → Buat gambar storyboard</span>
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
            <h3>Buat Audio</h3>
          </div>
          <div class="step-body">
            <NuxtLink to="/audio" class="workflow-link">
              <span class="wf-icon">🎵</span>
              <div>
                <strong>Audio Studio</strong>
                <span class="wf-desc">Buat naskah audio → Buat audio mentah → Sesuaikan durasi</span>
              </div>
            </NuxtLink>

            <div class="example-note">
              <strong>Contoh audio skincare:</strong>
              <ul>
                <li>AI akan membuat script dengan tag performa: <code>[excited] "Kulit kusam bikin nggak PD?"</code></li>
                <li>Buat audio dari naskah → dapatkan berkas MP3</li>
                <li>Fit durasi audio agar pas dengan video (misal 15 detik)</li>
              </ul>
            </div>
          </div>
        </div>

        <!-- Step 5: Video -->
        <div class="tutorial-step">
          <div class="step-header">
            <span class="step-num">5</span>
            <h3>Buat Video Final</h3>
          </div>
          <div class="step-body">
            <NuxtLink to="/video" class="workflow-link">
              <span class="wf-icon">🎥</span>
              <div>
                <strong>Video Studio</strong>
                <span class="wf-desc">Buat prompt video → Kirim ke Seedance 2 → Tunggu video selesai</span>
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
            <span class="flow-step">Buat Lembar Identitas</span>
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
      </HelpDrawer>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'

const route = useRoute()
const projectId = computed(() => route.params.id as string)

const assets = ref<any[]>([])
const loading = ref(true)
const pipeline = ref<any>(null)
const briefForm = ref<any>(null)
const platformText = ref('')
const savingBrief = ref(false)
const briefMessage = ref('')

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

async function fetchPipeline() {
  pipeline.value = await $fetch(`/api/projects/${projectId.value}/pipeline`)
  const p: any = pipeline.value.project
  briefForm.value = { name: p.name || '', brief: p.brief || '', duration: p.duration || 15, audience: p.audience || '', tone: p.tone || '', offer: p.offer || '', campaignObjective: p.campaign_objective || 'awareness', creativeFormat: p.creative_format || 'ugc', usp: p.usp || '', painPoints: p.pain_points || '', mandatoryClaims: p.mandatory_claims || '', prohibitedClaims: p.prohibited_claims || '', cta: p.cta || '', language: p.language || 'Bahasa Indonesia', destination: p.destination || '', brandGuidelines: p.brand_guidelines || '' }
  try { platformText.value = JSON.parse(p.platforms || '[]').join(', ') } catch { platformText.value = '' }
}

async function saveBrief() {
  savingBrief.value = true; briefMessage.value = ''
  try {
    const allowed = ['tiktok', 'instagram_reels', 'youtube_shorts', 'marketplace', 'other']
    const platforms = platformText.value.split(',').map(value => value.trim()).filter(value => allowed.includes(value))
    if (!platforms.length) throw new Error('Isi minimal satu platform yang valid')
    await $fetch(`/api/projects/${projectId.value}`, { method: 'PUT', body: { ...briefForm.value, platforms } })
    briefMessage.value = 'Brief tersimpan dan siap dipakai sebagai snapshot generation.'; await fetchPipeline()
  } catch (e: any) { briefMessage.value = e.data?.message || e.message }
  finally { savingBrief.value = false }
}

function statusLabel(status: string) { return ({ approved: 'Disetujui', ready: 'Siap', blocked: 'Terkunci', generating: 'Diproses', needs_review: 'Perlu Ditinjau' } as any)[status] || status }

function handleUploaded(asset: any) {
  assets.value.unshift(asset)
}

async function handleDelete(assetId: string) {
  try {
    await $fetch(`/api/assets/${assetId}`, { method: 'DELETE' })
    assets.value = assets.value.filter(a => a.id !== assetId)
  } catch (e: any) {
    alert('Gagal menghapus aset: ' + e.message)
  }
}

onMounted(() => { fetchAssets(); fetchPipeline() })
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
.overview-head,.section-heading { display:flex; justify-content:space-between; align-items:center; gap:1rem; margin-bottom:1rem; }
.overview-head h2,.section-heading h2 { margin:.2rem 0; }.eyebrow { font-size:.7rem; color:var(--color-primary); font-weight:700; }.primary-action { background:var(--color-primary);color:#fff;border:0;border-radius:6px;padding:.65rem 1rem;text-decoration:none;cursor:pointer; }.primary-action:disabled{opacity:.5}.pipeline-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:.65rem}.pipeline-card{display:flex;flex-direction:column;gap:.3rem;padding:.8rem;border:1px solid #ddd;border-radius:7px;color:#222;text-decoration:none;background:#fff}.pipeline-card.approved{border-color:#66bb6a;background:#f1f8f2}.pipeline-card.blocked{opacity:.62}.pipeline-card.needs_review{border-color:var(--color-warning);background:var(--color-warning-bg)}.pipeline-status{font-size:.65rem;text-transform:uppercase;color:#666}.pipeline-card small,.blocker{font-size:.72rem;color:#666}.blocker{color:#b71c1c}.brief-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}.brief-grid label{display:flex;flex-direction:column;gap:.35rem;font-size:.8rem;font-weight:600}.brief-grid input,.brief-grid textarea,.brief-grid select{padding:.55rem;border:1px solid #ddd;border-radius:6px;font:inherit}.brief-grid .wide{grid-column:1/-1}.save-message{padding:.7rem;background:#f5f5f5;border-radius:6px}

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
  background: var(--color-primary);
  color: #fff;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.875rem;
}

.toggle-btn:hover {
  background: var(--color-primary-hover);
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
  background: var(--color-primary);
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
  color: var(--color-primary);
  background: var(--color-primary-light);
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
  background: var(--color-primary-light);
  border-color: var(--color-primary);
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

@media (max-width: 700px) {
  .project-workspace { min-width: 0; }
  .section { padding: 1rem; }
  .overview-head,
  .section-heading { align-items: stretch; flex-direction: column; }
  .overview-head .primary-action,
  .section-heading .primary-action { box-sizing: border-box; text-align: center; width: 100%; }
  .pipeline-grid,
  .brief-grid,
  .ref-groups { grid-template-columns: minmax(0, 1fr); }
  .brief-grid .wide { grid-column: auto; }
  .brief-grid input,
  .brief-grid textarea,
  .brief-grid select { box-sizing: border-box; min-width: 0; width: 100%; }
  .ref-group { min-width: 0; }
  .example-item { align-items: flex-start; }
}
</style>
