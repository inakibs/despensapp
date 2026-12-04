import { describe, expect, it } from 'vitest'
import { checkImage, squareCrop } from './avatarImage'

describe('foto de perfil', () => {
  it('recorta el cuadrado central', () => {
    expect(squareCrop(800, 600)).toEqual({ x: 100, y: 0, side: 600 })
    expect(squareCrop(600, 800)).toEqual({ x: 0, y: 100, side: 600 })
  })

  it.each([
    { type: 'image/svg+xml', size: 10 },
    { type: 'image/png', size: 11 * 1024 * 1024 },
  ])('rechaza $type de $size bytes', (file) => {
    expect(() => checkImage(file)).toThrow()
  })
})
