import { afterEach, expect, test, vi } from 'vitest'
import { playAudio, playGuidance, playTeluguWarning, primeGuardianAudio, warningAudioUrl, warningText } from './warningAudio'
import { guidance } from './guidance'

class PrerecordedAudio {
  static instance: PrerecordedAudio | undefined
  onplaying?: () => void
  onended?: () => void
  onerror?: () => void
  play = vi.fn().mockResolvedValue(undefined)
  pause = vi.fn()
  src = ''
  loop = false
  constructor(readonly url: string) { PrerecordedAudio.instance = this }
}

class Utterance {
  static instance: Utterance
  onstart?: () => void
  onend?: () => void
  onerror?: () => void
  constructor(readonly text: string) { Utterance.instance = this }
}

function setup(voices: { lang: string }[]) {
  PrerecordedAudio.instance = undefined
  const synthesis = { getVoices: () => voices, speak: vi.fn(), cancel: vi.fn() }
  vi.stubGlobal('window', { speechSynthesis: synthesis })
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
  vi.stubGlobal('Audio', PrerecordedAudio)
  return synthesis
}

afterEach(() => vi.unstubAllGlobals())

test('reuses the player primed by Start for a delayed ringtone and stops it on abort', async () => {
  setup([])
  const release = primeGuardianAudio()
  try {
    const player = PrerecordedAudio.instance!
    expect(player.url).toMatch(/^data:audio\/wav/)
    expect(player.play).toHaveBeenCalledOnce()
    let rejectOldPlay!: (error: Error) => void
    player.play.mockImplementationOnce(() => new Promise<void>((_, reject) => { rejectOldPlay = reject }))
    const controller = new AbortController()
    const playing = playAudio('/audio/family-rescue-ring.wav', controller.signal, '', undefined, true)
    expect(PrerecordedAudio.instance).toBe(player)
    expect(player.src).toBe('/audio/family-rescue-ring.wav')
    expect(player.loop).toBe(true)
    controller.abort()
    await playing
    expect(player.pause).toHaveBeenCalledOnce()
    const next = playAudio(warningAudioUrl, new AbortController().signal)
    rejectOldPlay(new Error('Old playback aborted'))
    await Promise.resolve()
    expect(player.pause).toHaveBeenCalledOnce()
    player.onended?.()
    await next
  } finally { release?.() }
})

test('prefers browser Telugu speech synthesis', async () => {
  const synthesis = setup([{ lang: 'en-IN' }, { lang: 'te-IN' }])
  const done = playTeluguWarning(new AbortController().signal)
  expect(Utterance.instance.text).toBe(warningText)
  expect(synthesis.speak).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ lang: 'te-IN' }))
  Utterance.instance.onend?.()
  await done
})

test('uses the bundled file for browsers with no Telugu voice and cancels on stop', async () => {
  const synthesis = setup([{ lang: 'en-IN' }])
  const controller = new AbortController()
  const done = playTeluguWarning(controller.signal)
  expect(synthesis.speak).not.toHaveBeenCalled()
  expect(PrerecordedAudio.instance?.url).toBe(warningAudioUrl)
  expect(PrerecordedAudio.instance?.play).toHaveBeenCalledOnce()
  controller.abort()
  await done
  expect(PrerecordedAudio.instance?.pause).toHaveBeenCalledOnce()
})

test('a Telugu synthesis error falls back to bundled playback', async () => {
  setup([{ lang: 'te' }])
  const onPlaying = vi.fn()
  const done = playTeluguWarning(new AbortController().signal, onPlaying)
  Utterance.instance.onerror?.()
  await Promise.resolve()
  expect(PrerecordedAudio.instance?.play).toHaveBeenCalledOnce()
  expect(onPlaying).not.toHaveBeenCalledWith(true)
  PrerecordedAudio.instance?.onplaying?.()
  expect(onPlaying).toHaveBeenLastCalledWith(true)
  PrerecordedAudio.instance?.onended?.()
  await done
  expect(onPlaying).toHaveBeenLastCalledWith(false)
})

test.each([['hi-IN', 'hi'], ['en-IN', 'en-GB']] as const)(
  'speaks %s with an available matching-language voice', async (language, voice) => {
    const synthesis = setup([{ lang: 'te-IN' }, { lang: voice }])
    const done = playGuidance(language, guidance[language].warning, new AbortController().signal)
    expect(Utterance.instance.text).toBe(guidance[language].warning)
    expect(synthesis.speak).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ lang: voice }))
    Utterance.instance.onend?.()
    await done
  },
)

test.each(['en-IN', 'hi-IN'] as const)('%s never uses a Telugu fallback for a missing voice or synthesis error', async (language) => {
  const synthesis = setup([{ lang: 'te-IN' }])
  const onPlaying = vi.fn()
  const play = () => playGuidance(language, guidance[language].warning, new AbortController().signal, warningAudioUrl, undefined, onPlaying)
  await expect(play()).rejects.toThrow('unavailable')
  expect(synthesis.speak).not.toHaveBeenCalled()
  expect(onPlaying).not.toHaveBeenCalled()
  expect(PrerecordedAudio.instance).toBeUndefined()

  synthesis.getVoices = () => [{ lang: language }]
  const failed = play()
  Utterance.instance.onerror?.()
  await expect(failed).rejects.toThrow('unavailable')
  expect(onPlaying).not.toHaveBeenCalledWith(true)
  expect(PrerecordedAudio.instance).toBeUndefined()
})

test('waits for Chrome to publish voices and reports playing only after the matching voice starts', async () => {
  const voices: { lang: string }[] = [{ lang: 'te-IN' }]
  const synthesis = Object.assign(new EventTarget(), setup(voices))
  vi.stubGlobal('window', { speechSynthesis: synthesis })
  const onPlaying = vi.fn()
  const done = playGuidance('en-IN', guidance['en-IN'].warning, new AbortController().signal, undefined, undefined, onPlaying)
  expect(synthesis.speak).not.toHaveBeenCalled()
  voices.push({ lang: 'en-US' }, { lang: 'en-IN' })
  synthesis.dispatchEvent(new Event('voiceschanged'))
  await Promise.resolve()
  expect(synthesis.speak).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ lang: 'en-IN' }))
  expect(onPlaying).not.toHaveBeenCalled()
  Utterance.instance.onstart?.()
  expect(onPlaying).toHaveBeenLastCalledWith(true)
  Utterance.instance.onend?.()
  await done
  expect(onPlaying).toHaveBeenLastCalledWith(false)
  expect(PrerecordedAudio.instance).toBeUndefined()
})

test('reports a failed Telugu audio asset without claiming it played', async () => {
  setup([])
  const onPlaying = vi.fn()
  const done = playTeluguWarning(new AbortController().signal, onPlaying)
  expect(PrerecordedAudio.instance?.url).toBe(warningAudioUrl)
  PrerecordedAudio.instance?.onerror?.()
  await expect(done).rejects.toThrow('could not be loaded')
  expect(onPlaying).not.toHaveBeenCalledWith(true)
})
