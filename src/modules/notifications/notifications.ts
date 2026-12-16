import { z } from 'zod'

export const CATEGORIES = [
  { key: 'tasks', icon: '✓', label: 'Tareas' },
  { key: 'activities', icon: '🧺', label: 'Actividades terminadas' },
  { key: 'pets', icon: '🐾', label: 'Citas de mascotas' },
  { key: 'pantry', icon: '🥛', label: 'Caducidades' },
] as const
export type Category = (typeof CATEGORIES)[number]['key']

export const categoryIcon = (c: Category) => CATEGORIES.find((x) => x.key === c)?.icon ?? '🔔'

export const notificationSchema = z
  .object({
    id: z.string(),
    category: z.enum(['tasks', 'activities', 'pets', 'pantry']),
    title: z.string(),
    body: z.string().nullable(),
    created_at: z.string(),
    read_at: z.string().nullable(),
  })
  .transform((n) => ({
    id: n.id,
    category: n.category,
    title: n.title,
    body: n.body,
    createdAt: n.created_at,
    read: n.read_at !== null,
  }))
export type AppNotification = z.infer<typeof notificationSchema>

export const unreadCount = (list: Pick<AppNotification, 'read'>[]) =>
  list.filter((n) => !n.read).length

const time = z.string().transform((t) => t.slice(0, 5))
export const preferencesSchema = z
  .object({
    tasks: z.boolean(),
    activities: z.boolean(),
    pets: z.boolean(),
    pantry: z.boolean(),
    quiet_enabled: z.boolean(),
    quiet_start: time,
    quiet_end: time,
    timezone: z.string(),
  })
  .transform((p) => ({
    tasks: p.tasks,
    activities: p.activities,
    pets: p.pets,
    pantry: p.pantry,
    quietEnabled: p.quiet_enabled,
    quietStart: p.quiet_start,
    quietEnd: p.quiet_end,
    timezone: p.timezone,
  }))
export type Preferences = z.infer<typeof preferencesSchema>

/** Sin fila guardada, todo activado con silencio nocturno. */
export const defaultPreferences = (): Preferences => ({
  tasks: true,
  activities: true,
  pets: true,
  pantry: true,
  quietEnabled: true,
  quietStart: '22:00',
  quietEnd: '08:00',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid',
})

/** «hace 2 min», «hace 3 h», «ayer» o la fecha. */
export function ago(iso: string, now: number) {
  const mins = Math.floor((now - new Date(iso).getTime()) / 60_000)
  if (mins < 1) return 'ahora mismo'
  if (mins < 60) return `hace ${mins} min`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `hace ${hours} h`
  const days = Math.floor(hours / 24)
  return days === 1
    ? 'ayer'
    : new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
}
