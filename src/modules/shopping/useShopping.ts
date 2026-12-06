import { sessionUserId } from '@/core/auth/session'
import { useLoad } from '@/shared/composables/useLoad'
import { findByName, type Item } from './shopping'
import { shoppingRepository as repository } from './shoppingRepository'

/** La lista de un espacio. Sin hogar = la personal. */
export function useShopping(householdId: string | undefined) {
  const state = useLoad(async () => {
    const userId = sessionUserId.value
    if (!userId) throw new Error('Sin sesión')
    const listId = await repository.listId(householdId ? { householdId } : { userId })
    const [items, products] = await Promise.all([repository.items(listId), repository.products()])
    return { listId, items, products }
  })

  // Recarga sin pasar por el estado «Cargando», para no parpadear en cada toque.
  async function refresh() {
    const current = state.data.value
    if (current) state.data.value = { ...current, items: await repository.items(current.listId) }
  }

  return {
    ...state,
    async add(name: string) {
      const current = state.data.value
      const trimmed = name.trim()
      if (!current || !trimmed) return
      const existing = findByName(current.items, trimmed, (item) => item.name_snapshot)
      if (existing) await repository.setStatus(existing.id, 'pending')
      else
        await repository.add(
          current.listId,
          trimmed,
          findByName(current.products, trimmed, (product) => product.name),
        )
      await refresh()
    },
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
