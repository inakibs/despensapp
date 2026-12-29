import { useAction } from '@/shared/composables/useAction'
import { useLoad } from '@/shared/composables/useLoad'
import { recipesRepository as repository } from './recipesRepository'

/** Biblioteca pública y, si la persona es moderadora, el acceso a la cola. */
export function useLibrary() {
  return useLoad(async () => {
    const [recipes, moderator] = await Promise.all([
      repository.library(),
      repository.isModerator().catch(() => false),
    ])
    return { recipes, moderator }
  })
}

/** Cola de moderación: solo recetas públicas con reportes abiertos. */
export function useModeration() {
  const state = useLoad(() => repository.moderationQueue())
  const { busy, error, run } = useAction()
  return {
    ...state,
    busy,
    error,
    resolve: (id: string, action: 'restore' | 'remove') =>
      run(async () => {
        await repository.moderate(id, action)
        await state.load()
      }, 'No se pudo guardar la decisión. Inténtalo de nuevo.'),
  }
}
