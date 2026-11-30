import { afterEach, expect, test, vi } from 'vitest'
import type { AnalysisResult, requestAnalysis } from '../speech/analysisApi'
import type { SpeechEvent, SpeechProvider } from '../speech/provider'
import { GuardianSession } from './GuardianSession'
import { guidance } from './guidance'
import type { playTeluguWarning } from './warningAudio'
import { recoveryMs, RiskMonitor, warningCooldownMs } from './riskState'
import { TranscriptWindow, windowMs } from './transcriptWindow'

test('family alerts are silent for ordinary speech and caution, and upgrade one episode without stopping local audio', async () => {
  const { guardian, analyze, finalize, notifyFamily, play, ring, rescue } = setup()
  analyze.mockResolvedValueOnce(result('CONTINUE_LISTENING'))
    .mockResolvedValueOnce({ ...result('SHOW_CAUTION', 30), evidence_fragment_ids: [2] })
    .mockResolvedValueOnce({ ...result('SPOKEN_WARNING', 50), evidence_fragment_ids: [2, 3] })
    .mockResolvedValue({ ...result('FAMILY_RESCUE', 75), evidence_fragment_ids: [2, 3, 4] })
  notifyFamily.mockImplementation(() => { throw new Error('offline') })
  guardian.start('en-IN')
  finalize('I will come home.')
  await vi.advanceTimersByTimeAsync(0)
  finalize('I will come home. Send your OTP.')
  await vi.advanceTimersByTimeAsync(0)
  expect(notifyFamily).not.toHaveBeenCalled()
  finalize('I will come home. Send your OTP. You will be arrested.')
  await vi.advanceTimersByTimeAsync(350)
  expect(play).toHaveBeenCalledOnce()
  expect(notifyFamily.mock.calls[0][0]).toMatchObject({ state: 'warning' })
  finalize('Transfer money to the safe account.')
  await vi.advanceTimersByTimeAsync(350)
  expect(ring).toHaveBeenCalledOnce()
  expect(rescue).not.toHaveBeenCalled()
  expect(notifyFamily.mock.calls[1][0]).toEqual({ ...notifyFamily.mock.calls[0][0], state: 'critical' })
  expect(notifyFamily.mock.calls[2][0]).toEqual({ ...notifyFamily.mock.calls[0][0], state: 'rescue' })
  finalize('Stay on the line.')
  await vi.advanceTimersByTimeAsync(0)
  expect(notifyFamily).toHaveBeenCalledTimes(3)
})

function result(action: AnalysisResult['recommended_action'], score = 0): AnalysisResult {
  return {
    risk_score: score, risk_level: score >= 70 ? 'critical' : score >= 50 ? 'high_caution' : 'low',
    recommended_action: action, detected_signals: [], evidence: ['test evidence'],
    explanation: 'Rule result', transcript_quality: { status: 'usable', token_count: 8, duplicates_removed: 0 },
    normalized_transcript: '',
  }
}

