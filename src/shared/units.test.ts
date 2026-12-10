import { describe, expect, it } from 'vitest'
import { compatible, convert, formatQuantity, toBase } from './units'

describe('unidades', () => {
  it('pasa a unidad base', () => {
    expect(toBase(2, 'kg')).toEqual({ quantity: 2000, unit: 'g' })
    expect(toBase(0.5, 'L')).toEqual({ quantity: 500, unit: 'ml' })
    expect(toBase(2, 'cda')).toEqual({ quantity: 30, unit: 'ml' })
    expect(toBase(3, 'ud')).toEqual({ quantity: 3, unit: 'ud' })
  })
  it('convierte solo dentro de la misma familia', () => {
    expect(convert(1500, 'g', 'kg')).toBe(1.5)
    expect(convert(2, 'L', 'ml')).toBe(2000)
    expect(convert(1, 'cda', 'cdta')).toBe(3)
    expect(convert(1, 'kg', 'L')).toBeNull()
    expect(compatible('g', 'kg')).toBe(true)
    expect(compatible('ud', 'g')).toBe(false)
  })
  it('da formato legible', () => {
    expect(formatQuantity(1500, 'g')).toBe('1,5 kg')
    expect(formatQuantity(250, 'ml')).toBe('250 ml')
    expect(formatQuantity(0.25, 'kg')).toBe('250 g')
    expect(formatQuantity(2.5, 'ud')).toBe('2,5 ud')
  })
})
