// El token sobrevive al paso por el inicio de sesión, solo en esta pestaña.
const KEY = 'invitation'

export function keepToken(token: string) {
  try {
    sessionStorage.setItem(KEY, token)
  } catch {
    // Habrá que abrir el enlace otra vez.
  }
}

export function pendingToken(): string | null {
  try {
    return sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function forgetToken() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Nada que borrar.
  }
}
