import { useAction } from '@/shared/composables/useAction'
import { useLoad } from '@/shared/composables/useLoad'
import { householdRepository } from '@/core/households/householdRepository'
import { tasksRepository as repository } from './tasksRepository'
import type { TaskInput } from './tasks'

const SAVE_ERROR = 'No se pudo guardar el cambio. Inténtalo de nuevo.'

export function useTasks(householdId: string) {
  const state = useLoad(async () => {
    const [occurrences, members] = await Promise.all([
      repository.list(householdId),
      householdRepository.members(householdId),
    ])
    return { occurrences, members }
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
    create: (input: TaskInput) => act(() => repository.create(householdId, input)),
    close: (id: string, action: 'done' | 'skip') => act(() => repository.close(id, action)),
    reschedule: (id: string, date: string) => act(() => repository.reschedule(id, date)),
    archive: (taskId: string) => act(() => repository.archive(taskId)),
  }
}
