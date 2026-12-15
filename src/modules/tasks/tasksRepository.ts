import { z } from 'zod'
import { getSupabase } from '@/infrastructure/supabase/client'
import { occurrenceSchema, type TaskInput } from './tasks'

const SELECT =
  'id, task_id, due_date, status, completed_at, completed_by, household_tasks(title, description, priority, recurrence, recurrence_every, task_assignments(user_id))'

async function rpc(name: string, args: Record<string, unknown>) {
  const { data, error } = await getSupabase().rpc(name, args)
  if (error) throw error
  return data
}

export const tasksRepository = {
  /** Pendientes y las últimas cerradas del hogar. */
  async list(householdId: string) {
    const db = getSupabase().from('task_occurrences')
    const [open, closed] = await Promise.all([
      db.select(SELECT).eq('household_id', householdId).eq('status', 'pending').order('due_date'),
      getSupabase()
        .from('task_occurrences')
        .select(SELECT)
        .eq('household_id', householdId)
        .in('status', ['done', 'skipped'])
        .order('completed_at', { ascending: false })
        .limit(30),
    ])
    if (open.error) throw open.error
    if (closed.error) throw closed.error
    return z.array(occurrenceSchema).parse([...open.data, ...closed.data])
  },
  create: (householdId: string, input: TaskInput) =>
    rpc('task_create', {
      p_household: householdId,
      p_title: input.title,
      p_description: input.description,
      p_priority: input.priority,
      p_due: input.due,
      p_recurrence: input.recurrence,
      p_every: input.every,
      p_assignees: input.assignees,
    }),
  close: (occurrenceId: string, action: 'done' | 'skip') =>
    rpc('task_close', { p_occurrence: occurrenceId, p_action: action }),
  reschedule: (occurrenceId: string, date: string) =>
    rpc('task_reschedule', { p_occurrence: occurrenceId, p_date: date }),
  archive: (taskId: string) => rpc('task_archive', { p_task: taskId }),
}
