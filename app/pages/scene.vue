<template>
  <div class="scene-page">
    <header class="page-header">
      <div>
        <p class="eyebrow">KONSEP VIDEO</p>
        <h1>AI siapkan alur video Anda</h1>
        <p class="subtitle">
          Brief, audiens, penawaran, durasi, dan aset diambil otomatis dari
          Project.
        </p>
      </div>
      <button
        class="btn-primary"
        :disabled="!stageAllowed || generating"
        @click="generateScene"
      >
        {{
          generating
            ? "Sedang menyiapkan konsep…"
            : scenes.length
              ? "Buat versi baru"
              : "Buat konsep video"
        }}
      </button>
    </header>

    <p v-if="!projectId" class="notice">
      Pilih Project terlebih dahulu agar AI dapat menyiapkan konsep.
    </p>
    <p v-else-if="!stageAllowed" class="notice">
      Selesaikan identitas karakter, produk, dan lingkungan terlebih dahulu.
    </p>

    <section class="section">
      <div v-if="loading" class="state">Memuat konsep…</div>
      <ContextualEmptyState
        v-else-if="scenes.length === 0"
        title="Konsep siap dibuat"
        description="Tidak perlu mengisi formulir lagi. AI akan memakai seluruh informasi dari Project Anda."
      />

      <article
        v-for="scene in scenes"
        v-else
        :key="scene.id"
        class="scene-card"
        :class="{ selected: scene.selected }"
      >
        <div class="card-head">
          <span v-if="scene.selected" class="badge">REKOMENDASI AKTIF</span>
          <button v-else class="btn-secondary" @click="selectScene(scene.id)">
            Gunakan versi ini
          </button>
        </div>
        <h2>{{ scene.concept || "Konsep video" }}</h2>
        <div v-if="scene.hooks?.length" class="content-block">
          <h3>Pembuka</h3>
          <p>{{ scene.hooks[0] }}</p>
        </div>
        <div v-if="scene.timeline?.length" class="content-block">
          <h3>Alur video</h3>
          <div v-for="(beat, i) in scene.timeline" :key="i" class="beat">
            <strong>{{ beat.time || `Bagian ${Number(i) + 1}` }}</strong
            ><span>{{ beat.action }}</span>
          </div>
        </div>
        <div v-if="scene.dialogue" class="content-block">
          <h3>Dialog</h3>
          <p>{{ scene.dialogue }}</p>
        </div>
        <div v-if="scene.ending" class="content-block">
          <h3>Penutup</h3>
          <p>{{ scene.ending }}</p>
        </div>
        <details class="advanced">
          <summary>Ubah detail</summary>
          <button class="btn-secondary edit" @click="editScene(scene)">
            Edit konsep, pembuka, alur, dan dialog
          </button>
          <div v-if="scene.production_notes">
            <h3>Catatan produksi</h3>
            <p>{{ scene.production_notes }}</p>
          </div>
        </details>
      </article>
    </section>

    <NuxtLink v-if="selectedScene" to="/storyboard" class="next-action"
      >Lanjut buat Storyboard →</NuxtLink
    >

    <div
      v-if="editingScene"
      class="modal-overlay"
      @click.self="editingScene = null"
    >
      <div class="modal">
        <h2>Ubah detail konsep</h2>
        <label>Konsep<textarea v-model="editForm.concept" rows="2" /></label>
        <label>Pembuka<textarea v-model="editForm.opening" rows="2" placeholder="Kalimat atau aksi pembuka pada detik pertama" /><small>Pembuka utama yang akan dipakai oleh scene dan storyboard berikutnya.</small></label>
        <fieldset class="timeline-editor">
          <legend>Alur video</legend>
          <div
            v-for="(beat, i) in editForm.timeline"
            :key="i"
            class="timeline-edit-row"
          >
            <input
              v-model="beat.time"
              :aria-label="`Waktu alur ${Number(i) + 1}`"
              placeholder="0-3s"
            /><textarea
              v-model="beat.action"
              :aria-label="`Aksi alur ${Number(i) + 1}`"
              rows="2"
            /><button
              type="button"
              class="btn-secondary remove-beat"
              @click="removeTimelineBeat(i)"
            >
              Hapus
            </button>
          </div>
          <button type="button" class="btn-secondary" @click="addTimelineBeat">
            Tambah bagian
          </button>
        </fieldset>
        <label>Dialog<textarea v-model="editForm.dialogue" rows="4" /></label
        ><label>Penutup<textarea v-model="editForm.ending" rows="2" /></label
        ><label
          >Catatan produksi<textarea
            v-model="editForm.production_notes"
            rows="3"
          />
        </label>
        <div class="modal-actions">
          <button class="btn-secondary" @click="editingScene = null">
            Batal</button
          ><button class="btn-primary" @click="saveScene">Simpan</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
