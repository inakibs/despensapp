import { beforeEach, describe, expect, it, vi } from 'vitest'
import { applyUpdate, markWaiting, updateReady, watchRegistration } from './pwa'

function fakeWorker(state = 'installing') {
  const listeners: Record<string, () => void> = {}
  return {
    state,
    postMessage: vi.fn(),
    addEventListener: (name: string, fn: () => void) => (listeners[name] = fn),
    fire: (name: string) => listeners[name]?.(),
  }
}
function fakeReg(waiting: unknown = null) {
  const listeners: Record<string, () => void> = {}
  return {
    waiting,
    installing: null as unknown,
    addEventListener: (name: string, fn: () => void) => (listeners[name] = fn),
    fire: (name: string) => listeners[name]?.(),
  }
}

describe('pwa', () => {
  beforeEach(() => markWaiting(null))

  it('avisa si ya había una versión esperando y la página estaba controlada', () => {
    const w = fakeWorker('installed')
    watchRegistration(fakeReg(w) as unknown as ServiceWorkerRegistration, true)
    expect(updateReady.value).toBe(true)
  })
  it('no avisa en la primera instalación', () => {
    const reg = fakeReg()
    const w = fakeWorker()
    watchRegistration(reg as unknown as ServiceWorkerRegistration, false)
    reg.installing = w
    reg.fire('updatefound')
    w.state = 'installed'
    w.fire('statechange')
    expect(updateReady.value).toBe(false)
  })
  it('avisa cuando una versión nueva termina de instalarse', () => {
    const reg = fakeReg()
    const w = fakeWorker()
    watchRegistration(reg as unknown as ServiceWorkerRegistration, true)
    reg.installing = w
    reg.fire('updatefound')
    w.state = 'installed'
    w.fire('statechange')
    expect(updateReady.value).toBe(true)
  })
  it('actualizar pide al worker en espera que tome el control', () => {
    const w = fakeWorker('installed')
    markWaiting(w as unknown as ServiceWorker)
    applyUpdate()
    expect(w.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
  })
})
