import { requestAnalysis, type AnalysisResult, type TranscriptFragment } from '../speech/analysisApi'
import { alertId, type AlertNotice, type AlertState, type Threat } from '../alerts/familyLink'
import { readFamilyVoice, type FamilyVoice } from '../family/familyVoiceStore'
import { playFamilyRescue, playIncomingRescue } from '../family/rescueAudio'
import { rememberRecovery, type RecoverySummary } from '../recovery/summary'
import type { SpeechEvent, SpeechLanguage, SpeechProvider, SpeechSession } from '../speech/provider'
import { acquireMicrophone } from '../speech/microphoneLease'
import { isHighRisk, RiskMonitor, type RiskState } from './riskState'
import { TranscriptWindow, windowMs } from './transcriptWindow'
import { guidance } from './guidance'
import { hearingPrompt, playGuidance, playTeluguMessage, playTeluguWarning } from './warningAudio'

type RecognitionState = 'IDLE' | 'STARTING' | 'LISTENING' | 'PAUSED' | 'STOPPED' | 'ENDED' | 'ERROR'
type AnalysisState = 'IDLE' | 'PENDING' | 'READY' | 'UNAVAILABLE'
const analysisCadenceMs = 3_000
const urgentTerms = /arrest|police|\bcbi\b|\botp\b|\bpin\b|transfer|safe account|\bkyc\b|hang up|disconnect|parcel|అరెస్ట్|పోలీసు|ఓటీపీ|పిన్|ఖాతా|गिर[फ़फ]्तार|ओटीपी|पुलिस|खात[ाे]|कॉल काट/iu

export type RescueState = {
  displayName: string | null
  message: string
  loading: boolean
  playing: boolean
  failed: boolean
  incoming: boolean
}

export type GuardianState = {
  recognition: RecognitionState
  recognitionLanguage: SpeechLanguage
  microphoneActive: boolean
  recognitionError: string
  analysis: AnalysisState
  risk: RiskState
  result: AnalysisResult | null
  transcript: string
  interim: string
  warningPlaying: boolean
  warningFailed: boolean
  muted: boolean
  rescue: RescueState | null
  recovery: RecoverySummary | null
}

export const initialGuardianState: GuardianState = {
  recognition: 'IDLE', recognitionLanguage: 'te-IN', microphoneActive: false, recognitionError: '',
  analysis: 'IDLE', risk: 'LISTENING', result: null, transcript: '', interim: '',
  warningPlaying: false, warningFailed: false, muted: false, rescue: null, recovery: null,
}

export function isMonitoring(status: RecognitionState) {
  return status === 'STARTING' || status === 'LISTENING' || status === 'PAUSED'
}

function genuineCommand(text: string) {
  return text.normalize('NFKC').trim().replace(/[.!?।]+$/u, '') === 'కాదు'
}

function lowConfidence(confidence: number | undefined) {
  return confidence !== undefined && confidence < 0.5
}

function dominantRecognitionLanguage(text: string): SpeechLanguage | undefined {
  const letters = text.match(/\p{L}/gu) ?? []
  if (letters.length < 12) return
  if (letters.filter((letter) => /\p{Script=Devanagari}/u.test(letter)).length > letters.length / 2) return 'hi-IN'
  if (letters.filter((letter) => /\p{Script=Latin}/u.test(letter)).length > letters.length / 2) return 'en-IN'
}

