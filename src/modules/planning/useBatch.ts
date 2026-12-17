import { ref, shallowRef } from 'vue'
import { useAction } from '@/shared/composables/useAction'
import { planningRepository as repository } from './planningRepository'
import { addDays, type Plan, type Session, type Task } from './planning'
import { isoDate } from './planning'

const SAVE_ERROR = 'No se pudo guardar el cambio. Inténtalo de nuevo.'

/** Checklist de preparación (batch cooking) de la semana que empieza en `start`. */
export function useBatch(householdId: string, start: Date) {
  const plan = shallowRef<Plan | null>(null)
  const session = shallowRef<Session | null>(null)
  const tasks = shallowRef<Task[]>([])
  const loading = ref(true)
  const failed = ref(false)
  const { busy, error, run } = useAction()

  async function load() {
    loading.value = true
    failed.value = false
    try {
      plan.value = await repository.planCovering(householdId, start)
      session.value = plan.value ? await repository.session(plan.value.id) : null
      tasks.value = session.value ? await repository.tasks(session.value.id) : []
    } catch {
      failed.value = true
    } finally {
      loading.value = false
    }
  }

  const create = () =>
    run(async () => {
      if (!plan.value) return
      const id = await repository.createSession(plan.value.id, isoDate(addDays(start, 6)))
      session.value = { id, session_date: isoDate(addDays(start, 6)) }
      tasks.value = await repository.tasks(id)
    }, SAVE_ERROR)

  /** Marca al instante y deshace si el servidor falla. */
  async function toggle(task: Task) {
    const before = tasks.value
    tasks.value = before.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t))
    const ok = await run(() => repository.setDone(task.id, !task.done), SAVE_ERROR)
    if (!ok) tasks.value = before
  }

  const add = (title: string) =>
    run(async () => {
      if (!session.value) return
      const position = tasks.value.reduce((max, t) => Math.max(max, t.position), -1) + 1
      await repository.addTask(session.value.id, householdId, title, position)
      tasks.value = await repository.tasks(session.value.id)
    }, SAVE_ERROR)

  const remove = (id: string) =>
    run(async () => {
      await repository.removeTask(id)
      tasks.value = tasks.value.filter((t) => t.id !== id)
    }, SAVE_ERROR)

  void load()
  return { plan, session, tasks, loading, failed, busy, error, load, create, toggle, add, remove }
}
