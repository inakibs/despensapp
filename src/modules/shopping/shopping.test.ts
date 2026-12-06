import { describe, expect, it } from 'vitest'
import { findByName, splitItems, type Item } from './shopping'

const item = (name: string, purchased_at: string | null): Item => ({
  id: name,
  name_snapshot: name,
  note: null,
  status: purchased_at ? 'purchased' : 'pending',
  purchased_at,
  product_categories: null,
})

describe('compra', () => {
  it('reconoce un producto sin importar mayúsculas, acentos ni espacios', () => {
    expect(findByName(['Plátanos'], '  platanos ', (name) => name)).toBe('Plátanos')
    expect(findByName(['Pan'], 'Pan de molde', (name) => name)).toBeUndefined()
  })

  it('separa pendientes y ordena lo comprado más reciente primero', () => {
    const { pending, recent } = splitItems([
      item('a', '2026-01-01'),
      item('b', null),
      item('c', '2026-02-01'),
    ])
    expect(pending.map((i) => i.id)).toEqual(['b'])
    expect(recent.map((i) => i.id)).toEqual(['c', 'a'])
  })
})
