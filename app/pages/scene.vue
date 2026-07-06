<template>
  <div class="scene-page">
    <h1>Scene Studio</h1>
    <p>Scene brainstorming and selection.</p>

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

const route = useRoute()
const projectId = ref(route.query.projectId as string || '')

const scenes = ref<any[]>([])
const loading = ref(true)
const generating = ref(false)
const editingScene = ref<any>(null)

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

onMounted(fetchScenes)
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
</style>
