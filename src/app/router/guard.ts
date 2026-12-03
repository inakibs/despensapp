import type { RouteLocationNormalized, RouteLocationRaw } from 'vue-router'

/** Solo mejora la navegación. La autorización real es la RLS de la base de datos. */
export function authGuard(
  to: Pick<RouteLocationNormalized, 'meta' | 'fullPath'>,
  userId: string | null,
): true | RouteLocationRaw {
  if (to.meta.requiresAuth && !userId) return { name: 'login', query: { redirect: to.fullPath } }
  if (to.meta.guestOnly && userId) return { name: 'home' }
  return true
}