function setup({ realWarningPlayer = false } = {}) {
  vi.useFakeTimers()
  const streams: { emit: (event: SpeechEvent) => void; start: ReturnType<typeof vi.fn>; abort: ReturnType<typeof vi.fn> }[] = []
  const provider: SpeechProvider = {
    name: 'Test provider',
    createSession: vi.fn((_language, emit) => {
      const stream = { emit, start: vi.fn(), stop: vi.fn(), abort: vi.fn() }
      streams.push(stream)
      return stream
    }),
  }
  const analyze = vi.fn<typeof requestAnalysis>().mockResolvedValue(result('CONTINUE_LISTENING'))
  const play = vi.fn<typeof playTeluguWarning>().mockResolvedValue(undefined)
  const loadVoice = vi.fn().mockResolvedValue(null)
  const rescue = vi.fn<NonNullable<ConstructorParameters<typeof GuardianSession>[5]>>()
    .mockImplementation((_voice, signal) => play(signal))
  const notifyFamily = vi.fn()
  const ring = vi.fn(async (_signal: AbortSignal) => {})
  const prompt = vi.fn(async (_signal: AbortSignal) => {})
  const guardian = new GuardianSession(provider, vi.fn(), analyze, realWarningPlayer ? undefined : play, loadVoice, rescue, notifyFamily, ring, prompt)
  const finalize = (final: string, interim = '') => streams.at(-1)?.emit({ type: 'transcript', final, interim })
  return { guardian, streams, provider, analyze, play, finalize, loadVoice, rescue, notifyFamily, ring, prompt }
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test.each(['te-IN', 'en-IN', 'hi-IN'] as const)(
  'routes the selected %s warning to the matching voice and reports browser playback state', async (language) => {
    const { guardian, analyze, finalize, streams } = setup({ realWarningPlayer: true })
    class TestUtterance {
      lang = ''
      onstart?: () => void
      onend?: () => void
      onerror?: () => void
      constructor(readonly text: string) {}
    }
    const speak = vi.fn<(utterance: TestUtterance) => void>()
    const audio = vi.fn()
    const synthesis = { getVoices: () => [{ lang: language }], speak, cancel: vi.fn() }
    vi.stubGlobal('window', { speechSynthesis: synthesis })
    vi.stubGlobal('SpeechSynthesisUtterance', TestUtterance)
    vi.stubGlobal('Audio', audio)
    analyze.mockResolvedValue({ ...result('SPOKEN_WARNING', 50), evidence_fragment_ids: [1] })
    guardian.start(language)
    finalize('If you disconnect this call, you will be arrested.')
    await vi.advanceTimersByTimeAsync(0)
    expect(guardian.state).toMatchObject({ risk: 'WARNING', warningPlaying: false, warningFailed: false })
    expect(speak).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ text: guidance[language].warning, lang: language }))
    const utterance = speak.mock.calls[0][0]
    utterance.onstart?.()
    expect(guardian.state.warningPlaying).toBe(true)
    utterance.onend?.()
    await vi.advanceTimersByTimeAsync(350)
    expect(guardian.state).toMatchObject({ warningPlaying: false, warningFailed: false })
    expect(streams).toHaveLength(2)
    expect(audio).not.toHaveBeenCalled()
    guardian.stop()
  },
)

test('starts the selected microphone once, shows interim text, and clears state on stop', async () => {
  const { guardian, streams, provider, analyze, finalize } = setup()
  guardian.start('hi-IN')
  guardian.start('hi-IN')
  expect(provider.createSession).toHaveBeenCalledExactlyOnceWith('hi-IN', expect.any(Function))
  expect(streams[0].start).toHaveBeenCalledOnce()
  streams[0].emit({ type: 'listening' })
  streams[0].emit({ type: 'microphone-active' })
  finalize('', 'नमस्ते')
  expect(guardian.state).toMatchObject({ recognition: 'LISTENING', microphoneActive: true, interim: 'नमस्ते' })
  expect(analyze).not.toHaveBeenCalled()
  finalize('नमस्ते, हम कल मिलेंगे।')
  expect(analyze).toHaveBeenCalledTimes(1)
  guardian.stop()
  expect(streams[0].abort).toHaveBeenCalledOnce()
  expect(analyze.mock.calls[0][2].aborted).toBe(true)
  streams[0].emit({ type: 'listening' })
  await vi.advanceTimersByTimeAsync(0)
  expect(guardian.state).toMatchObject({ recognition: 'STOPPED', result: null, transcript: '', interim: '' })
})

test('suppresses repeated finalized content and ignores late results for older text', async () => {
  const { guardian, analyze, finalize, play } = setup()
  let completeOld!: (value: AnalysisResult) => void
  analyze.mockImplementationOnce(() => new Promise((resolve) => { completeOld = resolve }))
  guardian.start('en-IN')
  finalize('Please send the OTP.')
  finalize('Please send the OTP.', 'please')
  finalize('Please send the OTP. Please send the OTP.')
  finalize('Please send the OTP. Please send the OTP. We will meet tomorrow.')
  await vi.advanceTimersByTimeAsync(2_999)
  expect(analyze).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(1)
  expect(analyze).toHaveBeenCalledTimes(2)
  expect(analyze.mock.calls[1][0]).toEqual([
    expect.objectContaining({ id: 1, text: 'Please send the OTP.' }),
    expect.objectContaining({ id: 2, text: 'We will meet tomorrow.' }),
  ])
  expect(analyze.mock.calls[0][2].aborted).toBe(true)
  await vi.advanceTimersByTimeAsync(0)
  completeOld(result('FAMILY_RESCUE', 100))
  await vi.advanceTimersByTimeAsync(0)
  expect(guardian.state).toMatchObject({ risk: 'LISTENING', result: { risk_score: 0 } })
  expect(play).not.toHaveBeenCalled()
})

