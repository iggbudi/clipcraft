<template>
  <div class="new-project">
    <div class="page-header">
      <NuxtLink to="/" class="back-link">← Kembali ke Dashboard</NuxtLink>
      <h1>Buat Proyek Baru</h1>
    </div>

    <div class="two-column">
      <!-- Kolom Kiri: Form -->
      <form class="project-form" @submit.prevent="createProject">
        <h2 class="form-title">📋 Informasi Proyek</h2>

        <!-- Name -->
        <div class="form-group">
          <label for="name">Nama Proyek <span class="required">*</span></label>
          <input
            id="name"
            v-model="form.name"
            type="text"
            placeholder="Contoh: Iklan Produk Skincare"
            required
          />
        </div>

        <!-- Brief -->
        <div class="form-group">
          <label for="brief">Brief</label>
          <textarea
            id="brief"
            v-model="form.brief"
            placeholder="Jelaskan produk dan tujuan iklan secara singkat..."
            rows="4"
          ></textarea>
        </div>

        <!-- Duration -->
        <div class="form-group">
          <label for="duration">Durasi Video (detik)</label>
          <input
            id="duration"
            v-model.number="form.duration"
            type="number"
            placeholder="15"
            min="5"
            max="60"
          />
        </div>

        <!-- Audience -->
        <div class="form-group">
          <label for="audience">Target Audience</label>
          <input
            id="audience"
            v-model="form.audience"
            type="text"
            placeholder="Contoh: Wanita 25-35 tahun"
          />
        </div>

        <!-- Tone -->
        <div class="form-group">
          <label for="tone">Tone / Gaya</label>
          <select id="tone" v-model="form.tone">
            <option value="">Pilih tone...</option>
            <option value="professional">Professional</option>
            <option value="casual">Casual</option>
            <option value="fun">Fun / Lucu</option>
            <option value="elegant">Elegant</option>
            <option value="energetic">Energetic</option>
            <option value="calm">Calm / Relaxed</option>
          </select>
        </div>

        <!-- Offer -->
        <div class="form-group">
          <label for="offer">Offer / Penawaran</label>
          <input
            id="offer"
            v-model="form.offer"
            type="text"
            placeholder="Contoh: Diskon 50% untuk pembelian pertama"
          />
        </div>

        <h2 class="form-title section-title">🎯 Strategi Kampanye</h2>
        <div class="form-group">
          <label>Tujuan Kampanye <span class="required">*</span></label>
          <select v-model="form.campaignObjective" required>
            <option value="">Pilih tujuan...</option><option value="awareness">Awareness</option><option value="engagement">Engagement</option><option value="conversion">Conversion</option><option value="leads">Leads</option>
          </select>
        </div>
        <div class="form-group">
          <label>Platform <span class="required">*</span></label>
          <div class="checkboxes"><label v-for="item in platformOptions" :key="item.value"><input v-model="form.platforms" type="checkbox" :value="item.value" /> {{ item.label }}</label></div>
        </div>
        <div class="form-group"><label>Format Kreatif</label><select v-model="form.creativeFormat"><option value="ugc">Konten Pengguna (UGC)</option><option value="testimonial">Testimoni</option><option value="demo">Demo Produk</option><option value="problem_solution">Masalah–Solusi</option><option value="showcase">Sorotan Produk</option></select></div>
        <div class="form-group"><label>USP / Keunggulan Utama</label><textarea v-model="form.usp" rows="2" placeholder="Alasan utama audiens memilih produk ini"></textarea></div>
        <div class="form-group"><label>Pain Point Audiens</label><textarea v-model="form.painPoints" rows="2" placeholder="Masalah yang ingin diselesaikan"></textarea></div>
        <div class="form-group"><label>CTA</label><input v-model="form.cta" placeholder="Contoh: Beli sekarang di Shopee" /></div>
        <div class="form-group"><label>Tujuan Link / Toko</label><input v-model="form.destination" placeholder="URL atau nama toko" /></div>
        <div class="form-group"><label>Bahasa</label><input v-model="form.language" /></div>
        <div class="form-group"><label>Klaim Wajib</label><textarea v-model="form.mandatoryClaims" rows="2" placeholder="Fakta atau pesan yang wajib disebut"></textarea></div>
        <div class="form-group"><label>Klaim Terlarang</label><textarea v-model="form.prohibitedClaims" rows="2" placeholder="Klaim atau kata yang tidak boleh digunakan"></textarea></div>
        <div class="form-group"><label>Brand Guideline</label><textarea v-model="form.brandGuidelines" rows="3" placeholder="Logo, warna, tone, kata wajib/terlarang"></textarea></div>

        <!-- Error -->
        <div v-if="error" class="error-message">{{ error }}</div>

        <!-- Actions -->
        <div class="form-actions">
          <NuxtLink to="/" class="btn-secondary">Batal</NuxtLink>
          <button type="submit" class="btn-primary" :disabled="loading">
            {{ loading ? 'Membuat...' : 'Buat Proyek' }}
          </button>
        </div>
      </form>

      <!-- Panduan tidak memenuhi workspace utama; dibuka saat dibutuhkan. -->
      <aside class="tutorial-panel">
        <HelpDrawer title="Cara Mengisi Formulir Proyek" trigger-label="Buka panduan pengisian">
        <div class="tutorial-card">
          <h3>💡 Cara Mengisi Form</h3>
          <p class="tutorial-intro">
            Isi form di sebelah kiri dengan detail project iklan Anda.
            Semakin lengkap, semakin baik hasil AI nantinya.
          </p>
        </div>

        <div class="example-card">
          <div class="example-header">
            <span class="example-badge">Contoh</span>
            <h4>Iklan Produk Skincare</h4>
          </div>

          <div class="example-fields">
            <div class="example-field">
              <span class="field-label">Nama Project</span>
              <span class="field-value">Iklan Serum Vitamin C GlowUp</span>
            </div>

            <div class="example-field">
              <span class="field-label">Brief</span>
              <span class="field-value">
                Produk serum wajah dengan kandungan Vitamin C 15% untuk mencerahkan kulit.
                Target pasar wanita Indonesia usia 25-35 tahun yang peduli skincare.
                Iklan harus menunjukkan before-after penggunaan produk selama 7 hari.
              </span>
            </div>

            <div class="example-field">
              <span class="field-label">Durasi</span>
              <span class="field-value">15 detik</span>
            </div>

            <div class="example-field">
              <span class="field-label">Target Audience</span>
              <span class="field-value">Wanita 25-35 tahun, urban, pecinta skincare</span>
            </div>

            <div class="example-field">
              <span class="field-label">Tone</span>
              <span class="field-value">Elegant — kesan mewah dan terpercaya</span>
            </div>

            <div class="example-field">
              <span class="field-label">Offer</span>
              <span class="field-value">Beli 1 Gratis 1, hanya minggu ini!</span>
            </div>
          </div>
        </div>

        <div class="tips-card">
          <h4>📝 Tips Mengisi Setiap Field</h4>

          <div class="tip">
            <strong>Nama Project</strong>
            <p>Buat nama yang singkat dan jelas. Gunakan nama produk + jenis iklan.</p>
            <code>Iklan Serum Vitamin C GlowUp</code>
          </div>

          <div class="tip">
            <strong>Brief</strong>
            <p>Jelaskan: apa produknya, keunggulannya, siapa targetnya, dan apa yang ingin ditampilkan di iklan.</p>
          </div>

          <div class="tip">
            <strong>Durasi</strong>
            <p>15 detik untuk iklan pendek (Reels/TikTok), 30 detik untuk konten lebih detail.</p>
          </div>

          <div class="tip">
            <strong>Target Audience</strong>
            <p>Sebutkan gender, usia, dan karakteristik spesifik. Ini membantu AI menyesuaikan gaya visual.</p>
          </div>

          <div class="tip">
            <strong>Tone</strong>
            <p>Pilih gaya visual yang sesuai dengan brand Anda:</p>
            <ul>
              <li><strong>Elegant</strong> — skincare, parfum, perhiasan</li>
              <li><strong>Casual</strong> — makanan, minuman, fashion harian</li>
              <li><strong>Fun</strong> — mainan, snack, produk anak muda</li>
              <li><strong>Professional</strong> — B2B, asuransi, edukasi</li>
              <li><strong>Energetic</strong> — olahraga, musik, event</li>
              <li><strong>Calm</strong> — wellness, teh, aromaterapi</li>
            </ul>
          </div>

          <div class="tip">
            <strong>Offer</strong>
            <p>Tulis CTA (Call to Action) yang jelas. Apa yang harus dilakukan penonton setelah menonton iklan?</p>
            <code>Beli sekarang di Shopee! / Diskon 50% hari ini!</code>
          </div>
        </div>

        <div class="next-steps-card">
          <h4>🔄 Setelah Membuat Project</h4>
          <ol>
            <li>Upload foto <strong>aktor</strong> (model/orang)</li>
            <li>Upload foto <strong>produk</strong></li>
            <li>Upload foto <strong>tempat</strong> (background/lokasi)</li>
            <li>Buat prompt dan gambar untuk setiap referensi</li>
            <li>Buat scene, storyboard, audio, dan video</li>
          </ol>
        </div>
        </HelpDrawer>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