const projectId = ref("");
const { allowed: stageAllowed } = usePipelineGate(projectId, "scene");
const scenes = ref<any[]>([]),
  loading = ref(true),
  generating = ref(false),
  editingScene = ref<any>(null);
const selectedScene = computed(() =>
  scenes.value.find((scene) => scene.selected),
);
const editForm = ref({
  concept: "",
  opening: "",
  timeline: [] as Array<{ time: string; action: string }>,
  dialogue: "",
  ending: "",
  production_notes: "",
});
onMounted(() => {
  projectId.value = localStorage.getItem("clipcraft_selected_project") || "";
  fetchScenes();
});
async function fetchScenes() {
  if (!projectId.value) {
    loading.value = false;
    return;
  }
  loading.value = true;
  try {
    scenes.value = await $fetch<any[]>(
      `/api/scenes?projectId=${projectId.value}`,
    );
  } finally {
    loading.value = false;
  }
}
async function generateScene() {
  if (!projectId.value) return;
  generating.value = true;
  try {
    const result = await $fetch<any>("/api/scenes/generate", {
      method: "POST",
      body: { projectId: projectId.value },
    });
    if (!result?.jobId) throw new Error("Pembuatan konsep tidak dapat dimulai");
    await pollJob(result.jobId);
    await fetchScenes();
  } catch (e: any) {
    alert("Gagal membuat konsep: " + (e.data?.message || e.message));
  } finally {
    generating.value = false;
  }
}
async function pollJob(jobId: string) {
  for (let i = 0; i < 60; i++) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const job = await $fetch<any>(`/api/jobs/${jobId}`);
    if (job.status === "completed") return;
    if (job.status === "failed")
      throw new Error(job.last_error || "Proses AI gagal");
  }
  throw new Error("Proses AI melewati batas waktu");
}
async function selectScene(id: string) {
  await $fetch(`/api/scenes/${id}/select`, {
    method: "POST",
    body: { projectId: projectId.value },
  });
  await fetchScenes();
}
function editScene(scene: any) {
  editingScene.value = scene;
  editForm.value = {
    concept: scene.concept || "",
    opening: Array.isArray(scene.hooks) ? String(scene.hooks[0] || "") : "",
    timeline: Array.isArray(scene.timeline)
      ? scene.timeline.map((beat: any) => ({
          time: String(beat?.time || ""),
          action: String(beat?.action || ""),
        }))
      : [],
    dialogue: scene.dialogue || "",
    ending: scene.ending || "",
    production_notes: scene.production_notes || "",
  };
}
function addTimelineBeat() {
  editForm.value.timeline.push({ time: "", action: "" });
}
function removeTimelineBeat(index: number) {
  editForm.value.timeline.splice(index, 1);
}
async function saveScene() {
  if (!editingScene.value) return;
  const opening = editForm.value.opening.trim();
  const hooks = opening ? [opening] : [];
  const updated = await $fetch<any>(`/api/scenes/${editingScene.value.id}`, {
    method: "PATCH",
    body: {
      projectId: projectId.value,
      concept: editForm.value.concept,
      hooks,
      timeline: editForm.value.timeline,
      dialogue: editForm.value.dialogue,
      ending: editForm.value.ending,
      production_notes: editForm.value.production_notes,
    },
  });
  scenes.value = scenes.value.map((scene) =>
    scene.id === updated.id ? { ...scene, ...updated } : scene,
  );
  editingScene.value = null;
}
</script>