test('expires old text and keeps the transcript bounded across microphone restarts', () => {
  const window = new TranscriptWindow()
  expect(window.append('I am calling from the police.', 0)).toEqual([
    { id: 1, text: 'I am calling from the police.', finalized_at_ms: 0 },
  ])
  expect(window.append('I am calling from the police. We will meet tomorrow.', 46_000)).toEqual([
    { id: 2, text: 'We will meet tomorrow.', finalized_at_ms: 46_000 },
  ])
  window.startStream()
  expect(window.append('WE WILL MEET TOMORROW!', 47_000)).toBeUndefined()
  expect(window.append('WE WILL MEET TOMORROW! ' + 'x'.repeat(1_700), 48_000)?.[0].text.length).toBe(1_600)
})

test('leaves recognition active through API errors and analyzes the next update', async () => {
  const { guardian, streams, analyze, finalize } = setup()
  analyze.mockRejectedValueOnce(new Error('offline')).mockImplementationOnce(() => new Promise(() => {}))
  guardian.start('te-IN')
  streams[0].emit({ type: 'listening' })
  finalize('మనం రేపు కలుద్దాం.')
  await vi.advanceTimersByTimeAsync(0)
  expect(guardian.state).toMatchObject({ recognition: 'LISTENING', analysis: 'UNAVAILABLE' })
  await vi.advanceTimersByTimeAsync(3_000)
  finalize('మనం రేపు కలుద్దాం. నేను వస్తాను.')
  await vi.advanceTimersByTimeAsync(5_000)
  finalize('మనం రేపు కలుద్దాం. నేను వస్తాను.', 'కుటుంబంతో')
  await vi.advanceTimersByTimeAsync(3_000)
  expect(analyze.mock.calls[1][2].aborted).toBe(true)
  expect(guardian.state).toMatchObject({ recognition: 'LISTENING', analysis: 'UNAVAILABLE' })
  finalize('మనం రేపు కలుద్దాం. నేను వస్తాను. కుటుంబంతో వస్తాను.')
  await vi.advanceTimersByTimeAsync(0)
  expect(guardian.state).toMatchObject({ recognition: 'LISTENING', analysis: 'READY' })
})

test.each(['not-allowed', 'aborted'])('allows restarting after recognition error %s', (code) => {
  const { guardian, streams } = setup()
  guardian.start('te-IN')
  streams[0].emit({ type: 'error', code })
  expect(guardian.state).toMatchObject({ recognition: 'ERROR', recognitionError: code, transcript: '' })
  guardian.start('te-IN')
  expect(streams).toHaveLength(2)
  streams[1].emit({ type: 'ended' })
  expect(guardian.state.recognition).toBe('ENDED')
})

test('uses backend actions, holds de-escalation and respects the cooldown', () => {
  const risk = new RiskMonitor()
  expect(risk.assess('SHOW_CAUTION', 0)).toBe(false)
  expect(risk.state).toBe('CAUTION')
  expect(risk.assess('SPOKEN_WARNING', 1)).toBe(true)
  risk.warningStarted(1)
  expect(risk.assess('FAMILY_RESCUE', 2)).toBe(false)
  expect(risk.state).toBe('CRITICAL')
  expect(risk.assess('CONTINUE_LISTENING', 3)).toBe(false)
  expect(risk.state).toBe('CRITICAL')
  risk.assess('CONTINUE_LISTENING', 3 + recoveryMs)
  expect(risk.state).toBe('LISTENING')
  expect(risk.assess('SPOKEN_WARNING', 4 + recoveryMs)).toBe(true)
  expect(risk.canPlayWarning(4 + recoveryMs)).toBe(false)
  expect(risk.state).toBe('WARNING')
  expect(risk.assess('SPOKEN_WARNING', 1 + warningCooldownMs)).toBe(false)
  expect(risk.canPlayWarning(1 + warningCooldownMs)).toBe(true)
  risk.assess('CONTINUE_LISTENING', 2 + warningCooldownMs)
  risk.assess('CONTINUE_LISTENING', 2 + warningCooldownMs + recoveryMs)
  expect(risk.assess('FAMILY_RESCUE', 3 + warningCooldownMs + recoveryMs)).toBe(true)
})

