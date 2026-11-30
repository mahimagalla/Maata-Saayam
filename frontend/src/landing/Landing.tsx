import { useEffect, useRef, useState } from 'react'
import { readCredentials } from '../alerts/familyLink'
import { watchHealth } from '../health'
import { BrandMark, Icon } from '../ui/Design'
import './landing.css'

const protection = '?view=live-guardian'
const help = '?view=live-guardian#family-help'
const elderPairing = '?view=family-guardian&device=elder'
const sections = [['#elder', 'How it works'], ['#live-guardian', 'Live Guardian'], ['#family', 'Family connection'], ['#trust-safety', 'Trust & safety']]

const stages = [
  { icon: 'mic', title: 'రక్షణ ప్రారంభించండి', text: 'Put the call on speakerphone and allow this device’s microphone when you start monitoring.' },
  { icon: 'shield', title: 'అనుమానాస్పద మాటలు', text: 'Maata-Saayam checks recognized speech for clues such as requests for an OTP or pressure to transfer money.' },
  { icon: 'audio', title: 'మీ భాషలో హెచ్చరిక', text: 'Read warnings in Telugu and hear them in your selected language when audio is available.' },
  { icon: 'family', title: 'కుటుంబ అనుసంధానం', text: 'A serious warning can reach your paired family member when their Family Guardian dashboard is open and connected.' },
] as const

const examples = {
  Listening: { tone: 'steady', quote: 'నమస్కారం అండి, ఎలా ఉన్నారు?', title: 'సాధారణ సంభాషణ', text: 'In this example, ordinary conversation does not trigger a warning.' },
  Caution: { tone: 'caution', quote: 'మీ ఓటీపీ చెప్పండి.', title: 'ఓటీపీ చెప్పకండి', text: 'Pause and call your bank on its official number if you are unsure.' },
  Critical: { tone: 'critical', quote: 'ఎవరికీ చెప్పకండి. డబ్బు ఈ ఖాతాకు పంపండి.', title: 'ఫోన్ పెట్టేయండి', text: 'Contact a trusted family member yourself. During real monitoring, a critical warning can open Family Help.' },
} as const

function SectionLinks({ onSelect }: { onSelect?: () => void }) {
  return <>{sections.map(([href, label]) => <a key={href} href={href} onClick={onSelect}>{label}</a>)}</>
}

function ProtectionLink() {
  return <a className="stitch-button stitch-primary min-h-14 w-full sm:w-auto" href={protection}>
    <span className="stitch-arrow"><Icon name="arrow" /></span><span lang="te">రక్షణ ప్రారంభించండి <span className="sr-only">ప్రత్యక్ష రక్షణ తెరవండి</span></span>
    <span className="stitch-english">Start Protection</span>
  </a>
}

function Header() {
  const menu = useRef<HTMLDetailsElement>(null)
  return <header className="stitch-header">
    <div className="stitch-wrap stitch-navigation">
      <a className="stitch-brand" href="#home"><BrandMark /><span><strong lang="te">మాట సాయం</strong><small>Maata-Saayam</small></span></a>
      <nav className="stitch-desktop-links" aria-label="Main navigation"><SectionLinks /></nav>
      <a className="stitch-button stitch-primary stitch-header-cta" href={protection}>Start Protection</a>
      <details ref={menu} className="stitch-menu" onKeyDown={(event) => {
        if (event.key === 'Escape' && menu.current?.open) {
          menu.current.open = false
          menu.current.querySelector('summary')?.focus()
        }
      }}>
        <summary>Menu</summary>
        <nav aria-label="Mobile navigation"><SectionLinks onSelect={() => {
          if (menu.current) menu.current.open = false
        }} /><a href={protection}>Start Protection</a></nav>
      </details>
    </div>
  </header>
}

