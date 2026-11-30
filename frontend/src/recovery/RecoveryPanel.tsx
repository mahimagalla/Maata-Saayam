import { useCallback, useEffect, useRef, useState } from 'react'
import { playGuidance, playTeluguMessage } from '../guardian/warningAudio'
import type { SpeechLanguage } from '../speech/provider'
import { recoveryGuidance } from './recoveryGuidance'
import { recoveryReasons, type RecoverySummary } from './summary'
import { Icon, ScreenNav } from '../ui/Design'

export const recoveryAudioUrl = '/audio/telugu-recovery-guidance.wav'
export const recoveryAudioText = 'ఓటీపీ, పిన్, బ్యాంకు వివరాలు ఎవరికీ చెప్పకండి. ఇక డబ్బు పంపకండి. నమ్మకమైన కుటుంబ సభ్యుడికి మీరే ఫోన్ చేయండి. డబ్బు పంపినా, బ్యాంకు వివరాలు చెప్పినా, వెంటనే బ్యాంకు అధికారిక నంబరుకు ఫోన్ చేయండి. ఆర్థిక సైబర్ మోసం గురించి తెలియజేయడానికి ఒకటి తొమ్మిది మూడు సున్నాకి ఫోన్ చేయండి.'
const stopText = {
  'te-IN': 'ఇది మోసం కాల్ కావచ్చు. ఒకటి తొమ్మిది మూడు సున్నాకి రిపోర్ట్ చేయండి.',
  'hi-IN': 'यह धोखाधड़ी की कॉल हो सकती है। एक नौ तीन शून्य पर रिपोर्ट करें।',
  'en-IN': 'This may be a scam call. Report it at one nine three zero.',
}