test('genuine results stay silent and identical high-risk results play once unless manually repeated', async () => {
  const { guardian, streams, analyze, finalize, play } = setup()
  analyze.mockResolvedValueOnce(result('CONTINUE_LISTENING'))
    .mockResolvedValue({ ...result('FAMILY_RESCUE', 86), evidence_fragment_ids: [2] })
  guardian.start('en-IN')
  finalize('My son works in the police department.')
  await vi.advanceTimersByTimeAsync(0)
  guardian.repeatWarning()
  expect(play).not.toHaveBeenCalled()
  finalize('My son works in the police department. Transfer money to a safe account.')
  await vi.advanceTimersByTimeAsync(0)
  expect(guardian.state).toMatchObject({ risk: 'CRITICAL', result: { risk_score: 86, evidence: ['test evidence'] } })
  expect(streams[0].abort).toHaveBeenCalledOnce()
  expect(play).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(350)
  expect(streams[1].start).toHaveBeenCalledOnce()
  finalize('Transfer money to a safe account.')
  expect(analyze).toHaveBeenCalledTimes(2)
  finalize('Transfer money to a safe account. Do not hang up.')
  await vi.advanceTimersByTimeAsync(0)
  expect(analyze).toHaveBeenCalledTimes(3)
  expect(play).toHaveBeenCalledTimes(1)
  guardian.repeatWarning()
  expect(play).toHaveBeenCalledTimes(2)
  guardian.discard()
  expect(play.mock.calls[1][0].aborted).toBe(true)
  await vi.advanceTimersByTimeAsync(350)
  expect(streams).toHaveLength(2)
})

test.each([
  ['CONTINUE_LISTENING', null],
  ['SHOW_CAUTION', 'caution'],
  ['SPOKEN_WARNING', 'warning'],
] as const)('deliberate stop after %s retains only the recovery tier and recognized category', async (action, level) => {
  const { guardian, analyze, finalize, notifyFamily, streams } = setup()
  const transcript = level ? 'Send me your OTP for verification.' : 'Good morning, how are you?'
  analyze.mockResolvedValue({
    ...result(action, level === 'caution' ? 30 : level === 'warning' ? 50 : 0),
    evidence_fragment_ids: level ? [1] : [], evidence: level ? ['Send me your OTP'] : [],
    normalized_transcript: transcript,
    detected_signals: level ? [{ category: 'credential_theft', evidence: transcript, severity: 'medium',
      start: 0, end: transcript.length, match_quality: 'direct', explanation: 'secret 456789' }] : [],
  })
  const write = vi.fn()
  const network = vi.fn()
  vi.stubGlobal('localStorage', { setItem: write })
  vi.stubGlobal('indexedDB', { open: write })
  vi.stubGlobal('fetch', network)
  guardian.start('en-IN')
  finalize(transcript)
  await vi.advanceTimersByTimeAsync(0)
  const alerts = notifyFamily.mock.calls.length
  guardian.stop()
  expect(guardian.state).toMatchObject({ recognition: 'STOPPED', transcript: '', interim: '', result: null,
    recovery: level ? { level, reasons: ['credential_theft'] } : null })
  const stopped = guardian.state
  streams[0].emit({ type: 'ended' })
  guardian.stop()
  expect(guardian.state).toBe(stopped)
  expect(JSON.stringify(guardian.state)).not.toContain('456789')
  expect(notifyFamily).toHaveBeenCalledTimes(alerts + (level === 'warning' ? 1 : 0))
  if (level === 'warning') expect(notifyFamily.mock.lastCall?.[0]).toEqual({
    ...notifyFamily.mock.calls[0][0], completed: true,
  })
  expect(write).not.toHaveBeenCalled()
  expect(network).not.toHaveBeenCalled()
  guardian.dismissRecovery()
  guardian.stop()
  expect(guardian.state.recovery).toBeNull()
})

test.each(['error', 'ended'] as const)('recognition %s clears a previous suspicious outcome without a post-stop summary', async (type) => {
  const { guardian, analyze, finalize, streams } = setup()
  analyze.mockResolvedValue({ ...result('SHOW_CAUTION'), evidence_fragment_ids: [1] })
  guardian.start('te-IN')
  finalize('మీ ఓటీపీ చెప్పండి.')
  await vi.advanceTimersByTimeAsync(0)
  streams[0].emit(type === 'error' ? { type, code: 'network' } : { type })
  guardian.stop()
  expect(guardian.state).toMatchObject({
    recognition: type === 'error' ? 'ERROR' : 'ENDED', recovery: null, result: null, transcript: '',
  })
})