export class GuardianSession {
  state = initialGuardianState
  private language: SpeechLanguage = 'te-IN'
  private recognitionLanguage: SpeechLanguage = 'te-IN'
  private languageTimer?: ReturnType<typeof setTimeout>
  private recognition?: SpeechSession
  private microphoneLease?: AbortController
  private window = new TranscriptWindow()
  private risk = new RiskMonitor()
  private evaluatedThrough = 0
  private lastAnalysisAt = -Infinity
  private analysisTimer?: ReturnType<typeof setTimeout>
  private queuedFresh = false
  private expiryTimer?: ReturnType<typeof setTimeout>
  private request?: { controller: AbortController; timeout: ReturnType<typeof setTimeout> }
  private playback?: AbortController
  private resumeTimer?: ReturnType<typeof setTimeout>
  private familyVoice: FamilyVoice | null = null
  private sessionRecovery: RecoverySummary | null = null
  private lastFamilyNotice: AlertNotice | null = null
  private rescueTimer?: ReturnType<typeof setTimeout>
  private muteTimer?: ReturnType<typeof setTimeout>
  private hearingTimer?: ReturnType<typeof setTimeout>
  private hearingFailures = 0
  private finalSegmentCount = 0
  private rescueShown = false
  private notices: { id: string; evidence: number[]; state: AlertState }[] = []

  constructor(
    private provider: SpeechProvider,
    private onChange: (state: GuardianState) => void,
    private analyze = requestAnalysis,
    private playWarning: typeof playTeluguWarning = (signal, onPlaying) => this.language === 'te-IN'
      ? playTeluguWarning(signal, onPlaying)
      : playGuidance(this.language, guidance[this.language].warning, signal, undefined, undefined, onPlaying),
    private loadVoice = readFamilyVoice,
    private playRescue: typeof playFamilyRescue = (voice, signal, fallback, ring) => playFamilyRescue(
      voice, signal, fallback, ring, this.language === 'te-IN' ? undefined
        : () => playGuidance(this.language, guidance[this.language].fallback, signal),
    ),
    private notifyFamily: (notice: AlertNotice) => void = () => {},
    private ring = playIncomingRescue,
    private promptHearing = (signal: AbortSignal) =>
      playTeluguMessage(hearingPrompt, '/audio/telugu-hearing-prompt.wav', signal, 10_000),
  ) {}

  start(language: SpeechLanguage) {
    if (isMonitoring(this.state.recognition) || this.provider.unavailableReason || this.state.rescue) return
    this.language = language
    this.recognitionLanguage = language
    const lease = new AbortController()
    this.microphoneLease = lease
    const pending = acquireMicrophone(lease.signal)
    this.update({ recovery: null, recognition: 'STARTING', recognitionError: '' })
    if (!pending) this.openMicrophone()
    else void pending.then(() => {
      if (!lease.signal.aborted) this.openMicrophone()
    }, () => {
      if (!lease.signal.aborted) this.finish('ERROR', 'microphone-busy')
    })
  }

  stop() {
    if (!isMonitoring(this.state.recognition)) return
    const recovery = this.sessionRecovery
    const lastAlert = this.lastFamilyNotice
    this.release()
    this.update({ ...initialGuardianState, recognition: 'STOPPED', recovery })
    if (lastAlert) {
      try { this.notifyFamily({ ...lastAlert, completed: true }) }
      catch { /* Local monitoring stays off even when delivery fails. */ }
    }
  }

  discard() {
    this.finish('STOPPED')
  }

  dismissRecovery() {
    this.update({ recovery: null })
  }

  dispose() {
    this.release()
    this.state = initialGuardianState
  }

  repeatWarning() {
    if (this.state.rescue || this.state.muted) return
    if (Date.now() >= (this.window.nextExpiry() ?? Infinity)) {
      this.expire()
      return
    }
    if (isHighRisk(this.state.risk)) void this.announce()
  }

  muteWarnings() {
    if (!isMonitoring(this.state.recognition)) return
    clearTimeout(this.muteTimer)
    this.clearRescueTimer()
    if (this.state.rescue?.incoming) this.dismissRescue()
    else if (!this.state.rescue && this.playback) {
      this.cancelPlayback()
      this.resumeAfterPlayback()
    }
    this.update({ muted: true, warningPlaying: false, warningFailed: false })
    this.muteTimer = setTimeout(() => this.update({ muted: false }), 60_000)
  }

  requestRescue(language = this.language) {
    if (this.state.rescue) return
    if (!isMonitoring(this.state.recognition)) this.language = language
    const result = this.state.result
    if (isHighRisk(this.state.risk) && result &&
        Date.now() < (this.window.nextExpiry() ?? 0)) {
      const ids = result.evidence_fragment_ids ?? []
      if (ids.length) this.reportEpisode(ids, result, 'rescue')
      this.rescueShown = true
      this.clearRescueTimer()
    }
    this.openRescue(false)
  }

