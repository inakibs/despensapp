import { ref, shallowRef } from 'vue'
import { useAction } from '@/shared/composables/useAction'
import { catalogRepository } from '@/shared/catalogRepository'
import { recipesRepository } from '@/modules/recipes/recipesRepository'
import { inContext } from '@/modules/recipes/recipes'
import { shoppingRepository } from '@/modules/shopping/shoppingRepository'
import { findByName, type Product } from '@/shared/catalog'
import { planningRepository as repository } from './planningRepository'
import { addDays, weekStart, type Entry, type Plan, type ShoppingLine } from './planning'

const SAVE_ERROR = 'No se pudo guardar el cambio. Inténtalo de nuevo.'

/** Menú semanal del hogar. El plan se crea al añadir la primera entrada. */
export function usePlanning(householdId: string) {
  const start = ref(weekStart(new Date()))
  const plan = shallowRef<Plan | null>(null)
  const entries = shallowRef<Entry[]>([])
  const recipes = shallowRef<Awaited<ReturnType<typeof recipesRepository.list>>>([])
  const loading = ref(true)
  const failed = ref(false)
  const { busy, error, run } = useAction()

  async function load() {
    loading.value = true
    failed.value = false
    try {
      const [found, all] = await Promise.all([
        repository.weekPlan(householdId, start.value),
        recipesRepository.list(),
      ])
      plan.value = found
      entries.value = found ? await repository.entries(found.id) : []
      recipes.value = inContext(all, householdId)
    } catch {
      failed.value = true
    } finally {
      loading.value = false
    }
  }

  async function shift(weeks: number) {
    start.value = addDays(start.value, weeks * 7)
    await load()
  }

  const addEntry = (entry: {
    recipeId: string | null
    title: string
    date: string
    meal: string
    servings: number
  }) =>
    run(async () => {
      plan.value ??= await repository.createPlan(householdId, start.value)
      await repository.addEntry(plan.value.id, householdId, entry)
      entries.value = await repository.entries(plan.value.id)
    }, SAVE_ERROR)

  const removeEntry = (id: string) =>
    run(async () => {
      await repository.removeEntry(id)
      entries.value = entries.value.filter((e) => e.id !== id)
    }, SAVE_ERROR)

  /** Líneas del menú agrupadas, con posible stock. No modifica la despensa. */
  const preview = async (): Promise<ShoppingLine[] | null> => {
    const current = plan.value
    if (!current) return null
    let lines: ShoppingLine[] | null = null
    await run(async () => {
      lines = await repository.shopping(current.id)
    }, 'No se pudo preparar la lista. Inténtalo de nuevo.')
    return lines
  }

  /** Añade a la compra las líneas elegidas. Marcar comprado nunca crea stock. */
  const addToShopping = (lines: ShoppingLine[]) =>
    run(async () => {
      const [products, categories, listId] = await Promise.all([
        catalogRepository.products(householdId),
        catalogRepository.categories(),
        shoppingRepository.listId(householdId),
      ])
      const fallback = categories.find((c) => c.slug === 'otros')?.id ?? categories[0]?.id
      for (const line of lines) {
        const product: Product | undefined =
          products.find((p) => p.id === (line.catalog_product_id ?? line.household_product_id)) ??
          findByName(products, line.name, (p) => p.name)
        const categoryId = product?.categoryId ?? fallback
        if (!categoryId) continue
        await shoppingRepository.add(listId, {
          name: product?.name ?? line.name,
          categoryId,
          ...(product?.source === 'catalog' ? { catalogId: product.id } : {}),
          ...(product?.source === 'household' ? { householdProductId: product.id } : {}),
        })
      }
    }, 'No se pudo añadir a la compra. Inténtalo de nuevo.')

  void load()
  return {
    start,
    plan,
    entries,
    recipes,
    loading,
    failed,
    busy,
    error,
    load,
    shift,
    addEntry,
    removeEntry,
    preview,
    addToShopping,
  }
}