test('answer stops the ringtone, and Stop cancels the family clip and opens recovery', async () => {
  const { guardian, analyze, finalize, rescue, streams, notifyFamily, ring } = setup()
  analyze.mockResolvedValue({ ...result('FAMILY_RESCUE', 75), evidence_fragment_ids: [1] })
  let endPlayback!: () => void
  rescue.mockImplementation(() => new Promise<void>((resolve) => { endPlayback = resolve }))
  guardian.start('en-IN')
  finalize('Do not tell anyone do not disconnect the call transfer the money to a safe account immediately')
  await vi.advanceTimersByTimeAsync(9_999)
  expect(ring).not.toHaveBeenCalled()
  expect(rescue).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(ring).toHaveBeenCalledOnce()
  expect(rescue).not.toHaveBeenCalled()
  guardian.answerRescue()
  expect(ring.mock.calls[0][0].aborted).toBe(true)
  const signal = rescue.mock.calls[0][1]
  guardian.stop()
  expect(signal.aborted).toBe(true)
  expect(guardian.state).toMatchObject({ recognition: 'STOPPED', rescue: null,
    recovery: { level: 'critical' }, result: null, transcript: '' })
  endPlayback()
  await vi.advanceTimersByTimeAsync(350)
  expect(guardian.state.rescue).toBeNull()
  expect(streams).toHaveLength(2)
  expect(notifyFamily.mock.calls.map(([notice]) => notice.state)).toEqual(['critical', 'rescue', 'rescue'])
  expect(notifyFamily.mock.calls[2][0]).toEqual({ ...notifyFamily.mock.calls[1][0], completed: true })
  guardian.dismissRescue()
  expect(guardian.state.rescue).toBeNull()
  expect(guardian.state.recovery?.level).toBe('critical')
  guardian.discard()
  expect(guardian.state.recovery).toBeNull()
})

test('blocked playback keeps the visual warning and restarts recognition', async () => {
  const { guardian, streams, analyze, finalize, play } = setup()
  analyze.mockResolvedValue({ ...result('SPOKEN_WARNING', 58), evidence_fragment_ids: [1] })
  play.mockRejectedValue(new Error('Playback blocked'))
  guardian.start('te-IN')
  finalize('OTP చెప్పండి. Transfer money now.')
  await vi.advanceTimersByTimeAsync(350)
  expect(guardian.state).toMatchObject({ risk: 'WARNING', warningFailed: true })
  expect(streams).toHaveLength(2)
})

test('sends original finalized fragments with their own timestamps and holds only live evidence', async () => {
  const { guardian, streams, analyze, play } = setup()
  const at = Date.now()
  const caution = { ...result('SHOW_CAUTION', 30), evidence_fragment_ids: [1] }
  analyze.mockResolvedValueOnce(caution).mockResolvedValueOnce(caution)
  guardian.start('en-IN')
  const emit = (...segments: string[]) => streams[0].emit({
    type: 'transcript', final: segments.join(' '), interim: '', finalSegments: segments,
  })
  emit(' Send me your OTP. ')
  await vi.advanceTimersByTimeAsync(4_000)
  expect(guardian.state.risk).toBe('CAUTION')
  emit(' Send me your OTP. ', 'Good morning.')
  emit(' Send me your OTP. ', 'Good morning.')
  await vi.advanceTimersByTimeAsync(0)
  expect(analyze).toHaveBeenCalledTimes(2)
  expect(analyze.mock.calls[1][0]).toEqual([
    { id: 1, text: ' Send me your OTP. ', finalized_at_ms: at },
    { id: 2, text: 'Good morning.', finalized_at_ms: at + 4_000 },
  ])
  await vi.advanceTimersByTimeAsync(windowMs - 4_000)
  expect(analyze.mock.calls[2][0]).toEqual([
    { id: 2, text: 'Good morning.', finalized_at_ms: at + 4_000 },
  ])
  expect(guardian.state).toMatchObject({ recognition: 'STARTING', risk: 'LISTENING', transcript: 'Good morning.' })
  expect(play).not.toHaveBeenCalled()
})