const router = useRouter()

const loading = ref(false)
const error = ref<string | null>(null)

const form = reactive({
  name: '',
  brief: '',
  duration: 15,
  audience: '',
  tone: '',
  offer: '',
  campaignObjective: '', platforms: [] as string[], creativeFormat: 'ugc', usp: '', painPoints: '',
  mandatoryClaims: '', prohibitedClaims: '', cta: '', language: 'Bahasa Indonesia', destination: '', brandGuidelines: '',
})

const platformOptions = [
  { value: 'tiktok', label: 'TikTok' }, { value: 'instagram_reels', label: 'Instagram Reels' },
  { value: 'youtube_shorts', label: 'YouTube Shorts' }, { value: 'marketplace', label: 'Marketplace' }, { value: 'other', label: 'Lainnya' },
]

async function createProject() {
  if (!form.name.trim()) {
    error.value = 'Nama project wajib diisi'
    return
  }
  if (!form.campaignObjective || form.platforms.length === 0) { error.value = 'Tujuan kampanye dan minimal satu platform wajib dipilih'; return }

  loading.value = true
  error.value = null

  try {
    const result = await $fetch<any>('/api/projects', {
      method: 'POST',
      body: {
        name: form.name.trim(),
        brief: form.brief.trim() || undefined,
        duration: form.duration || undefined,
        audience: form.audience.trim() || undefined,
        tone: form.tone || undefined,
        offer: form.offer.trim() || undefined,
        campaignObjective: form.campaignObjective, platforms: form.platforms, creativeFormat: form.creativeFormat,
        usp: form.usp.trim(), painPoints: form.painPoints.trim(), mandatoryClaims: form.mandatoryClaims.trim(),
        prohibitedClaims: form.prohibitedClaims.trim(), cta: form.cta.trim(), language: form.language.trim(),
        destination: form.destination.trim(), brandGuidelines: form.brandGuidelines.trim(),
      },
    })

    // Redirect to project workspace
    router.push(`/projects/${result.id}`)
  } catch (e: any) {
    error.value = e.data?.message || e.message || 'Gagal membuat project'
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.new-project {
  max-width: 1200px;
}

.page-header {
  margin-bottom: 2rem;
}

.back-link {
  display: inline-block;
  color: var(--color-primary);
  text-decoration: none;
  font-size: 0.875rem;
  margin-bottom: 0.5rem;
}

.back-link:hover {
  text-decoration: underline;
}

.page-header h1 {
  margin: 0;
  font-size: 1.5rem;
}

/* Two Column Layout */
.two-column {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2rem;
  align-items: start;
}

/* Left Column: Form */
.project-form {
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 1.5rem;
}

.form-title {
  margin: 0 0 1.5rem;
  font-size: 1.125rem;
  color: #333;
}
.section-title { margin-top: 2rem; padding-top: 1.5rem; border-top: 1px solid #eee; }
.checkboxes { display: flex; flex-wrap: wrap; gap: .75rem 1rem; }
.checkboxes label { display: flex; align-items: center; gap: .35rem; font-weight: 400; }
.checkboxes input { width: auto; }

.form-group {
  margin-bottom: 1.25rem;
}

.form-group label {
  display: block;
  font-size: 0.875rem;
  font-weight: 500;
  margin-bottom: 0.375rem;
  color: #333;
}

.required {
  color: #dc3545;
}

.form-group input,
.form-group textarea,
.form-group select {
  width: 100%;
  padding: 0.625rem 0.75rem;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 0.9375rem;
  font-family: inherit;
  box-sizing: border-box;
}

.form-group input:focus,
.form-group textarea:focus,
.form-group select:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 2px rgba(25, 118, 210, 0.15);
}

.form-group textarea {
  resize: vertical;
}

.error-message {
  background: #ffebee;
  color: #c62828;
  padding: 0.75rem 1rem;
  border-radius: 6px;
  font-size: 0.875rem;
  margin-bottom: 1rem;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  margin-top: 1.5rem;
  padding-top: 1.25rem;
  border-top: 1px solid #eee;
}

.btn-primary {
  background: var(--color-primary);
  color: #fff;
  border: none;
  padding: 0.75rem 1.5rem;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.9375rem;
  font-weight: 500;
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-hover);
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  background: #f5f5f5;
  color: #333;
  border: 1px solid #ddd;
  padding: 0.75rem 1.5rem;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.9375rem;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
}

.btn-secondary:hover {
  background: #eee;
}

/* Right Column: Tutorial */
.tutorial-panel {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.tutorial-card {
  background: #e3f2fd;
  border: 1px solid #90caf9;
  border-radius: 8px;
  padding: 1.25rem;
}

.tutorial-card h3 {
  margin: 0 0 0.5rem;
  font-size: 1rem;
  color: var(--color-primary-hover);
}

.tutorial-intro {
  margin: 0;
  font-size: 0.875rem;
  color: #333;
  line-height: 1.6;
}

.example-card {
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  overflow: hidden;
}

.example-header {
  background: #f5f5f5;
  padding: 0.75rem 1.25rem;
  border-bottom: 1px solid #e0e0e0;
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.example-badge {
  background: #4caf50;
  color: #fff;
  font-size: 0.6875rem;
  padding: 0.125rem 0.5rem;
  border-radius: 4px;
  font-weight: 500;
  text-transform: uppercase;
}

.example-header h4 {
  margin: 0;
  font-size: 0.9375rem;
  color: #333;
}

.example-fields {
  padding: 1rem 1.25rem;
}

.example-field {
  padding: 0.625rem 0;
  border-bottom: 1px solid #f0f0f0;
}

.example-field:last-child {
  border-bottom: none;
}

.field-label {
  display: block;
  font-size: 0.6875rem;
  text-transform: uppercase;
  color: #888;
  margin-bottom: 0.25rem;
  font-weight: 500;
}

.field-value {
  font-size: 0.875rem;
  color: #333;
  line-height: 1.5;
}

.tips-card {
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 1.25rem;
}

.tips-card h4 {
  margin: 0 0 1rem;
  font-size: 1rem;
  color: #333;
}

.tip {
  margin-bottom: 1rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid #f0f0f0;
}

.tip:last-child {
  margin-bottom: 0;
  padding-bottom: 0;
  border-bottom: none;
}

.tip strong {
  display: block;
  font-size: 0.875rem;
  color: var(--color-primary);
  margin-bottom: 0.25rem;
}

.tip p {
  margin: 0 0 0.375rem;
  font-size: 0.8125rem;
  color: #555;
  line-height: 1.5;
}

.tip code {
  display: inline-block;
  background: #f5f5f5;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  font-size: 0.75rem;
  color: #333;
  margin-top: 0.25rem;
}

.tip ul {
  margin: 0.375rem 0 0;
  padding-left: 1.25rem;
  font-size: 0.8125rem;
  color: #555;
}

.tip li {
  margin-bottom: 0.25rem;
}

.next-steps-card {
  background: #fff8e1;
  border: 1px solid #ffcc02;
  border-radius: 8px;
  padding: 1.25rem;
}

.next-steps-card h4 {
  margin: 0 0 0.75rem;
  font-size: 1rem;
  color: #f57f17;
}

.next-steps-card ol {
  margin: 0;
  padding-left: 1.25rem;
  font-size: 0.875rem;
  color: #555;
  line-height: 1.8;
}

.next-steps-card li {
  margin-bottom: 0.125rem;
}

/* Responsive */
@media (max-width: 900px) {
  .two-column {
    grid-template-columns: 1fr;
  }
}
</style>
