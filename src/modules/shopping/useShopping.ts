import { ref } from 'vue'
import { describe } from '@/shared/composables/useAction'
import { useLoad } from '@/shared/composables/useLoad'
import { findByName, tidy, type Item, type Product } from './shopping'
import { shoppingRepository as repository } from './shoppingRepository'

const SAVE_ERROR = 'No se pudo guardar el cambio. Actualiza e inténtalo de nuevo.'

/**
 * La lista de compra de un hogar.
 * Los cambios se ven al instante (optimista) y se guardan por detrás, en orden.
 * Si un guardado falla se vuelve a leer la lista del servidor y se avisa.
 */
export function useShopping(householdId: string) {
  const state = useLoad(async () => {
    const [listId, products, categories] = await Promise.all([
      repository.listId(householdId),
      repository.products(householdId),
      repository.categories(),
    ])
    return { listId, items: await repository.items(listId), products, categories }
  })
  const error = ref('')

  let queue: Promise<void> = Promise.resolve()
  let pending = 0
  let version = 0
  let temp = 0
  const realIds = new Map<string, string>()

  const idOf = (id: string) => realIds.get(id) ?? id

  function setItems(change: (items: Item[]) => Item[]) {
    const current = state.data.value
    if (current) state.data.value = { ...current, items: change(current.items) }
  }

  // Lectura de fondo: solo se aplica si nadie ha cambiado nada mientras tanto.
  async function reconcile() {
    const current = state.data.value
    if (!current) return
    const seen = version
    const items = await repository.items(current.listId)
    const latest = state.data.value
    if (latest && seen === version && pending === 0) state.data.value = { ...latest, items }
  }

  /** Aplica el cambio ya en pantalla y encola el guardado. */
  function mutate(optimistic: (items: Item[]) => Item[], write: () => Promise<void>) {
    version++
    error.value = ''
    setItems(optimistic)
    pending++
    queue = queue
      .then(write)
      .catch((cause: unknown) => {
        if (import.meta.env.DEV) console.warn('Guardado fallido', describe(cause))
        error.value = SAVE_ERROR
        version++
      })
      .then(async () => {
        pending--
        if (pending === 0) await reconcile().catch(() => {})
      })
  }

  const patch = (id: string, status: Item['status']) => (items: Item[]) =>
    items.map((item) =>
      item.id === id ? { ...item, status, updated_at: new Date().toISOString() } : item,
    )

  function setStatus(item: Item, status: Item['status']) {
    mutate(patch(item.id, status), () => repository.setStatus(idOf(item.id), status))
  }

  /** Tocar un producto: lo añade; si ya estaba pendiente, lo quita de la lista. */
  function pick(product: Product) {
    const current = state.data.value
    if (!current) return
    const existing = findByName(current.items, product.name, (item) => item.name_snapshot)
    if (existing) return setStatus(existing, existing.status === 'pending' ? 'removed' : 'pending')
    const id = `tmp-${++temp}`
    const icon = current.categories.find((c) => c.id === product.categoryId)?.icon
    const entry: Item = {
      id,
      name_snapshot: product.name,
      note: null,
      status: 'pending',
      purchased_at: null,
      updated_at: new Date().toISOString(),
      product_categories: icon ? { icon } : null,
    }
    mutate(
      (items) => [...items, entry],
      async () => {
        const realId = await repository.add(current.listId, {
          name: product.name,
          categoryId: product.categoryId,
          ...(product.source === 'catalog'
            ? { catalogId: product.id }
            : { householdProductId: product.id }),
        })
        realIds.set(id, realId)
      },
    )
  }

  /** Crear un producto del hogar exige esperar su id; después se añade al instante. */
  async function create(name: string, categoryId: string) {
    const current = state.data.value
    const clean = tidy(name)
    if (!current || !clean) return
    const known = findByName(current.products, clean, (product) => product.name)
    if (known) return pick(known)
    try {
      const id = await repository.createProduct(householdId, clean, categoryId)
      const product: Product = { id, name: clean, categoryId, source: 'household' }
      const latest = state.data.value
      if (latest) state.data.value = { ...latest, products: [...latest.products, product] }
      pick(product)
    } catch (cause) {
      if (import.meta.env.DEV) console.warn('Creación fallida', describe(cause))
      error.value = SAVE_ERROR
    }
  }

  return {
    ...state,
    error,
    pick,
    create,
    toggle: (item: Item) => setStatus(item, item.status === 'pending' ? 'purchased' : 'pending'),
  }
}