test('expiry-only reanalysis cannot play a new warning and stop cancels expiry work', async () => {
  const { guardian, analyze, finalize, play } = setup()
  analyze.mockResolvedValueOnce(result('CONTINUE_LISTENING'))
    .mockResolvedValueOnce(result('CONTINUE_LISTENING'))
    .mockResolvedValueOnce({ ...result('SPOKEN_WARNING', 50), evidence_fragment_ids: [2] })
  guardian.start('en-IN')
  finalize('First phrase.')
  await vi.advanceTimersByTimeAsync(5_000)
  finalize('First phrase. Another phrase.')
  await vi.advanceTimersByTimeAsync(windowMs - 5_000)
  expect(analyze).toHaveBeenCalledTimes(3)
  expect(play).not.toHaveBeenCalled()
  guardian.stop()
  await vi.advanceTimersByTimeAsync(windowMs)
  expect(analyze).toHaveBeenCalledTimes(3)
})

test('related evidence can raise the visual state and an independent episode can speak after cooldown', () => {
  const risk = new RiskMonitor()
  expect(risk.assess('SPOKEN_WARNING', 0, [1])).toBe(true)
  risk.warningStarted(0)
  expect(risk.assess('FAMILY_RESCUE', 3_000, [1, 2])).toBe(false)
  expect(risk.state).toBe('CRITICAL')
  expect(risk.assess('FAMILY_RESCUE', warningCooldownMs, [3], false)).toBe(false)
  expect(risk.assess('FAMILY_RESCUE', warningCooldownMs + 1, [4])).toBe(true)
})

test('a fresh independent threat warns after the first episode expires', async () => {
  const { guardian, analyze, finalize, play } = setup()
  analyze.mockResolvedValueOnce({ ...result('SPOKEN_WARNING', 50), evidence_fragment_ids: [1] })
    .mockResolvedValueOnce({ ...result('FAMILY_RESCUE', 75), evidence_fragment_ids: [1, 2] })
    .mockResolvedValueOnce(result('CONTINUE_LISTENING'))
    .mockResolvedValueOnce({ ...result('SPOKEN_WARNING', 50), evidence_fragment_ids: [3] })
  guardian.start('en-IN')
  finalize('You are under arrest.')
  await vi.advanceTimersByTimeAsync(350)
  expect(guardian.state.risk).toBe('WARNING')
  finalize('Transfer your money to the safe account.')
  await vi.advanceTimersByTimeAsync(0)
  expect(guardian.state.risk).toBe('CRITICAL')
  expect(guardian.state.rescue?.incoming).toBe(true)
  guardian.answerRescue()
  expect(play).toHaveBeenCalledTimes(2)
  guardian.dismissRescue()
  await vi.advanceTimersByTimeAsync(warningCooldownMs)
  expect(guardian.state.risk).toBe('LISTENING')
  finalize('Transfer your money to the safe account. If you disconnect, you will be arrested.')
  await vi.advanceTimersByTimeAsync(0)
  expect(guardian.state.risk).toBe('WARNING')
  expect(play).toHaveBeenCalledTimes(3)
})

test('publishes distinct warning episodes during the audio cooldown without repeating an episode', async () => {
  const { guardian, analyze, finalize, play, notifyFamily } = setup()
  const warning = result('SPOKEN_WARNING', 50)
  analyze.mockResolvedValueOnce({ ...warning, evidence_fragment_ids: [1] })
    .mockResolvedValueOnce({ ...warning, evidence_fragment_ids: [2] })
    .mockResolvedValueOnce({ ...warning, evidence_fragment_ids: [2, 3] })
    .mockResolvedValueOnce({ ...warning, evidence_fragment_ids: [1, 4] })
  guardian.start('en-IN')
  finalize('If you disconnect, you will be arrested.')
  await vi.advanceTimersByTimeAsync(350)
  finalize('Your parcel contains illegal items. You will be arrested.')
  await vi.advanceTimersByTimeAsync(0)
  finalize('Your parcel contains illegal items. You will be arrested. The arrest warrant is ready.')
  await vi.advanceTimersByTimeAsync(0)
  finalize('Your parcel contains illegal items. You will be arrested. The arrest warrant is ready. Do not disconnect.')
  await vi.advanceTimersByTimeAsync(0)
  expect(play).toHaveBeenCalledOnce()
  expect(notifyFamily).toHaveBeenCalledTimes(2)
  const [first, second] = notifyFamily.mock.calls.map(([notice]) => notice)
  expect(first.state).toBe('warning')
  expect(second.state).toBe('warning')
  expect(second.id).not.toBe(first.id)
  guardian.stop()
})

