import { browserSpeechProvider } from './speech/browserSpeech'
import { SpeechLab } from './speech/SpeechLab'
import { LiveGuardian } from './guardian/LiveGuardian'
import { FamilySetup } from './family/FamilySetup'
import { FamilyGuardian } from './alerts/FamilyGuardian'
import { Landing } from './landing/Landing'
import { DemoSandbox } from './demo/DemoSandbox'
import { ScreenNav } from './ui/Design'

export function App() {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search)
    const view = params.get('view')
    if (view === 'speech-lab') return <SpeechLab provider={browserSpeechProvider(window)} />
    if (view === 'live-guardian') return <LiveGuardian provider={browserSpeechProvider(window)} />
    if (view === 'family-setup') return <FamilySetup />
    if (view === 'family-guardian') return <FamilyGuardian initialRole={params.get('device') === 'elder' ? 'elder' : 'family'} />
    if (view === 'demo-sandbox') return <DemoSandbox />
    if (view !== null) return <main lang="en" className="page space-y-5">
      <ScreenNav lang="en" label="Back to Maata-Saayam" />
      <section className="surface space-y-3">
        <h1 className="text-3xl font-bold">Page not found</h1>
        <p>Use the home page to find Live Guardian, Family Setup, Family Guardian or the Demo Sandbox.</p>
      </section>
    </main>
  }
  return <Landing />
}
