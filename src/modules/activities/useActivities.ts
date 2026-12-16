import { onScopeDispose, ref } from 'vue'
import { useAction } from '@/shared/composables/useAction'
import { useLoad } from '@/shared/composables/useLoad'
import { activitiesRepository as repository } from './activitiesRepository'
import { isDue } from './activities'

const SAVE_ERROR = 'No se pudo guardar el cambio. Inténtalo de nuevo.'

export function useActivities(householdId: string) {
  const state = useLoad(() => repository.list(householdId))
  const { busy, error, run } = useAction()
  const now = ref(Date.now())
  let reloading = false

  // El reloj solo pinta; al vencer una, se pide al servidor que la cierre y se recarga.
  const timer = setInterval(() => {
    now.value = Date.now()
    const due = state.data.value?.some((a) => isDue(a, now.value))
    if (due && !reloading) {
      reloading = true
      void repository
        .list(householdId)
        .then((list) => (state.data.value = list))
        .catch(() => undefined)
        .finally(() => (reloading = false))
    }
  }, 1000)
  onScopeDispose(() => clearInterval(timer))

  const act = (action: () => Promise<unknown>) =>
    run(async () => {
      await action()
      await state.load()
    }, SAVE_ERROR)
  return {
    ...state,
    busy,
    error,
    now,
    start: (title: string, icon: string, minutes: number, watch: boolean) =>
      act(() => repository.start(householdId, title, icon, minutes, watch)),
    close: (id: string, action: 'finish' | 'cancel') => act(() => repository.close(id, action)),
  }
}
