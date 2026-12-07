import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Item, Product } from './shopping'

const repo = vi.hoisted(() => ({
  listId: vi.fn(),
  products: vi.fn(),
  categories: vi.fn(),
  items: vi.fn(),
  add: vi.fn(),
  setStatus: vi.fn(),
  createProduct: vi.fn(),
}))
vi.mock('./shoppingRepository', () => ({ shoppingRepository: repo }))

const { useShopping } = await import('./useShopping')

const leche: Product = { id: 'p1', name: 'Leche', categoryId: 'c1', source: 'catalog' }
const row = (name: string, status: Item['status']): Item => ({
  id: name,
  name_snapshot: name,
  note: null,
  status,
  purchased_at: null,
  updated_at: '2026-01-01T00:00:00Z',
  product_categories: null,
})

async function setup() {
  let shopping!: ReturnType<typeof useShopping>
  mount(
    defineComponent({
      setup() {
        shopping = useShopping('h1')
        return () => h('div')
      },
    }),
  )
  await flushPromises()
  return shopping
}

beforeEach(() => {
  vi.clearAllMocks()
  repo.listId.mockResolvedValue('l1')
  repo.products.mockResolvedValue([leche])
  repo.categories.mockResolvedValue([{ id: 'c1', slug: 'x', name: 'X', icon: '🥛' }])
  repo.items.mockResolvedValue([])
  repo.add.mockResolvedValue('real-1')
  repo.setStatus.mockResolvedValue(undefined)
})

describe('lista de compra optimista', () => {
  it('muestra el producto al instante, sin esperar al servidor', async () => {
    const shopping = await setup()
    let finish!: (id: string) => void
    repo.add.mockReturnValue(new Promise<string>((resolve) => (finish = resolve)))
    shopping.pick(leche)
    expect(shopping.data.value?.items.map((i) => i.name_snapshot)).toEqual(['Leche'])
    expect(shopping.data.value?.items[0]?.status).toBe('pending')
    finish('real-1')
    await flushPromises()
  })

  it('tocar uno pendiente lo marca como quitado y guarda ese estado', async () => {
    repo.items.mockResolvedValue([row('Leche', 'pending')])
    const shopping = await setup()
    shopping.pick(leche)
    expect(shopping.data.value?.items[0]?.status).toBe('removed')
    await flushPromises()
    expect(repo.setStatus).toHaveBeenCalledWith('Leche', 'removed')
  })

  it('usa el id real al cambiar un producto recién añadido', async () => {
    const shopping = await setup()
    shopping.pick(leche)
    const added = shopping.data.value?.items[0]
    if (!added) throw new Error('sin producto')
    shopping.toggle(added)
    await flushPromises()
    expect(repo.setStatus).toHaveBeenCalledWith('real-1', 'purchased')
  })

  it('si falla el guardado avisa y vuelve a leer la lista del servidor', async () => {
    const shopping = await setup()
    repo.add.mockRejectedValue(new Error('boom'))
    shopping.pick(leche)
    await flushPromises()
    expect(shopping.error.value).toContain('No se pudo guardar')
    expect(shopping.data.value?.items).toEqual([])
  })
})