  repeatRescue() {
    if (!this.state.rescue || this.state.rescue.incoming || this.state.rescue.loading || this.state.rescue.playing) return
    void this.runRescue(false)
  }

  answerRescue() {
    if (!this.state.rescue?.incoming || this.state.rescue.loading) return
    this.updateRescue({ incoming: false, failed: false })
    void this.runRescue(false)
  }

  dismissRescue() {
    if (!this.state.rescue) return
    this.cancelPlayback()
    this.familyVoice = null
    this.update({ rescue: null })
    this.resumeAfterPlayback()
  }

  private update(patch: Partial<GuardianState>) {
    this.state = { ...this.state, ...patch }
    this.onChange(this.state)
  }

  private openMicrophone() {
    this.window.startStream()
    this.finalSegmentCount = 0
    this.update({ recognition: 'STARTING', recognitionLanguage: this.recognitionLanguage,
      recognitionError: this.hearingFailures ? 'hearing-retry' : '', microphoneActive: false, interim: '' })
    try {
      const session = this.provider.createSession(this.recognitionLanguage, (event) => {
        if (this.recognition === session) this.receive(event)
      })
      this.recognition = session
      session.start()
    } catch {
      this.finish('ERROR', 'start-failed')
    }
  }

  private receive(event: SpeechEvent) {
    switch (event.type) {
      case 'listening':
        this.update({ recognition: 'LISTENING' })
        this.waitForSpeech()
        break
      case 'microphone-active':
        this.update({ microphoneActive: true })
        break
      case 'microphone-inactive':
        this.update({ microphoneActive: false })
        break
      case 'transcript': {
        const segments = event.finalSegments?.map((part, index) =>
          lowConfidence(event.finalConfidences?.[index]) ? '' : part)
        const fresh = segments ? segments.slice(this.finalSegmentCount) : [event.final]
        const hadLowConfidence = event.finalConfidences?.slice(this.finalSegmentCount).some(lowConfidence)
        if (segments) this.finalSegmentCount = segments.length
        if (fresh.some((part) => part.trim())) {
          this.hearingFailures = 0
          if (this.state.recognitionError === 'hearing-retry') this.update({ recognitionError: '' })
        } else if (hadLowConfidence) {
          void this.handleHearingFailure()
          break
        }
        if (this.state.recognition === 'LISTENING' && (event.interim.trim() || fresh.some((part) => part.trim()))) this.waitForSpeech()
        if (fresh.some(genuineCommand)) this.muteWarnings()
        const latest = this.window.latestId()
        const next = this.window.append(event.final, Date.now(), segments?.map((part) => genuineCommand(part) ? '' : part)
          ?? (genuineCommand(event.final) ? [] : undefined))
        this.update({ interim: event.interim })
        if (next) {
          const added = next.filter((fragment) => fragment.id > latest)
          this.refresh(next, added.length > 0, added.some(({ text }) => urgentTerms.test(text)))
          if (added.length && this.language === 'te-IN' && this.recognitionLanguage === 'te-IN' && this.state.recognition === 'LISTENING') {
            const locale = dominantRecognitionLanguage(added.map(({ text }) => text).join(' '))
            if (locale) {
              this.changeRecognitionLanguage(locale)
              this.languageTimer = setTimeout(() => this.changeRecognitionLanguage('te-IN'), windowMs)
            }
          }
        }
        break
      }
      case 'error':
        if (event.code === 'no-speech' || event.code === 'no-match') void this.handleHearingFailure()
        else this.finish('ERROR', event.code)
        break
      case 'ended':
        this.finish('ENDED')
        break
    }
  }

  private waitForSpeech() {
    clearTimeout(this.hearingTimer)
    this.hearingTimer = setTimeout(() => void this.handleHearingFailure(), 6_000)
  }

