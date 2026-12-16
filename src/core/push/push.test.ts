import { describe, expect, it } from 'vitest'
import { pushState, urlBase64ToBytes, type Env } from './push'

const base: Env = {
  hasApis: true,
  isIos: false,
  standalone: false,
  permission: 'default',
  subscribed: false,
  hasKey: true,
}
const st = (over: Partial<Env>) => pushState({ ...base, ...over })

describe('push', () => {
  it('iPhone sin instalar pide instalar primero', () => {
    expect(st({ isIos: true })).toBe('needs-install')
    expect(st({ isIos: true, standalone: true })).toBe('default')
  })
  it('detecta los estados del permiso', () => {
    expect(st({ hasApis: false })).toBe('unsupported')
    expect(st({ hasKey: false })).toBe('unconfigured')
    expect(st({ permission: 'denied' })).toBe('denied')
    expect(st({ permission: 'granted' })).toBe('granted')
    expect(st({ permission: 'granted', subscribed: true })).toBe('subscribed')
    expect(st({})).toBe('default')
  })
  it('convierte la clave base64url a bytes', () => {
    expect(Array.from(urlBase64ToBytes('AQID'))).toEqual([1, 2, 3])
    expect(Array.from(urlBase64ToBytes('-_8'))).toEqual([251, 255])
  })
})
