import { describe, expect, it } from 'vitest'
import { parseEnv } from './env'

const url = 'http://127.0.0.1:54321'
const jwt = (role: string) => `x.${btoa(JSON.stringify({ role }))}.y`
const env = (key: string) => ({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key })

describe('parseEnv', () => {
  it.each(['sb_publishable_test', jwt('anon')])('acepta una clave publicable', (key) => {
    expect(parseEnv(env(key)).VITE_SUPABASE_PUBLISHABLE_KEY).toBe(key)
  })

  it.each(['', 'sb_secret_test', jwt('service_role'), 'x.%%%.y'])(
    'rechaza claves vacías o privilegiadas (%s)',
    (key) => {
      expect(() => parseEnv(env(key))).toThrow('VITE_SUPABASE_PUBLISHABLE_KEY')
    },
  )

  it('no filtra el valor de la clave en el error', () => {
    expect(() => parseEnv(env('sb_secret_nofiltrar'))).not.toThrow(/nofiltrar/)
  })
})