  private changeRecognitionLanguage(locale: SpeechLanguage) {
    this.recognitionLanguage = locale
    if (this.state.recognition === 'LISTENING' || this.state.recognition === 'STARTING') {
      this.closeMicrophone()
      this.openMicrophone()
    }
  }

  private async handleHearingFailure() {
    if (++this.hearingFailures >= 2) {
      this.finish('ERROR', 'hearing-failed')
      return
    }
    const controller = this.beginPlayback()
    this.update({ recognitionError: 'hearing-retry' })
    try {
      await this.promptHearing(controller.signal)
    } catch { /* The same guidance remains visible when audio is unavailable. */ }
    finally {
      if (this.playback === controller) this.completePlayback()
    }
  }

  private refresh(fragments: TranscriptFragment[], allowWarning: boolean, urgent = false) {
    clearTimeout(this.expiryTimer)
    const expiry = this.window.nextExpiry()
    if (expiry !== undefined) {
      this.expiryTimer = setTimeout(() => this.expire(), Math.max(0, expiry - Date.now()))
    }
    const liveIds = new Set(fragments.map((fragment) => fragment.id))
    this.notices = this.notices.filter((notice) => notice.evidence.some((id) => liveIds.has(id)))
    const previousEvidence = this.state.result?.evidence_fragment_ids ?? []
    if (previousEvidence.some((id) => !liveIds.has(id)) || !fragments.length) {
      this.clearRescueTimer()
      this.risk.invalidate()
      this.update({ risk: this.risk.state, result: null })
    }
    this.update({ transcript: fragments.map((fragment) => fragment.text).join('\n') })
    if (fragments.length) this.scheduleAnalysis(fragments, allowWarning, urgent)
    else {
      this.clearScheduledAnalysis()
      this.cancelRequest()
      if (this.state.analysis !== 'UNAVAILABLE') this.update({ analysis: 'IDLE' })
    }
  }

  private clearScheduledAnalysis() {
    clearTimeout(this.analysisTimer)
    this.analysisTimer = undefined
    this.queuedFresh = false
  }

  private scheduleAnalysis(fragments: TranscriptFragment[], allowWarning: boolean, urgent: boolean) {
    this.queuedFresh ||= allowWarning
    const now = Date.now()
    const remaining = this.lastAnalysisAt + analysisCadenceMs - now
    if (urgent || remaining <= 0 || !this.queuedFresh) {
      const fresh = this.queuedFresh
      this.clearScheduledAnalysis()
      this.lastAnalysisAt = now
      this.submit(fragments, fresh)
    } else if (this.analysisTimer === undefined) {
      this.analysisTimer = setTimeout(() => this.scheduleAnalysis(this.window.snapshot(), false, false), remaining)
    }
  }

  private expire() {
    this.window.prune(Date.now())
    this.refresh(this.window.snapshot(), false)
  }

