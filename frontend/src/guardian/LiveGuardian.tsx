import { useEffect, useMemo, useRef, useState } from 'react'
import { FamilyRescuePanel } from '../family/FamilyRescuePanel'
import { useFamilyLink } from '../alerts/familyLink'
import { RecoveryPanel } from '../recovery/RecoveryPanel'
import { type SpeechLanguage, type SpeechProvider } from '../speech/provider'
import { useMicrophonePermission } from '../speech/useMicrophonePermission'
import { GuardianSession, initialGuardianState, isMonitoring } from './GuardianSession'
import { GuardianTextDemo } from './GuardianTextDemo'
import { isHighRisk, type RiskState } from './riskState'
import { guidance } from './guidance'
import { hearingPrompt, primeGuardianAudio } from './warningAudio'
import { BrandMark, Icon } from '../ui/Design'

const recognitionLabels = {
  IDLE: 'మైక్రోఫోన్ ఆఫ్‌లో ఉంది',
  STARTING: 'మైక్రోఫోన్ ప్రారంభమవుతోంది…',
  LISTENING: 'మైక్రోఫోన్ ద్వారా వింటున్నాం',
  PAUSED: 'హెచ్చరిక కోసం వినడం తాత్కాలికంగా ఆగింది',
  STOPPED: 'పర్యవేక్షణ ఆగింది',
  ENDED: 'బ్రౌజర్ వినడం ఆపింది. కొనసాగించడానికి మళ్లీ ప్రారంభించండి.',
  ERROR: 'పర్యవేక్షణ మధ్యలో ఆగింది',
}

const riskLabels: Record<RiskState, { label: string; color: string }> = {
  LISTENING: { label: 'వింటున్నాం', color: 'safe' },
  CAUTION: { label: 'జాగ్రత్త', color: 'caution' },
  WARNING: { label: 'హెచ్చరిక', color: 'critical' },
  CRITICAL: { label: 'తీవ్ర హెచ్చరిక', color: 'critical' },
}

const errorLabels: Record<string, string> = {
  'microphone-busy': 'మరో ట్యాబ్‌లో మైక్రోఫోన్ వాడుతున్నారు. అక్కడ ఆపి మళ్లీ ప్రయత్నించండి.',
  'hearing-retry': hearingPrompt,
  'hearing-failed': 'రెండుసార్లు ప్రయత్నించినా సరిగ్గా వినిపించలేదు.',
  'not-allowed': 'మైక్రోఫోన్ అనుమతి లేదు. బ్రౌజర్ సెట్టింగ్స్‌లో అనుమతి ఇవ్వండి.',
  'service-not-allowed': 'బ్రౌజర్ వాయిస్ సేవ అందుబాటులో లేదు. వేరొక బ్రౌజర్‌లో ప్రయత్నించండి.',
  'audio-capture': 'మైక్రోఫోన్ తెరవలేకపోయాం. పరికర కనెక్షన్‌ను తనిఖీ చేయండి.',
  'no-speech': 'మాటలు వినిపించలేదు. మళ్లీ ప్రారంభించి స్పష్టంగా మాట్లాడండి.',
  'no-match': 'మాటలను గుర్తించలేకపోయాం. మళ్లీ ప్రారంభించి చిన్న వాక్యం చెప్పండి.',
  'aborted': 'బ్రౌజర్ వినడం మధ్యలో నిలిపివేసింది. సిద్ధంగా ఉన్నప్పుడు మళ్లీ ప్రారంభించండి.',
  'network': 'బ్రౌజర్ వాయిస్ సేవకు కనెక్షన్ లేదు. ఇంటర్నెట్‌ను తనిఖీ చేయండి.',
  'language-not-supported': 'ఈ భాషకు బ్రౌజర్‌లో మద్దతు లేదు.',
  'language-unavailable': 'ఈ భాష ప్రస్తుతం అందుబాటులో లేదు.',
  'start-timeout': 'మైక్రోఫోన్ ప్రారంభం కాలేదు. అనుమతిని తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.',
}