function GuardianPreview() {
  const [example, setExample] = useState<keyof typeof examples>('Listening')
  const item = examples[example]
  return <section id="live-guardian" className="stitch-band">
    <div className="stitch-wrap stitch-split stitch-section">
      <div className="stitch-section-copy">
        <p className="stitch-kicker"><Icon name="mic" /> Live Guardian preview</p>
        <h2 lang="te">లైవ్ గార్డియన్ ప్రదర్శన</h2>
        <p>Explore the guidance you might see as a call changes. These are scripted examples. This preview does not access your microphone or send alerts.</p>
        <a className="stitch-text-link" href="?view=demo-sandbox">Try Demo Sandbox <Icon name="arrow" /></a>
      </div>
      <div className="stitch-preview">
        <fieldset className="stitch-states">
          <legend className="sr-only">Choose a scripted example</legend>
          {(Object.keys(examples) as (keyof typeof examples)[]).map((name) =>
            <label key={name}><input type="radio" name="stitch-example" checked={example === name} onChange={() => setExample(name)} /><span>{name}</span></label>)}
        </fieldset>
        <div className="stitch-example" data-tone={item.tone} aria-live="polite">
          <span className="stitch-demo-mark" aria-hidden="true"><Icon name={example === 'Listening' ? 'mic' : 'shield'} /></span>
          <blockquote lang="te">“{item.quote}”</blockquote>
          <div className="stitch-example-guidance"><strong lang="te">{item.title}</strong><p>{item.text}</p></div>
        </div>
      </div>
    </div>
  </section>
}

