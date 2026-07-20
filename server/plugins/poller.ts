import { runJobPoller } from '../utils/runner'

export default defineNitroPlugin(() => {
  const config = useRuntimeConfig()
  const intervalMs = Number(config.pollIntervalSeconds || 5) * 1000

  console.log(`[poller] Starting job poller (interval: ${intervalMs}ms)`)

  // Start polling after a short delay to let the app initialize
  setTimeout(async () => {
    // Run immediately on startup
    await pollOnce()

    // Then run on interval
    setInterval(pollOnce, intervalMs)
  }, 2000)
})

let pollInFlight = false

async function pollOnce() {
  if (pollInFlight) return
  pollInFlight = true
  try {
    await runJobPoller()
  } catch (error) {
    console.error('[poller] Error:', error)
  } finally {
    pollInFlight = false
  }
}
