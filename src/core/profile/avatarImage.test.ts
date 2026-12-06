import { describe, expect, it } from 'vitest'
import { imageProblem, squareCrop } from './avatarImage'

describe('foto de perfil', () => {
  it('recorta el cuadrado central', () => {
    expect(squareCrop(800, 600)).toEqual({ x: 100, y: 0, side: 600 })
    expect(squareCrop(600, 800)).toEqual({ x: 0, y: 100, side: 600 })
  })

  it('explica el motivo concreto del rechazo', () => {
    expect(imageProblem({ type: 'image/svg+xml', size: 10 })).toMatch('formato')
    expect(imageProblem({ type: 'image/png', size: 11 * 1024 * 1024 })).toMatch('10 MB')
    expect(imageProblem({ type: 'image/jpeg', size: 54_000 })).toBeNull()
  })
})
