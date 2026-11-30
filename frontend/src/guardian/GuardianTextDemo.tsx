import { useEffect, useRef, useState } from 'react'
import { requestAnalysis, transcriptLimit, type AnalysisResult } from '../speech/analysisApi'

const sample = 'నేను పోలీస్ అధికారిని. మిమ్మల్ని అరెస్ట్ చేస్తాం. వెంటనే డబ్బు సురక్షిత ఖాతాకు పంపండి.'
const unavailable = 'విశ్లేషణ సేవ అందుబాటులో లేదు. కింద ఉన్న నమూనాను చూడండి.'
const results: Record<AnalysisResult['recommended_action'], string> = {
  CONTINUE_LISTENING: 'ఈ వాక్యాల్లో మనకు తెలిసిన మోసం సూచనలు కనిపించలేదు.',
  SHOW_CAUTION: 'జాగ్రత్త. మీ వివరాలు ఎవరికీ చెప్పకండి.',
  SPOKEN_WARNING: 'ఈ వాక్యాల్లో మోసం సూచనలు కనిపించాయి. ఫోన్ పెట్టేయండి.',
  FAMILY_RESCUE: 'ఈ వాక్యాల్లో తీవ్రమైన మోసం సూచనలు కనిపించాయి. ఫోన్ పెట్టేసి కుటుంబ సభ్యుడికి ఫోన్ చేయండి.',
}

export function GuardianTextDemo({ offline }: { offline: boolean }) {
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  const request = useRef<AbortController | null>(null)

  useEffect(() => () => request.current?.abort(), [])

  function replaceText(value: string) {
    request.current?.abort()
    setPending(false)
    setMessage('')
    setText(value)
  }

  async function analyze() {
    const controller = new AbortController()
    request.current = controller
    setPending(true)
    setMessage('')
    const timeout = setTimeout(() => {
      if (controller.signal.aborted) return
      controller.abort()
      setPending(false)
      setMessage(unavailable)
    }, 8000)
    try {
      const result = await requestAnalysis(text, 'auto', controller.signal)
      if (!controller.signal.aborted) setMessage(results[result.recommended_action])
    } catch {
      if (!controller.signal.aborted) setMessage(unavailable)
    } finally {
      clearTimeout(timeout)
      if (!controller.signal.aborted) setPending(false)
    }
  }

  return <section aria-labelledby="guardian-text-demo-title" className="guardian-text-demo space-y-3">
    <h2 id="guardian-text-demo-title" className="font-bold">మైక్రోఫోన్ లేకుండా ప్రయత్నించండి</h2>
    <p>ఇది పరీక్ష మాత్రమే. నిజమైన కాల్ వివరాలు రాయవద్దు.</p>
    <label htmlFor="guardian-test-text">పరీక్ష వాక్యాలు రాయండి లేదా పేస్ట్ చేయండి</label>
    <textarea id="guardian-test-text" className="field w-full" rows={3} maxLength={transcriptLimit}
      value={text} onChange={(event) => replaceText(event.target.value)} />
    <button className="btn btn-primary w-full" type="button" disabled={offline || pending || !text.trim()}
      onClick={() => void analyze()}>వాక్యాలను పరిశీలించండి</button>
    {pending && <p role="status">పరిశీలిస్తున్నాం…</p>}
    {message && <p role="status">{message}</p>}
    {offline && <p role="status">మీ వాక్యాలను పరిశీలించడానికి కనెక్షన్ కావాలి. నమూనాను ఇప్పుడే చూడవచ్చు.</p>}
    <details>
      <summary>నమూనా సంభాషణ చూడండి</summary>
      <p>{sample}</p>
      <p>నమూనా సూచన: ఫోన్ పెట్టేసి నమ్మకమైన కుటుంబ సభ్యుడికి ఫోన్ చేయండి.</p>
      {!offline && <button className="guardian-incoming-stop" type="button" onClick={() => replaceText(sample)}>
        ఈ వాక్యాలను ఉపయోగించండి
      </button>}
    </details>
  </section>
}
