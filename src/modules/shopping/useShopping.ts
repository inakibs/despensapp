import { useLoad } from '@/shared/composables/useLoad'
import { findByName, tidy, type Item, type Product } from './shopping'
import { shoppingRepository as repository } from './shoppingRepository'

/** La lista de compra de un hogar. */
export function useShopping(householdId: string) {
  const state = useLoad(async () => {
    const [listId, products, categories] = await Promise.all([
      repository.listId(householdId),
      repository.products(householdId),
      repository.categories(),
    ])
    return { listId, items: await repository.items(listId), products, categories }
  })

  // Recarga sin pasar por «Cargando», para no parpadear en cada toque.
  async function refresh() {
    const current = state.data.value
    if (current) state.data.value = { ...current, items: await repository.items(current.listId) }
  }

  /** Tocar un producto: lo añade; si ya estaba pendiente, lo quita de la lista. */
  async function pick(product: Product) {
    const current = state.data.value
    if (!current) return
    const existing = findByName(current.items, product.name, (item) => item.name_snapshot)
    if (existing?.status === 'pending') await repository.setStatus(existing.id, 'removed')
    else if (existing) await repository.setStatus(existing.id, 'pending')
    else
      await repository.add(current.listId, {
        name: product.name,
        categoryId: product.categoryId,
        ...(product.source === 'catalog'
          ? { catalogId: product.id }
          : { householdProductId: product.id }),
      })
    await refresh()
  }

  async function create(name: string, categoryId: string) {
    const current = state.data.value
    const clean = tidy(name)
    if (!current || !clean) return
    const known = findByName(current.products, clean, (product) => product.name)
    if (known) return pick(known)
    const id = await repository.createProduct(householdId, clean, categoryId)
    const product: Product = { id, name: clean, categoryId, source: 'household' }
    state.data.value = { ...current, products: [...current.products, product] }
    await pick(product)
  }

  return {
    ...state,
    pick,
    create,
    async toggle(item: Item) {
      await repository.setStatus(item.id, item.status === 'pending' ? 'purchased' : 'pending')
      await refresh()
    },
    async remove(item: Item) {
      await repository.remove(item.id)
      await refresh()
    },
  }
}