  private submit(fragments: TranscriptFragment[], allowWarning: boolean) {
    this.cancelRequest()
    const controller = new AbortController()
    const timeout = setTimeout(() => {
      if (this.request?.controller !== controller) return
      this.cancelRequest()
      this.clearRescueTimer()
      this.update({ analysis: 'UNAVAILABLE' })
    }, 8_000)
    this.request = { controller, timeout }
    if (this.state.analysis !== 'UNAVAILABLE') this.update({ analysis: 'PENDING' })
    void this.analyze(fragments, this.language, controller.signal).then((result) => {
      if (this.request?.controller !== controller) return
      const now = Date.now()
      if (now >= (this.window.nextExpiry() ?? Infinity)) {
        this.expire()
        return
      }
      const ids = result.evidence_fragment_ids ?? []
      const fresh = allowWarning && ids.some((id) => id > this.evaluatedThrough)
      this.evaluatedThrough = Math.max(this.evaluatedThrough, fragments.at(-1)?.id ?? 0)
      const previousRed = this.state.result?.recommended_action === 'SPOKEN_WARNING' ||
        this.state.result?.recommended_action === 'FAMILY_RESCUE'
      const newEpisode = this.risk.assess(result.recommended_action, now, ids, fresh)
      if (fresh) this.sessionRecovery = rememberRecovery(this.sessionRecovery, result)
      this.update({ result, risk: this.risk.state, analysis: 'READY' })
      const critical = result.recommended_action === 'FAMILY_RESCUE'
      if (!critical) this.clearRescueTimer()
      if (newEpisode || !isHighRisk(this.risk.state)) {
        this.rescueShown = false
        this.clearRescueTimer()
      }
      if (fresh && (critical || result.recommended_action === 'SPOKEN_WARNING')) {
        this.reportEpisode(ids, result, critical ? 'critical' : 'warning')
        if (this.state.muted) return
        if (newEpisode && !this.state.rescue && this.risk.canPlayWarning(now)) void this.announce()
        if (previousRed && (critical || result.detected_signals.some(({ category }) =>
          category === 'legal_threat' || category === 'coercion'))) {
          this.triggerRescue()
        }
        if (critical && !this.rescueShown && !this.state.rescue && this.rescueTimer === undefined) {
          this.rescueTimer = setTimeout(() => {
            this.rescueTimer = undefined
            if (this.state.result?.recommended_action === 'FAMILY_RESCUE') this.triggerRescue()
          }, 10_000)
        }
      }
    }).catch(() => {
      if (this.request?.controller === controller) {
        this.clearRescueTimer()
        this.update({ analysis: 'UNAVAILABLE' })
      }
    }).finally(() => {
      clearTimeout(timeout)
      if (this.request?.controller === controller) this.request = undefined
    })
  }

  private clearRescueTimer() {
    clearTimeout(this.rescueTimer)
    this.rescueTimer = undefined
  }

  private triggerRescue() {
    const result = this.state.result
    if (!result || this.rescueShown || this.state.rescue || this.state.muted || !isMonitoring(this.state.recognition) ||
      Date.now() >= (this.window.nextExpiry() ?? 0)) return
    this.rescueShown = true
    this.clearRescueTimer()
    this.reportEpisode(result.evidence_fragment_ids ?? [], result, 'rescue')
    this.openRescue(true)
  }

  private reportEpisode(ids: number[], result: AnalysisResult, state: AlertState) {
    try {
      const index = this.notices.findIndex((notice) => ids.some((id) => notice.evidence.includes(id)))
      const prior = this.notices[index]
      const evidence = prior ? [...new Set([...prior.evidence, ...ids])] : ids
      if (prior && (prior.state === state || prior.state === 'rescue' ||
          (prior.state === 'critical' && state === 'warning'))) {
        prior.evidence = evidence
        return
      }
      const id = prior?.id ?? alertId()
      const notice = { id, state, evidence }
      if (prior) this.notices[index] = notice
      else this.notices.push(notice)
      const categories = result.detected_signals.map((signal) => signal.category)
      const preferred: Threat[] = ['legal_threat', 'financial_manipulation', 'credential_theft', 'coercion',
        'parcel_scam', 'authority_impersonation', 'secrecy_isolation', 'urgency']
      this.lastFamilyNotice = { id, state, category: preferred.find((category) => categories.includes(category)) ?? 'other' }
      this.notifyFamily(this.lastFamilyNotice)
    } catch { /* Remote notification must not interrupt local protection. */ }
  }

  private async announce() {
    if (this.playback || this.state.muted || !isMonitoring(this.state.recognition)) return
    this.risk.warningStarted(Date.now())
    const controller = this.beginPlayback()
    this.update({ warningPlaying: false, warningFailed: false })
    try {
      await this.playWarning(controller.signal, (playing) => {
        if (this.playback === controller) this.update({ warningPlaying: playing })
      })
    } catch {
      if (this.playback === controller) this.update({ warningFailed: true })
    } finally {
      if (this.playback === controller) {
        this.update({ warningPlaying: false })
        this.completePlayback()
      }
    }
  }

