/** Espacio elegido en este navegador. Solo es una preferencia: no concede permisos. */
const key = (userId: string) => `context:${userId}`
export const PERSONAL = 'personal'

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
    localStorage.setItem(key(userId), householdId ?? PERSONAL)
  } catch {
    // Sin almacenamiento disponible se usa el primer hogar.
  }
}

/** Olvida la elección: se vuelve al primer hogar, si hay alguno. */
export function clearContext(userId: string) {
  try {
    localStorage.removeItem(key(userId))
  } catch {
    // Nada que borrar.
  }
}