const titles = {
  caution: 'జాగ్రత్తగా ఉండండి',
  warning: 'మోసం జరిగే అవకాశం ఉంది',
  critical: 'తీవ్ర హెచ్చరిక వచ్చింది',
}
export function RecoveryPanel({ summary, onDismiss, language = 'te-IN', displayLanguage = language, simulation = false }: {
  summary: RecoverySummary; onDismiss: () => void; language?: SpeechLanguage; simulation?: boolean
  displayLanguage?: SpeechLanguage
}) {
  const copy = displayLanguage === 'te-IN' ? undefined : recoveryGuidance[displayLanguage]
  const heading = useRef<HTMLHeadingElement>(null)
  const playback = useRef<AbortController | null>(null)
  const [audio, setAudio] = useState<'idle' | 'playing' | 'failed'>('idle')

  const listen = useCallback(async (short = false) => {
    if (playback.current) return
    const controller = new AbortController()
    playback.current = controller
    setAudio('playing')
    try {
      if (language === 'te-IN') await playTeluguMessage(short ? stopText[language] : recoveryAudioText,
        short ? '/audio/telugu-recovery-stop.wav' : recoveryAudioUrl, controller.signal)
      else await playGuidance(language, short ? stopText[language] : recoveryGuidance[language].spoken, controller.signal, undefined, 40_000)
      if (!controller.signal.aborted) setAudio('idle')
    } catch {
      if (!controller.signal.aborted) setAudio('failed')
    } finally {
      if (playback.current === controller) playback.current = null
    }
  }, [language])

  useEffect(() => {
    heading.current?.focus()
    if (!simulation && summary.level !== 'caution') void listen(true)
    const cancel = () => {
      playback.current?.abort()
      playback.current = null
    }
    window.addEventListener('pagehide', cancel)
    return () => {
      window.removeEventListener('pagehide', cancel)
      cancel()
    }
  }, [listen, simulation, summary.level])

  const reporting = (dial: string, portal: string) => simulation
    ? <p lang="en" className="font-semibold">Simulation only. No call is placed and no report is sent.</p>
    : <div className="actions-mobile flex flex-wrap gap-3">
        <a href="tel:1930" className="btn btn-primary"><Icon name="phone" />{dial}</a>
        <a href="https://cybercrime.gov.in/" target="_blank" rel="noopener noreferrer" className="btn btn-secondary">{portal}</a>
      </div>

  if (copy) return (
    <main lang={displayLanguage} className="page recovery-page space-y-5">
      {!simulation && <ScreenNav lang={displayLanguage} label={copy.home} />}
      <header className="surface safe space-y-3">
        <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold">{copy.titles[summary.level]}</h1>
        <p>{copy.stopped}</p>
      </header>
      {summary.reasons.length > 0 && <section aria-labelledby="recovery-reasons" className="surface space-y-3">
        <h2 id="recovery-reasons" className="text-xl font-bold">{copy.why}</h2>
        <ul className="list-disc space-y-2 pl-6">
          {summary.reasons.map((reason) => <li key={reason}>{copy.reasons[reason]}</li>)}
        </ul>
      </section>}
      <p>{copy.uncertainty}</p>
      <section className="surface space-y-3" aria-labelledby="recovery-next">
        <h2 id="recovery-next" className="text-2xl font-bold">{copy.next}</h2>
        <p>{copy.safety}</p>
        <button type="button" className="btn btn-primary" disabled={audio === 'playing'} onClick={() => void listen()}>
          <Icon name="audio" />{copy.listen}
        </button>
        {audio === 'playing' && <p role="status">{copy.playing}</p>}
        {audio === 'failed' && <p role="alert">{copy.failed}</p>}
      </section>
      <section className="surface caution space-y-3" aria-label={copy.portal}>
        <p>{copy.bank}</p>
        <p>{copy.report}</p>
        {reporting(copy.dial, copy.portal)}
      </section>
      <button type="button" onClick={onDismiss} className="btn btn-secondary">{copy.back}</button>
    </main>
  )

  return (
    <main lang="te" className={`page recovery-page space-y-5 ${simulation ? 'text-lg' : 'guardian-recovery'}`}>
      {!simulation && <ScreenNav />}
      {simulation && <p lang="en" className="font-semibold">Demo Sandbox · Simulated post-call recovery</p>}
      <header className="surface safe space-y-3">
        <h1 ref={heading} tabIndex={-1} className="flex items-center gap-3 text-3xl font-bold"><Icon name="heart" />{titles[summary.level]}</h1>
        <p>మైక్రోఫోన్ పర్యవేక్షణ ఆగింది. ఫోన్ కాల్ ఇంకా కొనసాగుతుంటే మీరే పెట్టేయండి.</p>
      </header>
      {summary.reasons.length > 0 && <section aria-labelledby="recovery-reasons" className="surface space-y-3">
        <h2 id="recovery-reasons" className="text-xl font-bold">ఎందుకు జాగ్రత్త చెప్పాం?</h2>
        <ul className="list-disc space-y-2 pl-6">
          {summary.reasons.map((reason) => <li key={reason}>{recoveryReasons[reason]}</li>)}
        </ul>
      </section>}
      <p className="text-base">ఇవి జాగ్రత్త పడాల్సిన సూచనలు మాత్రమే. మోసం జరిగిందని రుజువు కాదు.</p>
      <section aria-labelledby="recovery-next" className="surface space-y-3">
        <h2 id="recovery-next" className="text-2xl font-bold">ఇప్పుడు ఏం చేయాలి?</h2>
        <p>ఓటీపీ, పిన్ లేదా బ్యాంకు వివరాలు ఎవరికీ చెప్పకండి. ఇక డబ్బు పంపకండి.</p>
        <p className="flex items-start gap-2 font-semibold"><Icon name="family" />మీకు తెలిసిన నంబరుతో కుటుంబ సభ్యుడికి లేదా బ్యాంకు అధికారిక నంబరుకు మీరే ఫోన్ చేయండి.</p>
        <button type="button" className="btn btn-secondary"
          disabled={audio === 'playing'} onClick={() => void listen()}><Icon name="audio" />సూచనలు వినండి</button>
        {audio === 'playing' && <p role="status">సూచనలు వినిపిస్తున్నాయి…</p>}
        {audio === 'failed' && <p role="alert">ఆడియో వినిపించలేదు. ఇక్కడ ఉన్న సూచనలు చదవండి.</p>}
      </section>
      <section aria-labelledby="recovery-money" className="surface caution space-y-3">
        <h2 id="recovery-money" className="text-2xl font-bold">డబ్బు పంపారా? బ్యాంకు వివరాలు చెప్పారా?</h2>
        <p>అలా అయితే వెంటనే మీ బ్యాంకు అధికారిక మోసాల సహాయ నంబరుకు ఫోన్ చేయండి. ఆలస్యం చేయకుండా ఫిర్యాదు చేయండి.</p>
        <p>భారతదేశంలో ఆర్థిక సైబర్ మోసం జరిగిందని అనుమానం ఉంటే 1930కి తెలియజేయవచ్చు. అనుమానాస్పద కాల్ గురించి అధికారిక వెబ్‌సైట్‌లో కూడా ఫిర్యాదు చేయవచ్చు.</p>
        {reporting('1930కి ఫోన్ చేయండి', 'అధికారిక ఫిర్యాదు వెబ్‌సైట్')}
      </section>
      <button type="button" onClick={onDismiss} className="btn btn-secondary" lang={simulation ? 'en' : undefined}>
        {simulation ? 'Restart the demo' : 'పర్యవేక్షణ తెరకు తిరిగి వెళ్ళండి'}
      </button>
    </main>
  )
}
