export async function checkHealth(signal: AbortSignal): Promise<boolean> {
  try {
    const response = await fetch('/api/health', { signal, cache: 'no-store' })
    if (!response.ok) return false

    const body = await response.json()
    return body?.status === 'ok'
  } catch {
    return false
  }
}

export function watchHealth(update: (connected: boolean) => void) {
  let current: AbortController | undefined
  function refresh() {
    current?.abort()
    const controller = new AbortController()
    current = controller
    const timeout = window.setTimeout(() => controller.abort(), 5_000)
    void checkHealth(controller.signal).then((connected) => {
      window.clearTimeout(timeout)
      if (current === controller) update(connected)
    })
  }
  function offline() {
    current?.abort()
    current = undefined
    update(false)
  }
  refresh()
  const interval = window.setInterval(refresh, 20_000)
  window.addEventListener('online', refresh)
  window.addEventListener('offline', offline)
  return () => {
    window.clearInterval(interval)
    window.removeEventListener('online', refresh)
    window.removeEventListener('offline', offline)
    current?.abort()
    current = undefined
  }
}