<style scoped>
.scene-page {
  max-width: 900px;
}
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 2rem;
  margin-bottom: 1.5rem;
}
.eyebrow {
  margin: 0;
  color: var(--color-primary);
  font-size: 0.72rem;
  font-weight: 700;
}
.page-header h1 {
  margin: 0.3rem 0;
}
.subtitle {
  color: #666;
  margin: 0;
}
.section {
  display: grid;
  gap: 1rem;
}
.scene-card {
  background: #fff;
  border: 1px solid #ddd;
  border-radius: 12px;
  padding: 1.25rem;
}
.scene-card.selected {
  border: 2px solid var(--color-primary);
}
.card-head {
  display: flex;
  justify-content: flex-end;
}
.badge {
  background: #e3f2fd;
  color: var(--color-primary-hover);
  border-radius: 999px;
  padding: 0.3rem 0.65rem;
  font-size: 0.7rem;
  font-weight: 700;
}
.content-block {
  border-top: 1px solid #eee;
  margin-top: 1rem;
  padding-top: 0.8rem;
}
.content-block h3,
.advanced h3 {
  font-size: 0.78rem;
  color: #666;
  margin: 0 0 0.35rem;
}
.content-block p,
.advanced p {
  margin: 0;
  white-space: pre-wrap;
}
.beat {
  display: grid;
  grid-template-columns: 90px 1fr;
  gap: 0.75rem;
  margin: 0.45rem 0;
  font-size: 0.9rem;
}
.advanced {
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid #eee;
}
.advanced summary {
  cursor: pointer;
  color: #555;
}
.edit {
  margin: 0.8rem 0;
}
.btn-primary,
.btn-secondary,
.next-action {
  border-radius: 7px;
  padding: 0.65rem 1rem;
  font: inherit;
  cursor: pointer;
}
.btn-primary,
.next-action {
  background: var(--color-primary);
  color: white;
  border: 0;
}
.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.btn-secondary {
  background: #fff;
  border: 1px solid #ccc;
}
.next-action {
  display: block;
  width: max-content;
  margin: 1.25rem 0 0 auto;
  text-decoration: none;
  font-weight: 600;
}
.notice,
.state {
  padding: 1rem;
  background: #f5f5f5;
  border-radius: 8px;
  color: #555;
}
.modal-overlay {
  position: fixed;
  inset: 0;
  background: #0008;
  display: grid;
  place-items: center;
  z-index: 1000;
}
.modal {
  background: #fff;
  border-radius: 10px;
  padding: 1.5rem;
  width: min(680px, 90vw);
  max-height: 90vh;
  overflow: auto;
  display: grid;
  gap: 1rem;
}
.modal label {
  display: grid;
  gap: 0.35rem;
  font-size: 0.85rem;
  font-weight: 600;
}
.modal label small {
  color: #64748b;
  font-size: 0.72rem;
  font-weight: 400;
}
.modal textarea,
.modal input {
  padding: 0.6rem;
  border: 1px solid #ccc;
  border-radius: 6px;
}
.timeline-editor {
  display: grid;
  gap: 0.65rem;
  margin: 0;
  padding: 1rem;
  border: 1px solid #ddd;
  border-radius: 7px;
}
.timeline-editor legend {
  font-size: 0.85rem;
  font-weight: 600;
}
.timeline-edit-row {
  display: grid;
  grid-template-columns: 90px 1fr auto;
  gap: 0.5rem;
  align-items: start;
}
.remove-beat {
  padding: 0.55rem;
}
.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}
@media (max-width: 700px) {
  .page-header {
    flex-direction: column;
  }
  .page-header .btn-primary {
    width: 100%;
  }
  .beat,
  .timeline-edit-row {
    grid-template-columns: 1fr;
  }
  .next-action {
    width: auto;
    text-align: center;
  }
}
</style>
