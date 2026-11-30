import { afterEach, expect, test, vi } from 'vitest'
import { watchHealth } from './health'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('refreshes health periodically and on reconnect, and releases its listeners', async () => {
  vi.useFakeTimers()
  const events = Object.assign(new EventTarget(), { setTimeout, clearTimeout, setInterval, clearInterval })
  vi.stubGlobal('window', events)
  const fetch = vi.fn().mockImplementation(() => Promise.resolve(Response.json({ status: 'ok' })))
  vi.stubGlobal('fetch', fetch)
  const update = vi.fn()
  const stop = watchHealth(update)
  await vi.advanceTimersByTimeAsync(0)
  expect(update).toHaveBeenLastCalledWith(true)
  events.dispatchEvent(new Event('offline'))
  expect(update).toHaveBeenLastCalledWith(false)
  events.dispatchEvent(new Event('online'))
  await vi.advanceTimersByTimeAsync(0)
  expect(update).toHaveBeenLastCalledWith(true)
  await vi.advanceTimersByTimeAsync(20_000)
  expect(fetch).toHaveBeenCalledTimes(3)
  stop()
  events.dispatchEvent(new Event('online'))
  await vi.advanceTimersByTimeAsync(20_000)
  expect(fetch).toHaveBeenCalledTimes(3)
})
