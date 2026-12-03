export const PASSWORD_HINT = 'Mínimo 8 caracteres, con letras y números.'

/** Debe coincidir con `password_requirements` de Supabase, que es quien lo impone. */
export function passwordError(password: string): string | undefined {
  const valid = password.length >= 8 && /[a-z]/i.test(password) && /\d/.test(password)
  return valid ? undefined : 'Usa al menos 8 caracteres, con letras y números.'
}

/** Solo rutas internas, para no redirigir a otros sitios tras entrar. */
export function safeRedirect(target: unknown): string {
  return typeof target === 'string' && /^\/(?![/\\])/.test(target) ? target : '/'
}

/** Supabase devuelve los errores de un enlace de correo en la query o en el hash. */
export function hasLinkError(url: string): boolean {
  const { search, hash } = new URL(url)
  return [search, hash.slice(1)].some((part) => new URLSearchParams(part).has('error'))
}
