import { useAction } from '@/shared/composables/useAction'
import { useLoad } from '@/shared/composables/useLoad'
import { petsRepository as repository, type PetInput } from './petsRepository'

const SAVE_ERROR = 'No se pudo guardar el cambio. Inténtalo de nuevo.'

export function usePets(householdId: string) {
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
    create: (p: PetInput) => act(() => repository.create(householdId, p)),
    archive: (id: string) => act(() => repository.archive(id)),
    addAppointment: (id: string, reason: string, at: string, place: string) =>
      act(() => repository.addAppointment(id, reason, at, place)),
    setAppointment: (id: string, status: 'done' | 'cancelled') =>
      act(() => repository.setAppointment(id, status)),
    addReminder: (id: string, title: string, due: string) =>
      act(() => repository.addReminder(id, title, due)),
    setReminder: (id: string, done: boolean) => act(() => repository.setReminder(id, done)),
  }
}
