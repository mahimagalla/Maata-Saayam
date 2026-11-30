import { useEffect, useRef } from 'react'
import type { RescueState } from '../guardian/GuardianSession'
import { guidance } from '../guardian/guidance'
import type { SpeechLanguage } from '../speech/provider'
import { Icon } from '../ui/Design'

export function FamilyRescuePanel({ rescue, onRepeat, onDismiss, language = 'te-IN' }: {
  rescue: RescueState
  language?: SpeechLanguage
  onRepeat: () => void
  onDismiss: () => void
}) {
  const copy = guidance[language]
  const [title, loading, saved, fallback, playing, failed, replay, close] = copy.rescue
  const panel = useRef<HTMLElement>(null)

  useEffect(() => { panel.current?.focus() }, [])

  return (
    <section ref={panel} tabIndex={-1} aria-labelledby="family-rescue-title"
      lang={language} className="guardian-rescue space-y-3">
      <div role="status" aria-atomic="true">
        <h2 id="family-rescue-title" className="flex items-center gap-2 wrap-anywhere text-2xl font-semibold">
          <Icon name="family" />
          {rescue.displayName ? <><bdi lang="">{rescue.displayName}</bdi> · {title}</> : title}
        </h2>
        <p className="mt-2 font-semibold">{rescue.loading ? loading : rescue.displayName ? saved : fallback}</p>
      </div>
      {rescue.playing && <p role="status">{playing}</p>}
      {rescue.failed && <p role="alert">{failed}</p>}
      <div className="guardian-actions">
        <button type="button" disabled={rescue.loading || rescue.playing}
          className="btn btn-primary min-h-12 text-lg"
          onClick={onRepeat}>{replay}</button>
        <button type="button" className="btn btn-secondary min-h-12 text-lg"
          onClick={onDismiss}>సందేశాన్ని మూసి కొనసాగించండి</button>
      </div>
      <p lang={rescue.displayName ? "" : undefined} dir="auto" className="guardian-rescue-message whitespace-pre-wrap wrap-anywhere">
        {rescue.displayName ? rescue.message : copy.fallback}
      </p>
      <p>{copy.hangUp}</p>
    </section>
  )
}
