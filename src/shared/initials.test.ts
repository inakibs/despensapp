import { describe, expect, it } from 'vitest'
import { initials } from '@/shared/initials'

describe('initials', () => {
  it.each([
    ['Ane Ejemplo Más', 'AE'],
    ['  iker ', 'I'],
    ['', '?'],
    [null, '?'],
  ])('%s -> %s', (name, expected) => expect(initials(name)).toBe(expected))
})
