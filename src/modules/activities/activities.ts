import { z } from 'zod'

export const PRESETS = [
  { icon: '🧺', title: 'Lavadora', minutes: 90 },
  { icon: '🌀', title: 'Secadora', minutes: 60 },
  { icon: '🍽️', title: 'Lavavajillas', minutes: 120 },
] as const

export const activitySchema = z
  .object({
    id: z.string(),
    title: z.string(),
    icon: z.string().nullable(),
    duration_minutes: z.number(),
    started_at: z.string(),
    expected_end_at: z.string(),
    status: z.enum(['running', 'finished', 'cancelled']),
    started_by: z.string().nullable(),
    activity_watchers: z.array(z.object({ user_id: z.string() })),
  })
  .transform((a) => ({
    id: a.id,
    title: a.title,
    icon: a.icon,
    minutes: a.duration_minutes,
    startedAt: a.started_at,
    endAt: a.expected_end_at,
    status: a.status,
    startedBy: a.started_by,
    watchers: a.activity_watchers.map((w) => w.user_id),
  }))
export type Activity = z.infer<typeof activitySchema>

/** Milisegundos que faltan según la hora prevista por el servidor (nunca negativo). */
export const remainingMs = (a: Pick<Activity, 'endAt'>, now: number) =>
  Math.max(0, new Date(a.endAt).getTime() - now)

/** Una en marcha cuya hora ya pasó: el servidor la cerrará al sincronizar. */
export const isDue = (a: Activity, now: number) =>
  a.status === 'running' && remainingMs(a, now) === 0

export function formatRemaining(ms: number) {
  const total = Math.ceil(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

/** Porcentaje transcurrido (0–100). */
export function elapsedPercent(a: Pick<Activity, 'startedAt' | 'endAt'>, now: number) {
  const start = new Date(a.startedAt).getTime()
  const span = new Date(a.endAt).getTime() - start
  if (span <= 0) return 100
  return Math.min(100, Math.max(0, (100 * (now - start)) / span))
}

export const minutesProblem = (minutes: number) =>
  Number.isInteger(minutes) && minutes >= 1 && minutes <= 1440
    ? null
    : 'La duración debe estar entre 1 y 1440 minutos.'