const permissionLabels: Record<string, string> = {
  Granted: 'అనుమతి ఉంది',
  Blocked: 'అనుమతి లేదు',
  'Permission may be requested': 'బ్రౌజర్ అనుమతి అడగవచ్చు',
  'Not reported by this browser': 'అనుమతి స్థితిని బ్రౌజర్ తెలియజేయలేదు',
}

const speechLabels: Record<SpeechLanguage, string> = { 'te-IN': 'తెలుగు', 'hi-IN': 'హిందీ', 'en-IN': 'ఇంగ్లీష్' }

export function LiveGuardian({ provider }: { provider: SpeechProvider }) {
  const [language, setLanguage] = useState<SpeechLanguage>('te-IN')
  const [familyPhone, setFamilyPhone] = useState('')
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false)
  const [state, setState] = useState(initialGuardianState)
  const permission = useMicrophonePermission()
  const family = useFamilyLink()
  const session = useMemo(() => new GuardianSession(provider, setState, undefined, undefined, undefined, undefined,
    (notice) => family.link.publish(notice)), [provider, family.link])
  const rescueButton = useRef<HTMLButtonElement>(null)
  const stopButton = useRef<HTMLButtonElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const fullScreenHeading = useRef<HTMLHeadingElement>(null)
  const releaseAudio = useRef<(() => void) | undefined>(undefined)
  const monitoring = isMonitoring(state.recognition)
  const protection = !monitoring ? 'idle' : state.analysis === 'UNAVAILABLE' ? 'unavailable' :
    state.risk === 'CRITICAL' ? 'critical' : state.risk === 'WARNING' ? 'warning' :
      state.risk === 'CAUTION' ? 'caution' : 'listening'
  useEffect(() => { family.link.setProtection(protection) }, [family.link, protection])
  const familyOnline = family.state.connection === 'connected' && family.state.snapshot?.peer_online
  const latestAlert = family.state.snapshot?.alerts[0]
  const risk = riskLabels[state.risk]
  const showWarning = !state.muted && isHighRisk(state.risk)
  const analyzerUnavailable = state.analysis === 'UNAVAILABLE'
  const showTextDemo = offline || Boolean(provider.unavailableReason) || permission === 'Blocked' || analyzerUnavailable ||
    ['not-allowed', 'service-not-allowed', 'audio-capture', 'network', 'language-not-supported', 'language-unavailable',
      'start-timeout', 'start-failed', 'microphone-busy'].includes(state.recognitionError)
  const localAnalyzer = typeof window !== 'undefined' && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
  const sessionInterrupted = state.recognition === 'ERROR' || state.recognition === 'ENDED'
  const fullScreen = state.rescue?.incoming ? 'rescue' : state.recognitionError === 'hearing-failed' ? 'hearing' : null
  const needsPermission = state.recognition === 'IDLE' && permission !== 'Granted' && !provider.unavailableReason
  const workspaceTone = showWarning ? 'critical'
    : (!state.muted && state.risk === 'CAUTION') || sessionInterrupted || analyzerUnavailable
      ? 'caution' : 'steady'
  const credentialRequest = state.result?.detected_signals.some((signal) => signal.category === 'credential_theft')
  const copy = guidance['te-IN']
  const caution = credentialRequest ? copy.otp : copy.caution

  useEffect(() => {
    const leave = () => {
      session.discard()
      releaseAudio.current?.()
      releaseAudio.current = undefined
    }
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('pagehide', leave)
      releaseAudio.current?.()
      releaseAudio.current = undefined
      session.dispose()
    }
  }, [session])

  useEffect(() => {
    const check = () => setOffline(navigator.onLine === false)
    window.addEventListener('online', check)
    window.addEventListener('offline', check)
    check()
    return () => {
      window.removeEventListener('online', check)
      window.removeEventListener('offline', check)
    }
  }, [])

  useEffect(() => {
    if (offline && isMonitoring(session.state.recognition)) session.discard()
  }, [offline, session])

  useEffect(() => {
    if (fullScreen) fullScreenHeading.current?.focus()
  }, [fullScreen])

  if (state.recognitionError === 'hearing-failed') {
    const phone = familyPhone.trim().replace(/[\s()-]/g, '')
    return <main lang="te" className="guardian-incoming">
      <h1 ref={fullScreenHeading} tabIndex={-1}>{errorLabels['hearing-failed']}</h1>
      <p>ఈ కాల్ పెట్టేసి, మీకు తెలిసిన కుటుంబ సభ్యుడి నంబరుకు ఫోన్ చేయండి.</p>
      <label htmlFor="guardian-family-phone">కుటుంబ సభ్యుడి నంబరు</label>
      <input id="guardian-family-phone" className="field" type="tel" autoComplete="off" maxLength={25}
        value={familyPhone} onChange={(event) => setFamilyPhone(event.target.value)} />
      {/^\+?\d{7,15}$/.test(phone)
        ? <a className="btn btn-primary" href={`tel:${phone}`}>కుటుంబానికి ఫోన్ చేయండి</a>
        : <button type="button" className="btn btn-primary" disabled>కుటుంబానికి ఫోన్ చేయండి</button>}
      <button type="button" className="guardian-incoming-stop" onClick={() => {
        setFamilyPhone('')
        releaseAudio.current ??= primeGuardianAudio()
        session.start(language)
      }}>మళ్లీ ప్రయత్నించండి</button>
    </main>
  }

  if (state.rescue?.incoming) {
    return <main lang="te" className="guardian-incoming">
      <h1 ref={fullScreenHeading} tabIndex={-1} aria-live="polite">{state.rescue.displayName
        ? <><bdi>{state.rescue.displayName}</bdi> కాల్ చేస్తున్నాడు</>
        : 'కుటుంబ సహాయం'}</h1>
      <p>{state.rescue.displayName ? 'సేవ్ చేసిన కుటుంబ సందేశం.' : 'మాట సాయం భద్రతా సందేశం.'}</p>
      {state.rescue.failed && <p role="status">రింగ్ శబ్దం అందుబాటులో లేదు.</p>}
      <button type="button" className="btn btn-primary" disabled={state.rescue.loading}
        onClick={() => session.answerRescue()}>ఫోన్ ఎత్తండి</button>
      <button type="button" className="guardian-incoming-stop"
        onClick={() => session.stop()}>పర్యవేక్షణ ఆపండి</button>
      <button type="button" className="guardian-incoming-stop"
        onClick={() => session.muteWarnings()}>నిజమైన కాల్</button>
    </main>
  }

  if (state.recovery && !state.rescue) {
    return <RecoveryPanel summary={state.recovery} language={language} displayLanguage="te-IN" onDismiss={() => {
      session.dismissRecovery()
      requestAnimationFrame(() => heading.current?.focus())
    }} />
  }

  return (
    <main lang="te" className="guardian-editorial" data-active={monitoring || Boolean(state.rescue)}>
      <header className="editorial-header">
        <a className="editorial-brand" href="./"><BrandMark /><span>మాట సాయం</span></a>
        <a href="./" className="editorial-text-link"><Icon name="back" /> ముఖ్య తెర</a>
      </header>
      <h1 ref={heading} tabIndex={-1} className="guardian-title">ప్రత్యక్ష రక్షణ</h1>

      <div className="guardian-workspace">
        <section aria-label="మైక్రోఫోన్ మరియు పర్యవేక్షణ స్థితి" className="guardian-instrument" data-tone={workspaceTone}
          data-monitoring={state.recognition.toLowerCase()}>
          <div role="status" aria-atomic="true" className="guardian-session-status">
            <p className="guardian-state-title">{provider.unavailableReason ? 'వాయిస్ గుర్తింపు అందుబాటులో లేదు' :
              state.rescue && state.recognition === 'PAUSED' ? 'కుటుంబ సహాయం కోసం విరామం' :
              needsPermission ? 'వినడానికి అనుమతి ఇవ్వండి' :
              state.recognition === 'IDLE' ? 'పర్యవేక్షణకు సిద్ధం' : recognitionLabels[state.recognition]}</p>
          </div>
          <div aria-hidden="true" className="mic-mark guardian-dial" data-capturing={state.microphoneActive}>
            <svg className="guardian-dial-engraving" viewBox="0 0 240 240" fill="none">
              <circle cx="120" cy="120" r="111" stroke="currentColor" strokeOpacity=".45" />
              <circle cx="120" cy="120" r="101" stroke="currentColor" strokeOpacity=".3" strokeWidth="2" strokeDasharray="1 6" />
              <circle cx="120" cy="120" r="88" stroke="currentColor" strokeOpacity=".55" />
              <path d="M58 145v-24a62 62 0 0 1 124 0v24" stroke="currentColor" strokeWidth="1.5" strokeOpacity=".8" strokeLinecap="round" />
              <path d="M120 9v8m111 103h-8M120 231v-8M9 120h8" stroke="currentColor" strokeWidth="2" />
            </svg>
            <span className="guardian-mic-core"><Icon name="mic" /></span>
            <span className="guardian-capture-dot" />
          </div>
          <div className="guardian-device-readout">
            <dl className="guardian-status-lines">
              <div><dt>మైక్రోఫోన్ అనుమతి</dt><dd>{state.recognitionError === 'not-allowed' ? 'అనుమతి నిరాకరించారు' : permissionLabels[permission]}</dd></div>
              <div aria-live="polite" aria-atomic="true"><dt>మైక్రోఫోన్ ఇప్పుడు వింటోందా?</dt><dd>{state.microphoneActive ? 'ఆన్‌లో ఉంది' :
                state.recognition === 'LISTENING' ? 'ఆడియో కోసం వేచి ఉంది' : 'ఆఫ్‌లో ఉంది'}</dd></div>
            </dl>
          </div>
        </section>
        <div className="guardian-control-rail">
          {!monitoring && !state.rescue && <div className="guardian-intro">
            <h2 className="guardian-control-title">ఫోన్‌ను స్పీకర్‌లో పెట్టండి</h2>
            <p>మొదలు పెట్టాక బ్రౌజర్ అడిగితే మైక్రోఫోన్‌కు అనుమతి ఇవ్వండి.</p>
          </div>}
          {!monitoring && !state.rescue && <div className="guardian-language">
            <label htmlFor="guardian-language" className="font-semibold">గుర్తింపు భాష</label>
            <select id="guardian-language" value={language} className="field"
              onChange={(event) => setLanguage(event.target.value as SpeechLanguage)}>
              <option value="te-IN">తెలుగు</option>
              <option value="hi-IN">హిందీ</option>
              <option value="en-IN">ఇంగ్లీష్</option>
            </select>
          </div>}
          {provider.unavailableReason && <p role="alert">
            ఈ బ్రౌజర్‌లో మాటలు గుర్తించలేకపోతున్నాం. ఈ పేజీని Chromeలో తెరిచి మళ్లీ ప్రయత్నించండి.
          </p>}

          {state.recognitionError && <p role="alert" className="text-red-800">
            {errorLabels[state.recognitionError] ?? 'వాయిస్ గుర్తింపు విఫలమైంది. మళ్లీ ప్రారంభించండి.'}
          </p>}
          {offline && <p role="alert" className="text-red-800">ఇంటర్నెట్ కనెక్షన్ లేదు. కింద ఉన్న నమూనాను చూడండి.</p>}

          <div className="guardian-actions">
            <button type="button" aria-describedby="guardian-consent"
              className="btn btn-primary min-h-14 text-xl"
              hidden={monitoring || Boolean(state.rescue)}
              disabled={monitoring || Boolean(state.rescue) || Boolean(provider.unavailableReason) || offline} onClick={() => {
                releaseAudio.current ??= primeGuardianAudio()
                session.start(language)
                requestAnimationFrame(() => {
                  if (stopButton.current && !stopButton.current.hidden) stopButton.current.focus()
                })
              }}>
              {state.recognition === 'ERROR' || state.recognition === 'ENDED' ? 'పర్యవేక్షణ మళ్లీ ప్రారంభించండి' : 'సాయం'}
            </button>
            <button ref={stopButton} type="button"
              className="btn btn-danger min-h-14 text-xl"
              hidden={!monitoring}
              disabled={!monitoring} onClick={() => {
                session.stop()
                requestAnimationFrame(() => {
                  if (document.activeElement === document.body && !session.state.rescue) {
                    heading.current?.focus({ preventScroll: true })
                  }
                })
              }}>
              పర్యవేక్షణ ఆపండి
            </button>
            <button id="family-help" ref={rescueButton} type="button" disabled={Boolean(state.rescue)}
              hidden={Boolean(state.rescue)}
              className="guardian-incoming-stop"
              onClick={() => {
                releaseAudio.current ??= primeGuardianAudio()
                session.requestRescue(language)
              }}><Icon name="family" />{copy.rescue[0]}</button>
          </div>

          {monitoring && (state.muted
            ? <p role="status" className="text-[1.75rem]">ఒక నిమిషం పాటు హెచ్చరికలు ఆపాం.</p>
            : <button type="button" className="guardian-incoming-stop text-[1.75rem]"
              onClick={() => session.muteWarnings()}>నిజమైన కాల్</button>)}

          {monitoring && !state.muted && (state.risk !== 'LISTENING' || analyzerUnavailable) && <section aria-labelledby="guardian-risk" className={`guardian-guidance space-y-3 ${analyzerUnavailable && state.risk === 'LISTENING' ? 'caution' : risk.color}`}>
            <div role="status" aria-atomic="true">
              <h2 id="guardian-risk" className="text-2xl font-semibold">
                {analyzerUnavailable && state.risk === 'LISTENING' ? 'రక్షణ విశ్లేషణకు అంతరాయం' : state.risk === 'LISTENING' ? risk.label : copy.levels[state.risk]}
              </h2>
              {state.risk === 'CAUTION' && <p>{caution}</p>}
              {state.risk === 'CRITICAL' && state.rescue && <p className="font-bold">{copy.hangUp}</p>}
            </div>
            {analyzerUnavailable && <p role="alert">
              ప్రస్తుతం మోసం కోసం తనిఖీ చేయలేకపోతున్నాం. {state.microphoneActive && 'మైక్రోఫోన్ ఇంకా ఆన్‌లో ఉంది.'}
            </p>}
            {showWarning && !state.rescue && <div className="space-y-3">
              <p className="text-xl font-semibold">{copy.warning}</p>
              {state.risk === 'CRITICAL' && <p>
                {copy.hangUp}
              </p>}
              <button type="button" disabled={state.recognition === 'PAUSED'}
                className="min-h-12 rounded border border-current px-4 py-2 font-semibold disabled:opacity-50"
                onClick={() => session.repeatWarning()}>{copy.replay}</button>
              {state.warningPlaying && <p role="status">{copy.playing}</p>}
              {state.warningFailed && <p role="alert">{copy.audioError}</p>}
            </div>}
          </section>}



          {state.rescue && <FamilyRescuePanel rescue={state.rescue}
            onRepeat={() => session.repeatRescue()}
            onDismiss={() => {
              session.dismissRescue()
              requestAnimationFrame(() => rescueButton.current?.focus())
            }} />}

          {showTextDemo && <GuardianTextDemo offline={offline && !localAnalyzer} />}

          <p id="guardian-consent" className="guardian-consent">
            <strong>మైక్రోఫోన్, గోప్యత</strong>
            మొబైల్ కాల్‌కు నేరుగా కనెక్ట్ అవ్వదు. బ్రౌజర్ తన వాయిస్ సేవకు ఆడియో పంపవచ్చు.
            హెచ్చరిక వినిపించేటప్పుడు మైక్రోఫోన్ తాత్కాలికంగా ఆగి, తర్వాత మళ్లీ వింటుంది.
            విశ్లేషణ కోసం గుర్తించిన మాటలు మాత్రమే మాట సాయం సర్వర్‌కు వెళ్తాయి.
          </p>
          {(monitoring || state.rescue) && <p className="guardian-language">
            గుర్తింపు భాష <span>{speechLabels[state.recognitionLanguage]}</span>
          </p>}

        </div>
      </div>

      <div className="guardian-utilities">
      <section aria-labelledby="family-device-heading" className="guardian-family space-y-3">
        <h2 id="family-device-heading" className="text-xl font-bold">కుటుంబ పరికరం జత</h2>
        {family.credentials?.role === 'elder' ? <div role="status">
        {family.state.connection === 'revoked' ? 'కుటుంబ అనుసంధానం ముగిసింది. మళ్లీ జత చేయండి.' :
          family.state.connection === 'connecting' || family.state.connection === 'offline' ? 'కుటుంబ కనెక్షన్ కోసం ప్రయత్నిస్తున్నాం. ఈ పరికరంలో రక్షణ కొనసాగుతుంది.' :
          familyOnline ? 'కుటుంబ పరికరం ఆన్‌లైన్‌లో ఉంది.' : 'కుటుంబ పరికరం అందుబాటులో లేదు. స్థానిక రక్షణ కొనసాగుతుంది.'}
        {family.state.pending > 0 && <p>హెచ్చరిక సర్వర్‌కు చేరినట్లు ఇంకా నిర్ధారణ కాలేదు.</p>}
        {family.state.error && <p>సర్వర్ చివరి చర్యను స్వీకరించలేదు.</p>}
        {latestAlert && family.state.connection === 'connected' && !family.state.pending && <p>{latestAlert.acknowledged_at
          ? 'మీ కుటుంబ సభ్యుడు హెచ్చరికను చదివినట్లు నిర్ధారించారు.'
          : 'హెచ్చరిక సర్వర్‌కు చేరింది. కుటుంబ నిర్ధారణ కోసం వేచి ఉంది.'}</p>}
        </div> : <p>కుటుంబ సభ్యుడి కోడ్‌తో వారి పరికరాన్ని జత చేయండి. ఇది సేవ్ చేసిన కుటుంబ స్వర సందేశానికి వేరు.</p>}
        <a href="?view=family-guardian&amp;device=elder" className="btn btn-secondary guardian-pair-link">
          {family.state.connection === 'revoked' ? 'కుటుంబ పరికరాన్ని మళ్లీ జత చేయండి' :
            family.credentials?.role === 'elder' ? 'జతను చూడండి లేదా తొలగించండి' : 'కుటుంబ పరికరాన్ని జత చేయండి'}
        </a>
      </section>

      <details className="guardian-diagnostics">
        <summary className="min-h-12 cursor-pointer py-2 font-semibold">విశ్లేషణ వివరాలు</summary>
        <div className="mt-3 min-h-20 whitespace-pre-wrap wrap-anywhere rounded-lg bg-slate-100 p-4">
          {state.transcript || state.interim ? <>
            <span lang={state.recognitionLanguage}>{state.transcript}</span>
            {state.interim && <p lang={state.recognitionLanguage} className="text-slate-700">{state.interim}</p>}
          </> : <p>ఇంకా మాటలు గుర్తించలేదు.</p>}
        </div>
        {state.result && <div className="mt-3 space-y-2">
          <p>గత ముప్పై సెకన్ల మాటల విశ్లేషణ · {state.result.risk_score}/100</p>
          <p lang="en">{state.result.explanation}</p>
          {state.result.evidence.length > 0 && <ul lang={language} className="list-disc space-y-1 pl-6">
            {state.result.evidence.map((evidence) => <li key={evidence} className="wrap-anywhere">{evidence}</li>)}
          </ul>}
          <pre className="whitespace-pre-wrap wrap-anywhere">{state.result.normalized_transcript}</pre>
        </div>}
      </details>
      </div>
    </main>
  )
}
