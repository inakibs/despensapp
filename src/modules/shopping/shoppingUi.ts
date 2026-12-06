import { ref, watch } from 'vue'

interface Saved {
  open: boolean
  categoryId: string | null
  draft: string
}

const key = (householdId: string) => `shopping-ui:${householdId}`

function read(householdId: string): Saved {
  try {
    const raw = JSON.parse(
      localStorage.getItem(key(householdId)) ?? 'null',
    ) as Partial<Saved> | null
    return {
      open: raw?.open === true,
      categoryId: typeof raw?.categoryId === 'string' ? raw.categoryId : null,
      draft: typeof raw?.draft === 'string' ? raw.draft.slice(0, 80) : '',
    }
  } catch {
    return { open: false, categoryId: null, draft: '' }
  }
}

/** Estado de la barra de compra (catálogo abierto, categoría y texto) que sobrevive a recargas. */
export function useShoppingUi(householdId: string) {
  const saved = read(householdId)
  const open = ref(saved.open || saved.draft !== '')
  const categoryId = ref(saved.categoryId)
  const query = ref(saved.draft)
  watch([open, categoryId, query], () => {
    try {
      const value: Saved = { open: open.value, categoryId: categoryId.value, draft: query.value }
      localStorage.setItem(key(householdId), JSON.stringify(value))
    } catch {
      // Sin almacenamiento, la barra funciona igual pero no recuerda.
    }
  })
  return { open, categoryId, query }
}
