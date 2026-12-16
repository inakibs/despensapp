/** Estado del permiso de avisos en este dispositivo, tal y como se explica al usuario. */
export type PushState =
  | 'unsupported' // el navegador no lo admite
  | 'needs-install' // iPhone/iPad: solo funciona con la app instalada
  | 'unconfigured' // falta la clave pública del servidor
  | 'default' // aún no se ha preguntado
  | 'denied' // bloqueado en el navegador
  | 'granted' // permiso concedido pero sin suscripción guardada
  | 'subscribed'

export interface Env {
  hasApis: boolean
  isIos: boolean
  standalone: boolean
  permission: NotificationPermission | 'unsupported'
  subscribed: boolean
  hasKey: boolean
}

export function pushState(e: Env): PushState {
  if (e.isIos && !e.standalone) return 'needs-install'
  if (!e.hasApis || e.permission === 'unsupported') return 'unsupported'
  if (!e.hasKey) return 'unconfigured'
  if (e.permission === 'denied') return 'denied'
  if (e.permission === 'granted') return e.subscribed ? 'subscribed' : 'granted'
  return 'default'
}

/** Clave pública VAPID (base64url) → bytes, como exige `pushManager.subscribe`. */
export function urlBase64ToBytes(value: string) {
  const padded = value + '='.repeat((4 - (value.length % 4)) % 4)
  const raw = atob(padded.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

export interface SubscriptionKeys {
  endpoint: string
  p256dh: string
  auth: string
}

const b64url = (buf: ArrayBuffer | null) =>
  buf
    ? btoa(String.fromCharCode(...new Uint8Array(buf)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '')
    : ''

export function keysOf(sub: PushSubscription): SubscriptionKeys {
  return {
    endpoint: sub.endpoint,
    p256dh: b64url(sub.getKey('p256dh')),
    auth: b64url(sub.getKey('auth')),
  }
}

export const STATE_TEXT: Record<PushState, string> = {
  unsupported: 'Este navegador no admite avisos en el móvil. Los verás dentro de la app.',
  'needs-install':
    'En iPhone hace falta instalar la app: Compartir → Añadir a pantalla de inicio. Después podrás activar los avisos.',
  unconfigured: 'Los avisos al móvil aún no están configurados en este entorno.',
  default: 'Aún no has activado los avisos en este dispositivo.',
  denied:
    'Los avisos están bloqueados. Permite las notificaciones de este sitio en los ajustes del navegador.',
  granted: 'El permiso está concedido, pero este dispositivo aún no está registrado.',
  subscribed: 'Avisos activados en este dispositivo.',
}
