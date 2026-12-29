import { useAction } from '@/shared/composables/useAction'
import { useLoad } from '@/shared/composables/useLoad'
import { catalogRepository } from '@/shared/catalogRepository'
import { inContext, libraryErrorMessage } from './recipes'
import { recipesRepository as repository, type RecipeInput } from './recipesRepository'

const SAVE_ERROR = 'No se pudo guardar el cambio. Inténtalo de nuevo.'
const PUBLISH_ERROR = 'No se pudo publicar la receta. Inténtalo de nuevo.'

/**
 * Recetas visibles en el hogar activo (privadas propias + del hogar). Con `focusId`, carga además
 * esa receta si no está en el hogar (una de la biblioteca pública).
 */
export function useRecipes(householdId: string, focusId?: string) {
  const state = useLoad(async () => {
    const [all, products] = await Promise.all([
      repository.list(),
      catalogRepository.products(householdId),
    ])
    const recipes = inContext(all, householdId)
    const focus =
      focusId && !recipes.some((r) => r.id === focusId) ? await repository.get(focusId) : null
    const published = focusId ? await repository.publishedCopy(focusId) : null
    return { recipes, products, focus, published }
  })
  const { busy, error, run } = useAction()

  const act = (action: () => Promise<unknown>) =>
    run(async () => {
      await action()
      await state.load()
    }, SAVE_ERROR)

  return {
    ...state,
    busy,
    error,
    create: async (input: RecipeInput) => {
      let id: string | null = null
      const ok = await run(async () => {
        id = await repository.create(input)
      }, SAVE_ERROR)
      return ok ? id : null
    },
    update: (id: string, input: RecipeInput) => act(() => repository.update(id, input)),
    archive: (id: string) => act(() => repository.archive(id)),
    setFavorite: (id: string, on: boolean) => act(() => repository.setFavorite(id, on)),
    publish: (id: string, author: string) =>
      run(
        async () => {
          await repository.publish(id, author)
          await state.load()
        },
        (cause) => libraryErrorMessage(cause, PUBLISH_ERROR),
      ),
    unpublish: (id: string) => act(() => repository.unpublish(id)),
    saveCopy: async (id: string) => {
      let copy: string | null = null
      const ok = await run(
        async () => {
          copy = await repository.saveCopy(id, householdId)
        },
        (cause) => libraryErrorMessage(cause, SAVE_ERROR),
      )
      return ok ? copy : null
    },
    report: (id: string, reason: string, detail: string) =>
      run(
        () => repository.report(id, reason, detail),
        (cause) => libraryErrorMessage(cause, 'No se pudo enviar el reporte.'),
      ),
  }
}
