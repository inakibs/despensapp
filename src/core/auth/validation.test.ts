import { describe, expect, it } from 'vitest'
import { hasLinkError, passwordError, safeRedirect } from './validation'

describe('passwordError', () => {
  it.each(['corta1', 'sololetras', '12345678'])('rechaza %s', (value) => {
    expect(passwordError(value)).toBeDefined()
  })
  it('acepta letras y números', () => expect(passwordError('ejemplo123')).toBeUndefined())
})

describe('safeRedirect', () => {
  it.each(['//evil.test', 'https://evil.test', '/\\evil.test', undefined, ['/a']])(
    'descarta %s',
    (value) => expect(safeRedirect(value)).toBe('/'),
  )
  it('conserva rutas internas', () => expect(safeRedirect('/perfil')).toBe('/perfil'))
})

describe('hasLinkError', () => {
  it.each(['http://a.test/x?error=access_denied', 'http://a.test/x#error=access_denied'])(
    'detecta %s',
    (url) => expect(hasLinkError(url)).toBe(true),
  )
  it('ignora enlaces correctos', () => expect(hasLinkError('http://a.test/x?code=1')).toBe(false))
})
