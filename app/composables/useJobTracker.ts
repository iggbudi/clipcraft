export function useJobTracker() {
  const { notify } = useNotifications()

  function trackJob(jobId: string, callbacks: {
    completed?: (job: any) => void | Promise<void>
    failed?: (job: any) => void
    interval?: number
    timeout?: number
  } = {}) {
    let settled = false
    const finish = () => {
      if (settled) return false
      settled = true
      clearInterval(pollTimer)
      clearTimeout(deadlineTimer)
      return true
    }
    const pollTimer = setInterval(async () => {
      if (settled) return
      try {
        const job = await $fetch<any>(`/api/jobs/${jobId}`)
        if (['completed', 'needs_review'].includes(job.status)) {
          if (!finish()) return
          notify(`${job.kind} ${job.status === 'needs_review' ? 'siap direview' : 'selesai'}`, 'success')
          await callbacks.completed?.(job)
        } else if (job.status === 'failed') {
          if (!finish()) return
          notify(job.last_error || 'Job gagal', 'error')
          callbacks.failed?.(job)
        }
      } catch (error: any) {
        if (!finish()) return
        const message = error.message || 'Gagal memantau job'
        notify(message, 'error')
        callbacks.failed?.({ status: 'failed', last_error: message })
      }
    }, callbacks.interval || 3000)
    const deadlineTimer = setTimeout(() => {
      if (!finish()) return
      const message = 'Pemantauan job melewati batas waktu. Periksa Queue untuk status terbaru.'
      notify(message, 'error')
      callbacks.failed?.({ status: 'failed', last_error: message })
    }, callbacks.timeout || 15 * 60 * 1000)

    return finish
  }

  return { trackJob }
}

