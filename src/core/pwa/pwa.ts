import { ref } from 'vue'

/** Hay una versión nueva descargada esperando a que el usuario decida. */
export const updateReady = ref(false)
/** Sin conexión según el navegador. */
export const offline = ref(typeof navigator !== 'undefined' && navigator.onLine === false)

let waiting: ServiceWorker | null = null

export function markWaiting(worker: ServiceWorker | null) {
  waiting = worker
  updateReady.value = worker !== null
}

/** Pide al service worker nuevo que tome el control; la página se recarga al cambiar. */
export function applyUpdate() {
  waiting?.postMessage({ type: 'SKIP_WAITING' })
}

/** Observa una instalación: avisa solo si ya había un service worker controlando la página. */
export function watchRegistration(reg: ServiceWorkerRegistration, hasController: boolean) {
  if (reg.waiting && hasController) markWaiting(reg.waiting)
  reg.addEventListener('updatefound', () => {
    const next = reg.installing
    if (!next) return
    next.addEventListener('statechange', () => {
      if (next.state === 'installed' && hasController) markWaiting(next)
    })
  })
}

export function registerPwa() {
  window.addEventListener('online', () => (offline.value = false))
  window.addEventListener('offline', () => (offline.value = true))
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  let reloading = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return
    reloading = true
    window.location.reload()
  })
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => watchRegistration(reg, navigator.serviceWorker.controller !== null))
      .catch(() => undefined)
  })
}
