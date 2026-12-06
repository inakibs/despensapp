import { describe, expect, it } from 'vitest'
import {
  canCreate,
  filterProducts,
  findByName,
  splitItems,
  tidy,
  type Item,
  type Product,
} from './shopping'

const item = (name: string, updated_at: string, status: Item['status'] = 'purchased'): Item => ({
  id: name,
  name_snapshot: name,
  note: null,
  status,
  purchased_at: null,
  updated_at,
  product_categories: null,
})
const product = (name: string, categoryId = 'c1'): Product => ({
  id: name,
  name,
  categoryId,
  source: 'catalog',
})

describe('compra', () => {
  it('reconoce un producto sin importar mayúsculas, acentos ni espacios', () => {
    expect(findByName(['Plátanos'], '  platanos ', (name) => name)).toBe('Plátanos')
    expect(findByName(['Pan'], 'Pan de molde', (name) => name)).toBeUndefined()
  })

  it('separa pendientes y ordena lo comprado o quitado más reciente primero', () => {
    const { pending, recent } = splitItems([
      item('a', '2026-01-01'),
      item('b', '2026-03-01', 'pending'),
      item('c', '2026-02-01', 'removed'),
    ])
    expect(pending.map((i) => i.id)).toEqual(['b'])
    expect(recent.map((i) => i.id)).toEqual(['c', 'a'])
  })

  it('busca por texto y categoría, con los que empiezan por el texto primero', () => {
    const all = [product('Salsa de tomate'), product('Tomates'), product('Pan', 'c2')]
    expect(filterProducts(all, null, 'tomat').map((p) => p.name)).toEqual([
      'Tomates',
      'Salsa de tomate',
    ])
    expect(filterProducts(all, 'c2', '').map((p) => p.name)).toEqual(['Pan'])
    // Con texto, la categoría elegida no limita la búsqueda.
    expect(filterProducts(all, 'c2', 'tomat')).toHaveLength(2)
  })

  it('solo ofrece crear lo que no existe', () => {
    const all = [product('Leche')]
    expect(canCreate(all, ' leche ')).toBe(false)
    expect(canCreate(all, 'Quinoa')).toBe(true)
    expect(canCreate(all, '   ')).toBe(false)
  })

  it('ordena el nombre nuevo', () => {
    expect(tidy('  quinoa   roja ')).toBe('Quinoa roja')
  })
})