test('manual help works without monitoring and exposes a saved name and caption', async () => {
  const { guardian, loadVoice, rescue, streams } = setup()
  const voice = { displayName: 'అబ్బాయి', message: 'అమ్మా, భయపడకు.', audio: new Blob(['voice']) }
  loadVoice.mockResolvedValue(voice)
  guardian.requestRescue()
  guardian.requestRescue()
  await vi.advanceTimersByTimeAsync(0)
  expect(guardian.state).toMatchObject({ recognition: 'IDLE', rescue: { displayName: voice.displayName, message: voice.message } })
  expect(rescue).toHaveBeenCalledExactlyOnceWith(voice, expect.any(AbortSignal), expect.any(Function), true)
  guardian.repeatRescue()
  await vi.advanceTimersByTimeAsync(0)
  expect(rescue.mock.calls[1][3]).toBe(false)
  guardian.dismissRescue()
  expect(guardian.state.rescue).toBeNull()
  expect(streams).toHaveLength(0)
})

test('a Telugu genuine-call command mutes for one minute while serious alerts remain categorized', async () => {
  const { guardian, streams, analyze, play, notifyFamily, ring } = setup()
  analyze.mockResolvedValue({ ...result('FAMILY_RESCUE', 75), evidence_fragment_ids: [1] })
  guardian.start('te-IN')
  const event = (parts: string[]) => ({ type: 'transcript' as const, final: parts.join(' '), interim: '', finalSegments: parts })
  streams[0].emit(event(['కాదు.']))
  expect(guardian.state.muted).toBe(true)
  expect(analyze).not.toHaveBeenCalled()
  const threat = 'If you disconnect the call, you will be arrested.'
  await vi.advanceTimersByTimeAsync(1000)
  streams[0].emit(event(['కాదు.', threat]))
  await vi.advanceTimersByTimeAsync(59_000)
  expect(guardian.state.muted).toBe(false)
  expect(analyze.mock.calls[0][0]).toEqual([expect.objectContaining({ text: threat })])
  expect(notifyFamily).toHaveBeenCalledExactlyOnceWith({ id: expect.any(String), state: 'critical', category: 'other' })
  expect(play).not.toHaveBeenCalled()
  expect(ring).not.toHaveBeenCalled()
})

test('tapping genuine call cancels a ringing local rescue', async () => {
  const { guardian, analyze, finalize, ring } = setup()
  analyze.mockResolvedValue({ ...result('FAMILY_RESCUE', 75), evidence_fragment_ids: [1] })
  guardian.start('te-IN')
  finalize('Transfer money to a safe account or you will be arrested.')
  await vi.advanceTimersByTimeAsync(10_000)
  expect(guardian.state.rescue?.incoming).toBe(true)
  guardian.muteWarnings()
  expect(ring.mock.calls[0][0].aborted).toBe(true)
  expect(guardian.state).toMatchObject({ muted: true, rescue: null })
})

test('six seconds of silence prompts once and a second low-confidence result stops monitoring', async () => {
  const { guardian, streams, analyze, prompt } = setup()
  guardian.start('te-IN')
  streams[0].emit({ type: 'listening' })
  await vi.advanceTimersByTimeAsync(5_999)
  expect(prompt).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(prompt).toHaveBeenCalledOnce()
  expect(streams[0].abort).toHaveBeenCalledOnce()
  await vi.advanceTimersByTimeAsync(350)
  streams[1].emit({ type: 'listening' })
  streams[1].emit({ type: 'transcript', final: 'కాదు', interim: '', finalSegments: ['కాదు'], finalConfidences: [0.4] })
  expect(guardian.state).toMatchObject({ recognition: 'ERROR', recognitionError: 'hearing-failed', transcript: '', muted: false })
  expect(streams[1].abort).toHaveBeenCalledOnce()
  expect(analyze).not.toHaveBeenCalled()
})

test.each([
  ['नमस्ते, आप कल कितने बजे आएँगे?', 'hi-IN'],
  ['What time will you come home tomorrow?', 'en-IN'],
] as const)('uses the dominant script for one recognition window, then returns to Telugu', async (text, locale) => {
  const { guardian, provider, streams, finalize } = setup()
  guardian.start('te-IN')
  streams[0].emit({ type: 'listening' })
  finalize(text)
  expect(provider.createSession).toHaveBeenLastCalledWith(locale, expect.any(Function))
  expect(guardian.state.recognitionLanguage).toBe(locale)
  await vi.advanceTimersByTimeAsync(windowMs)
  expect(provider.createSession).toHaveBeenLastCalledWith('te-IN', expect.any(Function))
  expect(guardian.state.transcript).toBe('')
  guardian.stop()
})

