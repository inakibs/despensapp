import { z } from 'zod'
import { UNITS } from '@/shared/units'

export const MEALS = [
  { value: 'breakfast', label: 'Desayuno' },
  { value: 'lunch', label: 'Comida' },
  { value: 'snack', label: 'Merienda' },
  { value: 'dinner', label: 'Cena' },
] as const
export type Meal = (typeof MEALS)[number]['value']

export const entrySchema = z.object({
  id: z.string(),
  recipe_id: z.string().nullable(),
  title_snapshot: z.string(),
  scheduled_date: z.string(),
  meal_type: z.enum(['breakfast', 'lunch', 'snack', 'dinner']),
  servings: z.number(),
  status: z.enum(['planned', 'done', 'skipped']),
})
export type Entry = z.infer<typeof entrySchema>

export const planSchema = z.object({ id: z.string(), start_date: z.string(), end_date: z.string() })
export type Plan = z.infer<typeof planSchema>

export const shoppingLineSchema = z.object({
  name: z.string(),
  unit: z.enum(UNITS).nullable(),
  quantity: z.number(),
  catalog_product_id: z.string().nullable(),
  household_product_id: z.string().nullable(),
  sources: z.array(z.string()),
  pantry_quantity: z.number().nullable(),
})
export type ShoppingLine = z.infer<typeof shoppingLineSchema>

export const taskSchema = z.object({
  id: z.string(),
  recipe_id: z.string().nullable(),
  title: z.string(),
  position: z.number(),
  done: z.boolean(),
})
export type Task = z.infer<typeof taskSchema>

export const sessionSchema = z.object({ id: z.string(), session_date: z.string() })
export type Session = z.infer<typeof sessionSchema>

/** Tareas hechas / total, para el resumen de la checklist. */
export const progress = (tasks: Task[]) => ({
  done: tasks.filter((t) => t.done).length,
  total: tasks.length,
})

const pad = (n: number) => String(n).padStart(2, '0')
export const isoDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Lunes de la semana de `date`, en fecha local. */
export function weekStart(date: Date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

export function weekDays(start: Date) {
  return Array.from(
    { length: 7 },
    (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i),
  )
}

export const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)

export const parseIso = (iso: string) => {
  const [y = 0, m = 1, d = 1] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const dayLabel = (d: Date) =>
  d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
export const weekLabel = (start: Date) => {
  const end = addDays(start, 6)
  const f = (d: Date, month: boolean) =>
    d.toLocaleDateString('es-ES', month ? { day: 'numeric', month: 'short' } : { day: 'numeric' })
  return `${f(start, start.getMonth() !== end.getMonth())}–${f(end, true)}`
}

/** Una línea del menú es «posible stock» solo si hay cantidad conocida y suficiente. */
export const mayHaveEnough = (line: ShoppingLine) =>
  line.pantry_quantity !== null && line.pantry_quantity >= line.quantity

/** Líneas marcadas por defecto: las que no parece que ya se tengan. */
export const defaultSelection = (lines: ShoppingLine[]) =>
  new Set(lines.flatMap((line, i) => (mayHaveEnough(line) ? [] : [i])))

/** Ventana visible del menú: una semana o una quincena (14 días), siempre desde un lunes. */
export type Span = 7 | 14

export const spanDays = (start: Date, span: Span) =>
  Array.from({ length: span }, (_, i) => addDays(start, i))

export const rangeLabel = (start: Date, span: Span) => {
  const end = addDays(start, span - 1)
  const f = (d: Date, month: boolean) =>
    d.toLocaleDateString('es-ES', month ? { day: 'numeric', month: 'short' } : { day: 'numeric' })
  return `${f(start, start.getMonth() !== end.getMonth())}–${f(end, true)}`
}

type Dated = { scheduled_date: string }

/** Entradas dentro de la ventana [desde, hasta] (fechas ISO, ambas incluidas). */
export const entriesBetween = <T extends Dated>(entries: T[], from: string, to: string) =>
  entries.filter((e) => e.scheduled_date >= from && e.scheduled_date <= to)

/** Cuántas entradas hay en la semana 1 (0) o la semana 2 (1) de una quincena que empieza en `start`. */
export const weekCount = (entries: Dated[], start: Date, week: 0 | 1) =>
  entriesBetween(entries, isoDate(addDays(start, week * 7)), isoDate(addDays(start, week * 7 + 6)))
    .length
