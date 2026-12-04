import { describe, expect, it } from 'vitest'
import { configError } from './configError'

describe('configError', () => {
  it('queda vacío con una configuración válida', () => {
    const env = {
      VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
    }
    expect(configError(env)).toBe('')
  })

  it('nombra las variables que faltan', () => {
    expect(configError({})).toMatch(/VITE_SUPABASE_URL.*VITE_SUPABASE_PUBLISHABLE_KEY/)
  })
})
