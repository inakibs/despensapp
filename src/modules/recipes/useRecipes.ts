import { useAction } from '@/shared/composables/useAction'
import { useLoad } from '@/shared/composables/useLoad'
import { catalogRepository } from '@/shared/catalogRepository'
import { inContext } from './recipes'
import { recipesRepository as repository, type RecipeInput } from './recipesRepository'

const SAVE_ERROR = 'No se pudo guardar el cambio. Inténtalo de nuevo.'

/** Recetas visibles en el hogar activo (privadas propias + del hogar). */
export function useRecipes(householdId: string) {
  const state = useLoad(async () => {
    const [all, products] = await Promise.all([
      repository.list(),
      catalogRepository.products(householdId),
    ])
    return { recipes: inContext(all, householdId), products }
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
    setPublication: (id: string, propose: boolean) =>
      act(() => repository.setPublication(id, propose)),
  }
}