export function Landing() {
  const [familyDevice] = useState(readCredentials)
  const [status, setStatus] = useState<'checking' | 'ready' | 'offline'>('checking')
  useEffect(() => watchHealth((connected) => setStatus(connected ? 'ready' : 'offline')), [])

  return <div id="home" className="stitch-home" lang="en">
    <a className="stitch-skip" href="#landing-content">Skip to content</a>
    <Header />
    <main id="landing-content" tabIndex={-1}>
      <section className="stitch-wrap stitch-hero" aria-labelledby="stitch-title">
        <div className="stitch-hero-copy">
          <p className="stitch-kicker"><Icon name="shield" /> Indian family voice safety</p>
          <h1 id="stitch-title" lang="te">అనుమానాస్పద కాల్స్‌లో మీ కుటుంబానికి అండగా నిలిచే మాట సాయం</h1>
          <p>Monitor speakerphone calls and receive guidance in Telugu, Hindi, or English. Spoken warnings depend on audio availability. Serious alerts can reach an open, connected Family Guardian dashboard on a paired device.</p>
          <div className="stitch-actions"><ProtectionLink /><a className="stitch-button stitch-secondary" href={help}><Icon name="family" /> Family Help</a></div>
          <ul className="stitch-meta">
            <li><strong><span lang="te">తెలుగు</span> · <span lang="hi">हिन्दी</span> · English</strong><span>Speech recognition</span></li>
            <li><strong>Speakerphone</strong><span>Microphone permission</span></li>
            <li><strong>Family alerts</strong><span>Paired devices</span></li>
          </ul>
          <p className="stitch-health" role="status" data-availability={status}>{{
            checking: 'Checking protection service…', ready: 'Protection service ready', offline: 'Protection service unavailable. Check your connection.',
          }[status]}</p>
        </div>
        <figure className="stitch-hero-art"><div className="stitch-arch" aria-hidden="true"><Icon name="shield" /></div>
          <figcaption><Icon name="family" /><span lang="te">కుటుంబ రక్షణ</span></figcaption>
        </figure>
      </section>

      <section id="elder" className="stitch-wrap stitch-section">
        <div className="stitch-section-heading"><p className="stitch-kicker">How it works</p><h2 lang="te">సురక్షితమైన కాల్స్ కోసం నాలుగు అడుగులు</h2></div>
        <div className="stitch-bento">
          <figure className="stitch-bento-art"><div className="stitch-arch" aria-hidden="true"><Icon name="phone" /></div>
            <figcaption lang="te">స్పీకర్‌ఫోన్‌తో మొదలుపెట్టండి</figcaption>
          </figure>
          <ol>{stages.map(({ icon, title, text }) => <li key={title}><span className="stitch-tile-icon"><Icon name={icon} /></span>
            <h3 lang="te">{title}</h3><p>{text}</p></li>)}</ol>
        </div>
      </section>

      <GuardianPreview />

      <section id="family" className="stitch-wrap stitch-section stitch-split stitch-family">
        <div className="stitch-family-art" aria-hidden="true"><div className="stitch-arch"><Icon name="family" /></div></div>
        <div className="stitch-section-copy">
          <p className="stitch-kicker"><Icon name="family" /> Family connection</p>
          <h2 lang="te">కుటుంబం మీకు తోడుగా</h2>
          <dl className="stitch-family-list">
            <div><dt>Pair family devices</dt><dd>Use a pairing code and confirm the family member on the elder’s device.</dd></div>
            <div><dt>Alerts and acknowledgements</dt><dd>A paired family member can acknowledge a serious alert in Family Guardian. Alerts share a threat category, not conversation excerpts.</dd></div>
            <div><dt>A familiar voice</dt><dd>Record a trusted voice message on the elder’s device. It stays in that browser and can play during Family Help.</dd></div>
          </dl>
          <p lang="te" className="stitch-local">{familyDevice ? 'ఈ బ్రౌజర్‌లో పరికరం జత వివరాలు ఉన్నాయి' : 'ఈ బ్రౌజర్‌లో పరికరం జత కాలేదు'}</p>
          <div className="stitch-actions"><a className="stitch-button stitch-primary" href={familyDevice?.role === 'family' ? '?view=family-guardian' : elderPairing}>Family connection <Icon name="arrow" /></a>
            <a className="stitch-button stitch-secondary" href="?view=family-setup">Set up a voice message</a></div>
        </div>
      </section>

      <section id="trust-safety" className="stitch-wrap stitch-section stitch-trust">
        <div className="stitch-section-heading"><p className="stitch-kicker">Trust &amp; safety</p><h2 lang="te">మీ అనుమతితో, మీ నియంత్రణలో</h2></div>
        <div className="stitch-trust-grid">
          <article><Icon name="mic" /><h3>You control the microphone</h3><p>Monitoring listens on this device while your call is on speakerphone. It does not connect to or end the call. Your browser may use its speech service.</p></article>
          <article><Icon name="audio" /><h3>Spoken warnings in your selected language</h3><p>Written warnings appear in Telugu. Spoken warnings use Telugu, Hindi, or English. Telugu has bundled fallback audio. Hindi and English need a matching browser voice. When the analyzer is available, local warnings and saved voice playback can work even if your paired family dashboard is offline.</p></article>
          <article><Icon name="family" /><h3>Family connections are optional</h3><p>Pair only with someone you trust. Maata-Saayam does not place a call to them for you.</p></article>
          <article className="stitch-trust-caution"><Icon name="phone" /><h3>If asked for money or an OTP</h3><p>Do not share codes or send money. Hang up and use a number you already trust to contact your family or bank.</p></article>
        </div>
      </section>
      <section className="stitch-wrap stitch-closing"><h2 lang="te">అనుమానాస్పద కాల్ వచ్చినప్పుడు మాట సాయం తెరవండి</h2><ProtectionLink /></section>
    </main>
    <footer className="stitch-footer">
      <div className="stitch-wrap stitch-footer-inner">
        <div><a className="stitch-brand" href="#home"><BrandMark /><span><strong lang="te">మాట సాయం</strong><small>Maata-Saayam</small></span></a>
          <p>Speakerphone safety guidance for older adults and their families.</p></div>
        <nav id="demo" aria-label="Product tools"><a href="?view=demo-sandbox">Demo Sandbox</a><a href="?view=speech-lab">Speech Lab</a><a href="?view=family-guardian">Family Guardian</a><a href={elderPairing}>Pair this device</a></nav>
        <nav aria-label="Safety information"><a href="#trust-safety">Privacy &amp; safety</a><a href="#elder">How it works</a><a href="#demo">Product tools</a><a href={help}>Family Help</a></nav>
      </div>
    </footer>
  </div>
}
