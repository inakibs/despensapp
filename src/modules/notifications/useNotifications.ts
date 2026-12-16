import { useAction } from '@/shared/composables/useAction'
import { useLoad } from '@/shared/composables/useLoad'
import { notificationsRepository as repository } from './notificationsRepository'
import { defaultPreferences, type Preferences } from './notifications'

const SAVE_ERROR = 'No se pudo guardar el cambio. Inténtalo de nuevo.'

export function useNotifications(householdId: string) {
  const state = useLoad(() => repository.list(householdId))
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
    markRead: (id: string) => act(() => repository.markRead(id)),
    markAllRead: () => act(() => repository.markAllRead(householdId)),
  }
}

export function usePreferences() {
  const state = useLoad(async () => (await repository.preferences()) ?? defaultPreferences())
  const { busy, error, run } = useAction()
  return {
    ...state,
    busy,
    error,
    save: (p: Preferences) =>
      run(async () => {
        await repository.savePreferences(p)
      }, SAVE_ERROR),
  }
}
