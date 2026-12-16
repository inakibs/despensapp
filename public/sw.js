// Service worker mínimo. Solo cachea lo estático del propio origen: nunca datos del hogar
// (las peticiones a Supabase son de otro origen y no se interceptan) ni respuestas con sesión.
const STATIC = 'despensapp-static-v1'
const SHELL = 'despensapp-shell-v1'

self.addEventListener('install', () => {
  // Sin skipWaiting automático: la app avisa y el usuario decide cuándo actualizar.
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') void self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = [STATIC, SHELL]
      for (const key of await caches.keys()) if (!keep.includes(key)) await caches.delete(key)
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return

  // Archivos con hash: inmutables, primero caché.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.open(STATIC).then(async (cache) => {
        const hit = await cache.match(req)
        if (hit) return hit
        const res = await fetch(req)
        if (res.ok) {
          const copy = res.clone()
          void cache.put(req, copy)
        }
        return res
      }),
    )
    return
  }

  // Navegación: red primero; sin conexión, la última pantalla base guardada.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            void caches.open(SHELL).then((c) => c.put('/index.html', copy))
          }
          return res
        })
        .catch(async () => (await caches.match('/index.html')) ?? Response.error()),
    )
  }
})

// Avisos push: el texto llega genérico desde el servidor; aquí solo se muestra.
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = {}
  }
  const title = typeof data.title === 'string' && data.title ? data.title : 'Despensapp'
  const body = typeof data.body === 'string' ? data.body : ''
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      data: { url: '/avisos' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const open = all.find((c) => new URL(c.url).origin === self.location.origin)
      if (open) {
        await open.focus()
        if ('navigate' in open) await open.navigate('/avisos')
        return
      }
      await self.clients.openWindow('/avisos')
    })(),
  )
})