  private openRescue(incoming: boolean) {
    const opened = { displayName: null, message: guidance[this.language].fallback, loading: true, playing: false, failed: false, incoming }
    this.update({ rescue: opened })
    if (!incoming) {
      void this.runRescue(true)
      return
    }
    const controller = this.beginPlayback()
    this.update({ warningPlaying: false })
    void this.getVoice().then((voice) => {
      if (controller.signal.aborted) return
      this.familyVoice = voice
      this.updateRescue({ loading: false, displayName: voice?.displayName ?? null, message: voice?.message ?? guidance[this.language].fallback })
    })
    void this.ring(controller.signal).catch(() => {
      if (!controller.signal.aborted) this.updateRescue({ failed: true })
    })
  }

  private async getVoice() {
    try { return await this.loadVoice() } catch { return null }
  }

  private async runRescue(first: boolean) {
    const controller = this.beginPlayback()
    this.update({ warningPlaying: false })
    try {
      if (first) {
        const voice = await this.getVoice()
        if (controller.signal.aborted) return
        this.familyVoice = voice
      }
      this.updateRescue({
        loading: false, playing: true, failed: false,
        displayName: this.familyVoice?.displayName ?? null,
        message: this.familyVoice?.message ?? guidance[this.language].fallback,
      })
      await this.playRescue(this.familyVoice, controller.signal, () => {
        if (this.playback !== controller) return
        this.familyVoice = null
        this.updateRescue({ displayName: null, message: guidance[this.language].fallback })
      }, first)
    } catch {
      if (this.playback === controller) this.updateRescue({ failed: true })
    } finally {
      if (this.playback === controller) {
        this.updateRescue({ loading: false, playing: false })
        this.completePlayback()
      }
    }
  }

  private updateRescue(patch: Partial<RescueState>) {
    if (this.state.rescue) this.update({ rescue: { ...this.state.rescue, ...patch } })
  }

  private beginPlayback() {
    this.cancelPlayback()
    const controller = new AbortController()
    this.playback = controller
    if (isMonitoring(this.state.recognition)) {
      // Resume with a fresh stream so neither the ringtone nor voice is transcribed.
      this.closeMicrophone()
      this.update({ recognition: 'PAUSED', microphoneActive: false, interim: '' })
    }
    return controller
  }

  private cancelPlayback() {
    clearTimeout(this.resumeTimer)
    const playback = this.playback
    this.playback = undefined
    playback?.abort()
  }

  private completePlayback() {
    this.playback = undefined
    this.resumeAfterPlayback()
  }

  private resumeAfterPlayback() {
    if (this.state.recognition === 'PAUSED') {
      this.resumeTimer = setTimeout(() => this.openMicrophone(), 350)
    }
  }

  private cancelRequest() {
    const request = this.request
    this.request = undefined
    if (!request) return
    clearTimeout(request.timeout)
    request.controller.abort()
  }

  private closeMicrophone() {
    clearTimeout(this.hearingTimer)
    const session = this.recognition
    this.recognition = undefined
    session?.abort()
  }

  private release() {
    this.closeMicrophone()
    this.microphoneLease?.abort()
    this.microphoneLease = undefined
    this.cancelRequest()
    this.clearScheduledAnalysis()
    clearTimeout(this.expiryTimer)
    clearTimeout(this.resumeTimer)
    this.cancelPlayback()
    this.familyVoice = null
    this.sessionRecovery = null
    this.lastFamilyNotice = null
    this.clearRescueTimer()
    clearTimeout(this.muteTimer)
    clearTimeout(this.languageTimer)
    this.rescueShown = false
    this.hearingFailures = 0
    this.notices = []
    this.window = new TranscriptWindow()
    this.risk = new RiskMonitor()
    this.evaluatedThrough = 0
    this.lastAnalysisAt = -Infinity
  }

  private finish(recognition: RecognitionState, recognitionError = '') {
    const rescue = recognition === 'STOPPED' ? null : this.state.rescue
    const voice = rescue ? this.familyVoice : null
    this.release()
    this.familyVoice = voice
    this.update({ ...initialGuardianState, recognition, recognitionError, rescue })
  }
}
