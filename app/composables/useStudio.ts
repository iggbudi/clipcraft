import { ref, computed } from 'vue'

// Types
export interface Project {
  id: string
  name: string
  brief?: string
  status: string
  current_step: string
  created_at: string
}

export interface PromptRecord {
  id: string
  project_id: string
  template_key: string
  template_version: number
  output_text: string
  model: string
  provider: string
  created_at: string
}

export interface Job {
  id: string
  project_id: string
  kind: string
  status: string
  payload?: string
  result_asset_id?: string
  last_error?: string
  created_at: string
}

// State
const selectedProject = ref<Project | null>(null)
const projects = ref<Project[]>([])
const jobs = ref<Job[]>([])
const promptRecords = ref<PromptRecord[]>([])
const loading = ref(false)
const error = ref<string | null>(null)

export function useStudio() {
  // Fetch projects
  async function fetchProjects() {
    loading.value = true
    error.value = null
    try {
      const data = await $fetch<Project[]>('/api/projects')
      projects.value = data
    } catch (e: any) {
      error.value = e.message
    } finally {
      loading.value = false
    }
  }

  // Fetch prompt records for a project
  async function fetchPromptRecords(projectId: string) {
    loading.value = true
    error.value = null
    try {
      const data = await $fetch<PromptRecord[]>(`/api/prompt-records?projectId=${projectId}`)
      promptRecords.value = data
    } catch (e: any) {
      error.value = e.message
    } finally {
      loading.value = false
    }
  }

  // Fetch jobs for a project
  async function fetchJobs(projectId?: string) {
    loading.value = true
    error.value = null
    try {
      const url = projectId ? `/api/jobs?projectId=${projectId}` : '/api/jobs'
      const data = await $fetch<Job[]>(url)
      jobs.value = data
    } catch (e: any) {
      error.value = e.message
    } finally {
      loading.value = false
    }
  }

  // Queue a prompt job
  async function queuePrompt(type: string, projectId: string, payload?: Record<string, any>) {
    loading.value = true
    error.value = null
    try {
      const data = await $fetch<{ jobId: string; status: string }>(`/api/prompts/${type}`, {
        method: 'POST',
        body: { projectId, ...payload },
      })
      // Refresh jobs after queueing
      await fetchJobs(projectId)
      return data
    } catch (e: any) {
      error.value = e.message
      throw e
    } finally {
      loading.value = false
    }
  }

  // Retry a failed job
  async function retryJob(jobId: string) {
    loading.value = true
    error.value = null
    try {
      await $fetch(`/api/jobs/${jobId}/retry`, { method: 'POST' })
      await fetchJobs(selectedProject.value?.id)
    } catch (e: any) {
      error.value = e.message
    } finally {
      loading.value = false
    }
  }

  // Delete a job
  async function deleteJob(jobId: string) {
    loading.value = true
    error.value = null
    try {
      await $fetch(`/api/jobs/${jobId}`, { method: 'DELETE' })
      await fetchJobs(selectedProject.value?.id)
    } catch (e: any) {
      error.value = e.message
    } finally {
      loading.value = false
    }
  }

  // Select a project
  function selectProject(project: Project | null) {
    selectedProject.value = project
    if (project) {
      fetchJobs(project.id)
      fetchPromptRecords(project.id)
    }
  }

  // Computed
  const queuedJobs = computed(() => jobs.value.filter(j => j.status === 'queued'))
  const runningJobs = computed(() => jobs.value.filter(j => j.status === 'running'))
  const failedJobs = computed(() => jobs.value.filter(j => j.status === 'failed'))
  const completedJobs = computed(() => jobs.value.filter(j => j.status === 'completed'))

  return {
    // State
    selectedProject,
    projects,
    jobs,
    promptRecords,
    loading,
    error,

    // Computed
    queuedJobs,
    runningJobs,
    failedJobs,
    completedJobs,

    // Actions
    fetchProjects,
    fetchPromptRecords,
    fetchJobs,
    queuePrompt,
    retryJob: retryJob,
    deleteJob: deleteJob,
    selectProject,
  }
}
