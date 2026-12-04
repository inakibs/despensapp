/** Espacio elegido en este navegador. Solo es una preferencia: no concede permisos. */
const key = (userId: string) => `context:${userId}`

export function readContext(userId: string): string | null {
  try {
    return localStorage.getItem(key(userId))
  } catch {
    return null
  }
}

/** null = espacio personal. */
export function saveContext(userId: string, householdId: string | null) {
  try {
    if (householdId) localStorage.setItem(key(userId), householdId)
    else localStorage.removeItem(key(userId))
  } catch {
    // Sin almacenamiento disponible se vuelve al espacio personal.
  }
}
