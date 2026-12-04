import { parseEnv } from '@/infrastructure/supabase/env'

/** Mensaje con los nombres de las variables que faltan o no valen; nunca sus valores. */
export function configError(source: Record<string, unknown> = import.meta.env): string {
  try {
    parseEnv(source)
    return ''
  } catch (error) {
    return error instanceof Error ? error.message : 'Configuración de Supabase no válida'
  }
}
