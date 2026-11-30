import { afterEach, expect, test, vi } from 'vitest'
import { acquireMicrophone } from './microphoneLease'

afterEach(() => vi.unstubAllGlobals())

test('a second tab cannot acquire the microphone until the first tab stops', async () => {
  let held = false
  const locks = { async request(_name: string, _options: LockOptions, enter: (lock: Lock | null) => unknown) {
    if (held) return enter(null)
    held = true
    try { return await enter({} as Lock) } finally { held = false }
  } }
  vi.stubGlobal('window', { navigator: { locks } })
  const first = new AbortController()
  await acquireMicrophone(first.signal)
  const second = new AbortController()
  await expect(acquireMicrophone(second.signal)).rejects.toMatchObject({ name: 'InvalidStateError' })
  first.abort()
  await Promise.resolve()
  const release = await acquireMicrophone(second.signal)
  expect(release).toBeTypeOf('function')
  release?.()
})
