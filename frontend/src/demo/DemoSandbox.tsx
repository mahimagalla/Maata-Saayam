import { useEffect, useRef, useState } from 'react'
import { playFamilyRescue } from '../family/rescueAudio'
import { readFamilyVoice, type FamilyVoice } from '../family/familyVoiceStore'
import { guidance } from '../guardian/guidance'
import { playTeluguWarning } from '../guardian/warningAudio'
import { RecoveryPanel } from '../recovery/RecoveryPanel'
import { Icon, ScreenNav } from '../ui/Design'
import { scenarios, type Scenario } from './scenarios'

const labels = {
  incoming: 'Incoming call', listening: 'Listening', caution: 'Caution',
  warning: 'Spoken warning', rescue: 'Critical · Family rescue', recovery: 'Call ended', finished: 'Call ended safely',
}

const nextLabels = {
  incoming: 'Answer demo call', listening: 'Continue conversation', caution: 'Hear the next turn',
  warning: 'Continue to critical pressure', rescue: 'End call and see recovery',
}

export function DemoSandbox() {
  const [scenario, setScenario] = useState<Scenario>('scam')
  const [step, setStep] = useState(0)
  const [acknowledged, setAcknowledged] = useState(false)
  const [audio, setAudio] = useState<'idle' | 'playing' | 'failed'>('idle')
  const [demoVoice, setDemoVoice] = useState<FamilyVoice | null>(null)
  const [voiceNotice, setVoiceNotice] = useState('')
  const playback = useRef<AbortController | null>(null)
  const steps = scenarios[scenario]
  const current = steps[step]
  const { stage } = current
  const copy = guidance['te-IN']

  useEffect(() => {
    const stop = () => playback.current?.abort()
    window.addEventListener('pagehide', stop)
    return () => {
      window.removeEventListener('pagehide', stop)
      stop()
    }
  }, [])

  function stopAudio() {
    playback.current?.abort()
    playback.current = null
    setAudio('idle')
  }

  async function listen(kind: 'warning' | 'rescue', useSavedVoice = false) {
    stopAudio()
    const controller = new AbortController()
    playback.current = controller
    setAudio('playing')
    try {
      if (kind === 'warning') await playTeluguWarning(controller.signal)
      else {
        const voice = useSavedVoice ? await readFamilyVoice().catch(() => null) : null
        if (controller.signal.aborted) return
        setDemoVoice(voice)
        setVoiceNotice(useSavedVoice && !voice ? 'No saved message in this browser. Playing the sample instead.' : '')
        await playFamilyRescue(voice, controller.signal, () => {
          setDemoVoice(null)
          setVoiceNotice('The saved message could not play. Playing the sample instead.')
        }, true)
      }
      if (!controller.signal.aborted) setAudio('idle')
    } catch {
      if (!controller.signal.aborted) setAudio('failed')
    } finally {
      if (playback.current === controller) playback.current = null
    }
  }

  function reset(nextScenario = scenario) {
    stopAudio()
    setAcknowledged(false)
    setDemoVoice(null)
    setVoiceNotice('')
    setScenario(nextScenario)
    setStep(0)
  }

  function advance() {
    stopAudio()
    const next = steps[step + 1]
    if (!next) return
    setStep(step + 1)
    if (next.stage === 'warning' || next.stage === 'rescue') void listen(next.stage)
  }

  if (stage === 'recovery') return <RecoveryPanel simulation
    summary={{ level: 'critical', reasons: ['digitalArrest', 'safeAccount', 'secrecy_isolation'] }}
    onDismiss={() => reset()} />

  const audible = stage === 'warning' || stage === 'rescue'
  const tone = stage === 'rescue' ? 'critical' : stage === 'warning' || stage === 'caution' ? 'caution' : 'safe'

  return <main className="page page-wide demo-page space-y-5" lang="en">
    <ScreenNav lang="en" label="Back to Maata-Saayam" />
    <header className="hero">
      <h1 className="text-4xl font-bold">Demo Sandbox</h1>
      <p>Try a simulated speakerphone call. The demo uses sample audio and never opens your microphone, contacts family, or files a report.</p>
    </header>
    <fieldset className="demo-scenarios flex flex-wrap gap-3">
      <legend className="mb-2 font-semibold">Choose a call</legend>
      <button type="button" className="btn btn-secondary" aria-pressed={scenario === 'scam'} onClick={() => reset('scam')}>Scam call</button>
      <button type="button" className="btn btn-secondary" aria-pressed={scenario === 'genuine'} onClick={() => reset('genuine')}>Genuine call</button>
    </fieldset>
    <div className="demo-workspace">
      <section className="surface space-y-4" aria-labelledby="demo-conversation">
        <h2 id="demo-conversation" className="text-2xl font-bold">Call conversation</h2>
        <ol className="demo-transcript space-y-3" aria-live="polite" aria-relevant="additions">
          {steps.slice(0, step + 1).map(({ speaker, line }, index) =>
            <li key={index} className={index === step ? 'demo-turn-current' : ''}>
              <strong>{speaker}</strong><p lang="te">{line.split(/([A-Za-z][A-Za-z ]*[A-Za-z]|[A-Za-z])/g).map((part, index) =>
                index % 2 ? <span lang="en" key={index}>{part}</span> : part)}</p>
            </li>)}
        </ol>
      </section>
      <section className="surface space-y-4" aria-labelledby="demo-guardian">
        <h2 id="demo-guardian" className="flex items-center gap-2 text-2xl font-bold"><Icon name="shield" />Live Guardian</h2>
        <div className={`surface space-y-2 ${tone}`} role="status" aria-atomic="true">
          <h3 className="text-xl font-bold">{labels[stage]}</h3>
          {stage === 'caution' && <p lang="te">{copy.otp}</p>}
          {stage === 'warning' && <p lang="te">{copy.warning}</p>}
          {stage === 'rescue' && <><p lang="te">{copy.hangUp}</p>
            <p>{demoVoice
              ? <>Saved recording from <bdi lang="">{demoVoice.displayName}</bdi> on this browser.</>
              : 'Sample intervention. In a live call, Maata-Saayam plays the family member’s saved recording when available.'}</p>
            <p lang={demoVoice ? '' : 'te'} dir="auto">{demoVoice?.message ?? copy.fallback}</p></>}
          {stage === 'finished' && <p>The ordinary conversation triggered no warning or family alert.</p>}
        </div>
        {audible && <>
          <button type="button" className="btn btn-secondary" disabled={audio === 'playing'} onClick={() => void listen(stage)}>
            <Icon name="audio" />{stage === 'warning' ? 'Replay Telugu warning' : 'Replay sample rescue voice'}
          </button>
          {stage === 'rescue' && <button type="button" className="btn btn-secondary" disabled={audio === 'playing'}
            onClick={() => void listen('rescue', true)}>Play this browser’s saved family message</button>}
          {voiceNotice && <p role="status">{voiceNotice}</p>}
          {audio === 'playing' && <p role="status">Playing demo audio…</p>}
          {audio === 'failed' && <p role="alert">Audio could not play. Read the Telugu guidance above or try replaying it.</p>}
        </>}
        {stage === 'rescue' && <div className="demo-family-alert space-y-2">
          <h3 className="flex items-center gap-2 font-bold"><Icon name="family" />Family Guardian · simulated alert</h3>
          <p role="status">{acknowledged ? 'Family acknowledgement shown to the elder.' : 'Serious alert · Threat of arrest. Check in with your elder.'}</p>
          <button type="button" className="btn btn-secondary" disabled={acknowledged} onClick={() => setAcknowledged(true)}>Acknowledge in demo</button>
        </div>}
        <div className="flex flex-wrap gap-3">
          {stage !== 'finished' && <button type="button" className="btn btn-primary" onClick={advance}>{nextLabels[stage]}</button>}
          {step > 0 && <button type="button" className="btn btn-secondary" onClick={() => reset()}>Restart call</button>}
        </div>
      </section>
    </div>
  </main>
}
