import { isValidElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, test, vi } from 'vitest'
import { DemoSandbox } from './DemoSandbox'
import { playTeluguWarning } from '../guardian/warningAudio'
import { playFamilyRescue } from '../family/rescueAudio'
import { readFamilyVoice } from '../family/familyVoiceStore'

const hooks = vi.hoisted(() => ({ index: 0, states: [] as unknown[], playback: { current: null } }))
vi.mock('react', async (load) => ({
  ...await load<typeof import('react')>(),
  useEffect: () => {},
  useRef: () => hooks.playback,
  useState: (initial: unknown) => {
    const index = hooks.index++
    if (!(index in hooks.states)) hooks.states[index] = initial
    return [hooks.states[index], (value: unknown) => { hooks.states[index] = value }]
  },
}))
vi.mock('../guardian/warningAudio', async (load) => ({
  ...await load<typeof import('../guardian/warningAudio')>(), playTeluguWarning: vi.fn().mockResolvedValue(undefined),
}))
vi.mock('../family/rescueAudio', async (load) => ({
  ...await load<typeof import('../family/rescueAudio')>(), playFamilyRescue: vi.fn().mockResolvedValue(undefined),
}))
vi.mock('../family/familyVoiceStore', () => ({ readFamilyVoice: vi.fn() }))

function render() {
  hooks.index = 0
  return DemoSandbox()
}

function findAction(node: ReactNode, label: string): (() => void) | undefined {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findAction(child, label)
      if (found) return found
    }
  }
  if (isValidElement<{ children?: ReactNode; onClick?: () => void; disabled?: boolean }>(node)) {
    const { children, onClick, disabled } = node.props
    if (node.type === 'button' && (children === label || (Array.isArray(children) && children.includes(label)))) {
      return disabled ? undefined : onClick
    }
    return findAction(children, label)
  }
}

function click(label: string) {
  const action = findAction(render(), label)
  expect(action, label).toBeTypeOf('function')
  action?.()
}

afterEach(() => {
  hooks.states = []
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

test('walks through the scam, plays real audio adapters, and keeps all external actions isolated', async () => {
  const mic = vi.fn()
  const recognition = vi.fn()
  const fetch = vi.fn()
  const socket = vi.fn()
  const open = vi.fn()
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: mic } })
  vi.stubGlobal('window', { SpeechRecognition: recognition, webkitSpeechRecognition: recognition, open })
  vi.stubGlobal('fetch', fetch)
  vi.stubGlobal('WebSocket', socket)
  expect(renderToStaticMarkup(render())).toContain('Incoming call')
  click('Answer demo call')
  click('Continue conversation')
  expect(renderToStaticMarkup(render())).toContain('Caution')
  click('Hear the next turn')
  expect(playTeluguWarning).toHaveBeenCalledOnce()
  expect(renderToStaticMarkup(render())).toContain('surface space-y-2 critical')
  click('Continue to critical pressure')
  expect(playFamilyRescue).toHaveBeenCalledWith(null, expect.any(AbortSignal), expect.any(Function), true)
  expect(readFamilyVoice).not.toHaveBeenCalled()
  await Promise.resolve()
  const voice = { displayName: 'Test family', message: 'Test message', audio: new Blob(['voice']) }
  vi.mocked(readFamilyVoice).mockResolvedValueOnce(voice)
  click('Play this browser’s saved family message')
  await vi.waitFor(() => {
    expect(playFamilyRescue).toHaveBeenLastCalledWith(voice, expect.any(AbortSignal), expect.any(Function), true)
  })
  click('Acknowledge in demo')
  expect(renderToStaticMarkup(render())).toContain('Family acknowledgement shown to the elder')
  click('End call and see recovery')
  const recovery = renderToStaticMarkup(render())
  expect(recovery).toContain('1930')
  expect(recovery).not.toMatch(/href="(?:tel:|https?:)/)
  for (const spy of [mic, recognition, fetch, socket, open]) expect(spy).not.toHaveBeenCalled()
})

test('the genuine call ends quietly and can restart', () => {
  click('Genuine call')
  click('Answer demo call')
  expect(renderToStaticMarkup(render())).toContain('surface space-y-2 safe')
  click('Continue conversation')
  expect(renderToStaticMarkup(render())).toContain('surface space-y-2 safe')
  click('Continue conversation')
  const finished = renderToStaticMarkup(render())
  expect(finished).toContain('surface space-y-2 safe')
  expect(finished).toContain('triggered no warning or family alert')
  expect(playTeluguWarning).not.toHaveBeenCalled()
  expect(playFamilyRescue).not.toHaveBeenCalled()
  click('Restart call')
  expect(renderToStaticMarkup(render())).toContain('Answer demo call')
})
