import { z } from 'zod'

// La CSP no permite eval; evita que zod intente compilar validadores.
z.config({ jitless: true })

/** Las claves secret y service_role omiten RLS: jamás pueden llegar al navegador. */
export function isPrivilegedKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true
  const payload = key.split('.')[1]
  if (!payload) return false
  try {
    const claims: unknown = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
    return (claims as { role?: unknown }).role !== 'anon'
  } catch {
    return true
  }
}

const schema = z.object({
  VITE_SUPABASE_URL: z.url(),
  VITE_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .min(1)
    .refine((key) => !isPrivilegedKey(key), 'Solo se admite la clave publicable'),
})

export function parseEnv(source: Record<string, unknown>) {
  const result = schema.safeParse(source)
  if (!result.success) {
    // Solo nombres de variables: nunca sus valores.
    const names = result.error.issues.map((issue) => issue.path.join('.')).join(', ')
    throw new Error(`Configuración de Supabase no válida: ${names}`)
  }
  return result.data
}
