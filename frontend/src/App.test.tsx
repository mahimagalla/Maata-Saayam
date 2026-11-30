import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import { App } from './App'
import { checkHealth } from './health'
import { browserSpeechProvider } from './speech/browserSpeech'
import { SpeechLab } from './speech/SpeechLab'
import { FamilyRescuePanel } from './family/FamilyRescuePanel'

test('renders three navigation targets and a connection status', () => {
  const html = renderToStaticMarkup(<App />)
  for (const id of ['elder', 'family', 'demo']) {
    expect(html).toContain(`href="#${id}"`)
    expect(html).toContain(`id="${id}"`)
  }
  expect(html).toContain('role="status"')
  expect(html).toContain('lang="te"')
  expect(html).toContain('href="?view=speech-lab"')
  expect(html).toContain('href="?view=live-guardian"')
  expect(html).toContain('href="?view=family-setup"')
  expect(html).toContain('href="?view=family-guardian&amp;device=elder"')
  expect(html.indexOf('ప్రత్యక్ష రక్షణ తెరవండి')).toBeLessThan(html.indexOf('id="elder"'))
  expect(html).not.toMatch(/\/stitch\/(?:hero|family|speakerphone)\.jpg/)
  expect(html).toContain('src="/maata-mark.svg"')
  expect(html).toContain('min-h-14 w-full')
})

test('landing labels scripted examples and keeps protection on the real application route', () => {
  const html = renderToStaticMarkup(<App />)
  expect(html).toContain('These are scripted examples.')
  expect(html).toContain('This preview does not access your microphone or send alerts.')
  expect(html.match(/name="stitch-example"/g)).toHaveLength(3)
  expect(html).toContain('href="?view=live-guardian#family-help"')
})

test('renders the demo route and returns a useful message for unknown views', () => {
  const location = { search: '?view=demo-sandbox' }
  vi.stubGlobal('window', { location })
  try {
    expect(renderToStaticMarkup(<App />)).toContain('Demo Sandbox')
    location.search = '?view=unknown'
    expect(renderToStaticMarkup(<App />)).toContain('Page not found')
  } finally {
    vi.unstubAllGlobals()
  }
})

test('Live Guardian exposes elder pairing and the deep link opens the Telugu code form', () => {
  const location = { search: '?view=live-guardian' }
  vi.stubGlobal('window', { location })
  try {
    const live = renderToStaticMarkup(<App />)
    expect(live).toContain('కుటుంబ పరికరం జత')
    expect(live).toContain('href="?view=family-guardian&amp;device=elder"')
    expect(live).toContain('కుటుంబ సహాయం')
    expect(live).toContain('aria-describedby="guardian-consent"')
    expect(live).toContain('మైక్రోఫోన్ అనుమతి')
    expect(live).toContain('aria-hidden="true" class="mic-mark guardian-dial" data-capturing="false"')
    expect(live).not.toContain('guardian-sound-symbol')
    expect(live).toContain('class="guardian-dial-engraving"')
    expect(live).toContain('class="guardian-capture-dot"')
    expect(live.match(/<dt>మైక్రోఫోన్ అనుమతి<\/dt>/g)).toHaveLength(1)
    expect(live).toContain('<dt>మైక్రోఫోన్ ఇప్పుడు వింటోందా?</dt>')
    expect(live).not.toContain('guardian-instrument-top')
    expect(live).toContain('id="family-help"')
    expect(live.indexOf('<details')).toBeGreaterThan(live.indexOf('కుటుంబ సహాయం'))
    location.search = '?view=family-guardian&device=elder'
    const pairing = renderToStaticMarkup(<App />)
    expect(pairing).toContain('id="pair-code"')
    expect(pairing).toContain('కుటుంబ పేరును చూడండి')
    expect(pairing).not.toContain('Generate pairing code')
  } finally {
    vi.unstubAllGlobals()
  }
})

test('landing distinguishes locally saved pairing from a verified online connection', () => {
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ role: 'elder', token: 'test credential' }) })
  try {
    const html = renderToStaticMarkup(<App />)
    expect(html).toContain('ఈ బ్రౌజర్‌లో పరికరం జత వివరాలు ఉన్నాయి')
    expect(html).toContain('href="?view=live-guardian#family-help"')
    expect(html).not.toContain('test credential')
  } finally {
    vi.unstubAllGlobals()
  }
})

test('Speech Lab exposes three languages and a fallback when recognition is unavailable', () => {
  const html = renderToStaticMarkup(<SpeechLab provider={browserSpeechProvider(undefined)} />)
  for (const locale of ['te-IN', 'hi-IN', 'en-IN']) {
    expect(html).toContain(`value="${locale}"`)
  }
  expect(html).toContain('This browser does not expose speech recognition.')
  expect(html).toContain('Sample transcript')
  expect(html).toContain('disabled="">Start microphone')
})

test('puts rescue playback and dismissal before the full message', () => {
  const html = renderToStaticMarkup(<FamilyRescuePanel rescue={{
    displayName: 'అబ్బాయి', message: 'Complete safety message', loading: false, playing: false, failed: true, incoming: false,
  }} onRepeat={() => {}} onDismiss={() => {}} />)
  expect(html).toContain('aria-labelledby="family-rescue-title"')
  expect(html).toContain('role="alert"')
  expect(html.indexOf('సందేశం మళ్లీ వినండి')).toBeLessThan(html.indexOf('Complete safety message'))
  expect(html.indexOf('సందేశాన్ని మూసి కొనసాగించండి')).toBeLessThan(html.indexOf('Complete safety message'))
})

test('offline Live Guardian offers a Telugu text demo without starting the microphone', () => {
  vi.stubGlobal('window', { location: { search: '?view=live-guardian' } })
  vi.stubGlobal('navigator', { onLine: false })
  try {
    const html = renderToStaticMarkup(<App />)
    expect(html).toContain('ఇంటర్నెట్ కనెక్షన్ లేదు.')
    expect(html).toContain('guardian-test-text')
    expect(html).toContain('నమూనా సంభాషణ చూడండి')
    expect(html).toContain('disabled="">సాయం')
  } finally {
    vi.unstubAllGlobals()
  }
})

test('only accepts a successful health response with the expected status', async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({ status: 'ok' }))
    .mockResolvedValueOnce(Response.json({ status: 'ok' }, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ status: 'unknown' }))
    .mockRejectedValueOnce(new TypeError('Connection failed'))
  vi.stubGlobal('fetch', fetch)
  const { signal } = new AbortController()

  try {
    await expect(checkHealth(signal)).resolves.toBe(true)
    await expect(checkHealth(signal)).resolves.toBe(false)
    await expect(checkHealth(signal)).resolves.toBe(false)
    await expect(checkHealth(signal)).resolves.toBe(false)
    expect(fetch).toHaveBeenCalledWith('/api/health', { signal, cache: 'no-store' })
  } finally {
    vi.unstubAllGlobals()
  }
})
