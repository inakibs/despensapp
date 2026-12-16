import { onMounted, ref } from 'vue'
import { useAction } from '@/shared/composables/useAction'
import { keysOf, pushState, urlBase64ToBytes, type PushState } from './push'
import { pushRepository } from './pushRepository'

const KEY = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) ?? ''
const ERROR = 'No se pudo cambiar el aviso en este dispositivo. Inténtalo de nuevo.'

async function currentSubscription() {
  if (!('serviceWorker' in navigator)) return null
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription()) ?? null
}

export function usePush() {
  const state = ref<PushState>('unsupported')
  const { busy, error, run } = useAction()

  async function refresh() {
    const ua = navigator.userAgent
    state.value = pushState({
      hasApis: 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
      isIos: /iPad|iPhone|iPod/.test(ua),
      standalone:
        window.matchMedia('(display-mode: standalone)').matches ||
        (navigator as unknown as { standalone?: boolean }).standalone === true,
      permission: 'Notification' in window ? Notification.permission : 'unsupported',
      subscribed: (await currentSubscription()) !== null,
      hasKey: KEY !== '',
    })
  }

  // El permiso del navegador solo se pide aquí, tras pulsar «Activar avisos».
  const enable = () =>
    run(async () => {
      const permission = await Notification.requestPermission()
      if (permission === 'granted') {
        const reg = await navigator.serviceWorker.ready
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToBytes(KEY),
          }))
        await pushRepository.subscribe(keysOf(sub))
      }
      await refresh()
    }, ERROR)

  const disable = () =>
    run(async () => {
      const sub = await currentSubscription()
      if (sub) {
        await pushRepository.unsubscribe(sub.endpoint)
        await sub.unsubscribe()
      }
      await refresh()
    }, ERROR)

  onMounted(refresh)
  return { state, busy, error, enable, disable }
}
