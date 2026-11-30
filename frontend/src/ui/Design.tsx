import type { ReactNode } from 'react'

type IconName = 'shield' | 'mic' | 'family' | 'audio' | 'back' | 'arrow' | 'phone' | 'lab' | 'heart'

const paths: Record<IconName, ReactNode> = {
  shield: <><path d="m12 3 8 3v5c0 5-3.3 8-8 10-4.7-2-8-5-8-10V6z"/><path d="m9 12 2 2 4-4"/></>,
  mic: <><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v3m-3 0h6"/></>,
  family: <><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2m1-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v2"/></>,
  audio: <><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12"/></>,
  back: <path d="m11 6-6 6 6 6m-6-6h14"/>,
  arrow: <path d="m13 6 6 6-6 6m6-6H5"/>,
  phone: <path d="M8 3H5a2 2 0 0 0-2 2c0 9 7 16 16 16a2 2 0 0 0 2-2v-3l-5-2-2 2a13 13 0 0 1-6-6l2-2z"/>,
  lab: <path d="M9 4h6m-5 0v6l-5 8a1 1 0 0 0 1 2h12a1 1 0 0 0 1-2l-5-8V4m-6 11h8"/>,
  heart: <path d="M12 20 4.5 13a5 5 0 0 1 7.5-6 5 5 0 0 1 7.5 6z"/>,
}

export function Icon({ name }: { name: IconName }) {
  return <svg aria-hidden="true" className="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

export function BrandMark() {
  return <img className="maata-mark" alt="" width="42" height="42" src="/maata-mark.svg" />
}

export function ScreenNav({ href = './', label = 'ముఖ్య తెరకు వెళ్ళండి', lang = 'te' }: {
  href?: string; label?: string; lang?: string
}) {
  return <nav className="screen-nav" aria-label={lang === 'te' ? 'తెర మార్గం' : 'Page navigation'}>
    <a href={href} lang={lang}><Icon name="back" />{label}</a>
    <span className="wordmark" aria-hidden="true"><BrandMark /> Maata-Saayam</span>
  </nav>
}
