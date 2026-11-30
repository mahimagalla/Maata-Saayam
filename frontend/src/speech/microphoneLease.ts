export function acquireMicrophone(signal: AbortSignal): Promise<() => void> | undefined {
  const locks = typeof window === 'undefined' ? undefined : window.navigator?.locks
  if (!locks) return
  return new Promise((resolve, reject) => {
    void locks.request('maata-saayam-microphone', { ifAvailable: true }, (lock) => {
      signal.throwIfAborted()
      if (!lock) throw new DOMException('Microphone in use', 'InvalidStateError')
      return new Promise<void>((unlock) => {
        function release() {
          signal.removeEventListener('abort', release)
          unlock()
        }
        signal.addEventListener('abort', release, { once: true })
        resolve(release)
      })
    }).catch(reject)
  })
}
