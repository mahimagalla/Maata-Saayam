import type { SpeechLanguage } from '../speech/provider'

export const warningText = 'ఇది మోసంలా ఉంది. నిజమైన పోలీసులు ఫోన్‌లో డబ్బు అడగరు. దయచేసి ఫోన్ పెట్టేయండి.'
export const warningAudioUrl = '/audio/telugu-safety-warning.wav'
export const hearingPrompt = 'సరిగ్గా వినిపించలేదు. ఫోన్ దగ్గరగా పెట్టండి.'

// Ten milliseconds of silent PCM. Play it from Start and reuse the same player for delayed audio.
const silence = 'data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA=='
let primedPlayer: HTMLAudioElement | undefined
let busyPlayer: HTMLAudioElement | undefined

export function primeGuardianAudio() {
  if (typeof Audio === 'undefined') return
  const player = new Audio(silence)
  primedPlayer = player
  try { void player.play().catch(() => {}) } catch { /* Later playback reports the failure. */ }
  return () => {
    if (primedPlayer === player) primedPlayer = undefined
    player.pause()
  }
}

export function playTeluguWarning(signal: AbortSignal, onPlaying?: (playing: boolean) => void): Promise<void> {
  return playGuidance('te-IN', warningText, signal, warningAudioUrl, 20_000, onPlaying)
}

export async function playTeluguMessage(
  message: string, fallbackUrl: string, signal: AbortSignal, synthesisTimeoutMs = 40_000,
): Promise<void> {
  return playGuidance('te-IN', message, signal, fallbackUrl, synthesisTimeoutMs)
}

export async function playGuidance(
  language: SpeechLanguage, message: string, signal: AbortSignal, fallbackUrl?: string, synthesisTimeoutMs = 20_000,
  onPlaying?: (playing: boolean) => void,
): Promise<void> {
  if (signal.aborted) return
  const synthesis = window.speechSynthesis
  const primary = language.split('-')[0]
  const selection = synthesis && typeof SpeechSynthesisUtterance !== 'undefined'
    ? selectVoice(synthesis, language, signal)
    : undefined
  const voice = selection instanceof Promise ? await selection : selection
  if (signal.aborted) return
  if (voice && typeof SpeechSynthesisUtterance !== 'undefined') {
    // Keep the utterance referenced until a terminal event. A broken voice can fall back to the asset.
    const utterance = new SpeechSynthesisUtterance(message)
    utterance.voice = voice
    utterance.lang = voice.lang
    utterance.rate = 0.9
    try {
      const spoken = await waitForPlayback(signal, (done) => {
        utterance.onstart = () => onPlaying?.(true)
        utterance.onend = () => done()
        utterance.onerror = () => done(new Error('Selected voice unavailable'))
        synthesis.speak(utterance)
      }, () => {
        utterance.onstart = utterance.onend = utterance.onerror = null
        synthesis.cancel()
      }, synthesisTimeoutMs)
      if (spoken || signal.aborted) return
    } catch {
      if (signal.aborted) return
    } finally {
      utterance.onstart = utterance.onend = utterance.onerror = null
      onPlaying?.(false)
    }
  }

  if (primary !== 'te' || !fallbackUrl) throw new Error('Spoken guidance is unavailable in this language')
  await playAudio(fallbackUrl, signal, '', onPlaying)
}

function selectVoice(synthesis: SpeechSynthesis, language: SpeechLanguage, signal: AbortSignal) {
  const locale = language.toLowerCase()
  const primary = locale.split('-')[0]
  const tag = (voice: SpeechSynthesisVoice) => voice.lang.toLowerCase().replaceAll('_', '-')
  function match() {
    const voices = synthesis.getVoices()
    return voices.find((voice) => tag(voice) === locale)
      ?? voices.find((voice) => tag(voice).split('-')[0] === primary)
  }
  const voice = match()
  if (voice || !synthesis.addEventListener || signal.aborted) return voice

  // Chrome may populate the voice list after the first call to getVoices().
  return new Promise<SpeechSynthesisVoice | undefined>((resolve) => {
    const timer = setTimeout(() => finish(match()), 750)
    function finish(selected?: SpeechSynthesisVoice) {
      clearTimeout(timer)
      synthesis.removeEventListener('voiceschanged', changed)
      signal.removeEventListener('abort', aborted)
      resolve(selected)
    }
    function changed() {
      const selected = match()
      if (selected) finish(selected)
    }
    function aborted() { finish() }
    synthesis.addEventListener('voiceschanged', changed)
    signal.addEventListener('abort', aborted, { once: true })
  })
}

export async function playAudio(url: string, signal: AbortSignal, mimeType = '', onPlaying?: (playing: boolean) => void, loop = false): Promise<void> {
  if (signal.aborted) return
  const reusable = primedPlayer && busyPlayer !== primedPlayer ? primedPlayer : undefined
  const audio = reusable ?? new Audio(url)
  audio.loop = loop
  if (mimeType && !audio.canPlayType(mimeType)) {
    throw new DOMException('Audio format unavailable', 'NotSupportedError')
  }
  if (reusable) {
    busyPlayer = reusable
    audio.src = url
  }
  let startTimer: ReturnType<typeof setTimeout> | undefined
  try {
    await waitForPlayback(signal, (done) => {
      audio.onplaying = () => onPlaying?.(true)
      audio.onended = () => done()
      audio.onerror = () => done(new Error('Audio could not be loaded'))
      if (loop) startTimer = setTimeout(() => done(new Error('Audio could not start')), 4_000)
      void audio.play().then(() => clearTimeout(startTimer), done)
    }, () => {
      audio.pause()
    }, loop ? null : 40_000)
  } finally {
    clearTimeout(startTimer)
    audio.onplaying = audio.onended = audio.onerror = null
    if (busyPlayer === audio) busyPlayer = undefined
    onPlaying?.(false)
  }
}

function waitForPlayback(
  signal: AbortSignal,
  start: (done: (error?: unknown) => void) => void,
  cancel: () => void,
  timeoutMs: number | null = 20_000,
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return resolve(false)
    let settled = false
    const timeout = timeoutMs === null ? undefined : setTimeout(() => {
      if (!cleanup()) return
      cancel()
      reject(new Error('Warning playback timed out'))
    }, timeoutMs)

    function cleanup() {
      if (settled) return false
      settled = true
      clearTimeout(timeout)
      signal.removeEventListener('abort', abort)
      return true
    }

    function abort() {
      if (!cleanup()) return
      cancel()
      resolve(false)
    }

    signal.addEventListener('abort', abort, { once: true })
    try {
      start((error) => {
        if (!cleanup()) return
        if (error) {
          cancel()
          reject(error)
        } else resolve(true)
      })
    } catch (error) {
      if (!cleanup()) return
      cancel()
      reject(error)
    }
  })
}