test('an urgent keyword sends finalized speech immediately, and the analyzer still decides whether to warn', async () => {
  const { guardian, analyze, finalize, play } = setup()
  guardian.start('te-IN')
  finalize('శుభోదయం.')
  await vi.advanceTimersByTimeAsync(200)
  finalize('శుభోదయం. మా అబ్బాయి పోలీసు విభాగంలో పని చేస్తాడు.')
  expect(analyze).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(0)
  expect(play).not.toHaveBeenCalled()
})

test.each(['en-IN', 'hi-IN'] as const)('manual help displays the %s fallback and keeps the stored recording when present', async (language) => {
  const { guardian, loadVoice, rescue } = setup()
  guardian.requestRescue(language)
  await vi.advanceTimersByTimeAsync(0)
  expect(guardian.state.rescue?.message).toBe(guidance[language].fallback)
  guardian.dismissRescue()
  const voice = { displayName: 'Family', message: 'అమ్మా, ఫోన్ పెట్టేయి.', audio: new Blob(['voice']) }
  loadVoice.mockResolvedValueOnce(voice)
  guardian.requestRescue(language)
  await vi.advanceTimersByTimeAsync(0)
  expect(guardian.state.rescue?.message).toBe(voice.message)
  expect(rescue).toHaveBeenLastCalledWith(voice, expect.any(AbortSignal), expect.any(Function), true)
})

test('critical rescue opens once per episode and a benign result never opens rescue', async () => {
  const { guardian, analyze, finalize, rescue, ring } = setup()
  const critical = { ...result('FAMILY_RESCUE', 86), evidence_fragment_ids: [2] }
  analyze.mockResolvedValueOnce(result('CONTINUE_LISTENING')).mockResolvedValue(critical)
  guardian.start('en-IN')
  finalize('My daughter is calling me.')
  await vi.advanceTimersByTimeAsync(0)
  expect(guardian.state.rescue).toBeNull()
  expect(rescue).not.toHaveBeenCalled()
  finalize('My daughter is calling me. Transfer money to the safe account or you will be arrested.')
  await vi.advanceTimersByTimeAsync(10_000)
  expect(ring).toHaveBeenCalledOnce()
  expect(rescue).not.toHaveBeenCalled()
  guardian.answerRescue()
  expect(rescue).toHaveBeenCalledOnce()
  expect(rescue.mock.calls[0][0]).toBeNull()
  expect(guardian.state.rescue).toMatchObject({ displayName: null, loading: false })
  guardian.dismissRescue()
  finalize('Do not hang up.')
  await vi.advanceTimersByTimeAsync(10_000)
  expect(guardian.state.rescue).toBeNull()
  expect(rescue).toHaveBeenCalledOnce()
})

test('manual rescue takes over a warning and dismissal resumes without audio overlap', async () => {
  const { guardian, analyze, finalize, rescue, play, streams } = setup()
  analyze.mockResolvedValue({ ...result('SPOKEN_WARNING', 50), evidence_fragment_ids: [1] })
  play.mockImplementation((_signal, onPlaying) => {
    onPlaying?.(true)
    return new Promise(() => {})
  })
  guardian.start('en-IN')
  finalize('You are under arrest.')
  await vi.advanceTimersByTimeAsync(0)
  const warningSignal = play.mock.calls[0][0]
  expect(guardian.state.warningPlaying).toBe(true)
  guardian.requestRescue()
  expect(warningSignal.aborted).toBe(true)
  await vi.advanceTimersByTimeAsync(0)
  expect(guardian.state).toMatchObject({ recognition: 'PAUSED', warningPlaying: false, rescue: { playing: true } })
  guardian.repeatRescue()
  expect(rescue).toHaveBeenCalledOnce()
  guardian.dismissRescue()
  expect(rescue.mock.calls[0][1].aborted).toBe(true)
  await vi.advanceTimersByTimeAsync(350)
  expect(guardian.state).toMatchObject({ recognition: 'STARTING', rescue: null })
  expect(streams).toHaveLength(2)
})
