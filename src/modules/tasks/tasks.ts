import { z } from 'zod'
import { addDays, isoDate, parseIso } from '@/modules/planning/planning'

export const PRIORITIES = [
  { value: 'low', label: 'Baja' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'Alta' },
] as const
export type Priority = (typeof PRIORITIES)[number]['value']

export const RECURRENCES = [
  { value: 'none', label: 'No se repite', unit: '' },
  { value: 'daily', label: 'Cada día', unit: 'día' },
  { value: 'weekly', label: 'Cada semana', unit: 'semana' },
  { value: 'monthly', label: 'Cada mes', unit: 'mes' },
] as const
export type Recurrence = (typeof RECURRENCES)[number]['value']

export const occurrenceSchema = z
  .object({
    id: z.string(),
    task_id: z.string(),
    due_date: z.string(),
    status: z.enum(['pending', 'done', 'skipped', 'cancelled']),
    completed_at: z.string().nullable(),
    completed_by: z.string().nullable(),
    household_tasks: z.object({
      title: z.string(),
      description: z.string().nullable(),
      priority: z.enum(['low', 'normal', 'high']),
      recurrence: z.enum(['none', 'daily', 'weekly', 'monthly']),
      recurrence_every: z.number(),
      task_assignments: z.array(z.object({ user_id: z.string() })),
    }),
  })
  .transform(({ household_tasks: t, ...o }) => ({
    id: o.id,
    taskId: o.task_id,
    due: o.due_date,
    status: o.status,
    completedAt: o.completed_at,
    completedBy: o.completed_by,
    title: t.title,
    description: t.description,
    priority: t.priority,
    recurrence: t.recurrence,
    every: t.recurrence_every,
    assignees: t.task_assignments.map((a) => a.user_id),
  }))
export type Occurrence = z.infer<typeof occurrenceSchema>

export type Tab = 'today' | 'upcoming' | 'history'

/** Pendientes hasta hoy (incluye vencidas) / pendientes posteriores / cerradas recientes. */
export function inTab(list: Occurrence[], tab: Tab, today: string) {
  const sorted = [...list].sort(
    (a, b) => a.due.localeCompare(b.due) || a.title.localeCompare(b.title, 'es'),
  )
  if (tab === 'today') return sorted.filter((o) => o.status === 'pending' && o.due <= today)
  if (tab === 'upcoming') return sorted.filter((o) => o.status === 'pending' && o.due > today)
  return sorted
    .filter((o) => o.status === 'done' || o.status === 'skipped')
    .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
}

export const isOverdue = (o: Occurrence, today: string) => o.status === 'pending' && o.due < today

export function dueLabel(due: string, today: string) {
  if (due === today) return 'Hoy'
  const t = parseIso(today)
  if (due === isoDate(addDays(t, 1))) return 'Mañana'
  if (due === isoDate(addDays(t, -1))) return 'Ayer'
  return parseIso(due).toLocaleDateString('es-ES', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

export function recurrenceLabel(r: Recurrence, every: number) {
  if (r === 'none') return 'Una vez'
  const unit = RECURRENCES.find((x) => x.value === r)?.unit ?? ''
  if (every === 1) return RECURRENCES.find((x) => x.value === r)?.label ?? ''
  return `Cada ${every} ${unit === 'mes' ? 'meses' : unit + 's'}`
}

/** Progreso de la semana en curso (lunes–domingo): cerradas frente a cerradas + pendientes. */
export function weekProgress(list: Occurrence[], monday: string, sunday: string) {
  const inWeek = list.filter((o) => o.due >= monday && o.due <= sunday)
  const done = inWeek.filter((o) => o.status === 'done').length
  const open = inWeek.filter((o) => o.status === 'pending').length
  return { done, total: done + open }
}

export interface TaskInput {
  title: string
  description: string
  priority: Priority
  due: string
  recurrence: Recurrence
  every: number
  assignees: string[]
}

export const taskProblem = (input: Pick<TaskInput, 'title' | 'due' | 'every'>) => {
  if (!input.title.trim()) return 'Escribe un título.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.due)) return 'Elige una fecha.'
  if (!(input.every >= 1 && input.every <= 52)) return 'El intervalo debe estar entre 1 y 52.'
  return null
}
