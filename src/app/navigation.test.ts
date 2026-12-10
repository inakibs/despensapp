import { describe, expect, it } from 'vitest'
import { sideGroups, tabItems } from './navigation'

const labels = (inHousehold: boolean) => [
  ...tabItems(inHousehold).map((item) => item.label),
  ...sideGroups(inHousehold).flatMap((group) => group.items.map((item) => item.label)),
]

describe('navegación', () => {
  it('no ofrece secciones de hogar en el espacio personal', () => {
    for (const label of ['Hogar', 'Miembros', 'Tareas']) expect(labels(false)).not.toContain(label)
  })

  it('en personal no hay compra ni organización', () => {
    for (const label of ['Compra', 'Compras', 'Despensa'])
      expect(labels(false)).not.toContain(label)
  })

  it('nunca muestra los módulos sin aprobar', () => {
    expect(labels(true).join()).not.toMatch(/Gastos|Salud/)
  })

  it('deja sin enlace lo que aún no existe', () => {
    const side = sideGroups(true).flatMap((group) => group.items)
    expect(side.find((item) => item.label === 'Tareas')?.route).toBeUndefined()
    expect(side.find((item) => item.label === 'Recetas')?.route).toBe('recipes')
    expect(tabItems(true).find((item) => item.label === 'Despensa')?.route).toBe('pantry')
  })
})
