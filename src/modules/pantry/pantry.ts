import { z } from 'zod'

export const UNITS = ['ud', 'g', 'kg', 'ml', 'L', 'pack'] as const
export type Unit = (typeof UNITS)[number]

export const DATE_TYPES = [
  { value: 'expiry', label: 'Caducidad' },
  { value: 'best_before', label: 'Consumo preferente' },
  { value: 'unknown', label: 'Sin fecha' },
] as const
export type DateType = (typeof DATE_TYPES)[number]['value']

/** Días de antelación para avisar. Configurable por hogar en una fase posterior. */
export const ALERT_DAYS = 3

export const lotSchema = z.object({
  id: z.string(),
  name_snapshot: z.string(),
  location_id: z.string(),
  quantity: z.number(),
  unit: z.enum(UNITS),
  date_type: z.enum(['expiry', 'best_before', 'unknown']),
  date_value: z.string().nullable(),
  status: z.enum(['available', 'frozen']),
  category_id: z.string().nullable(),
  product_categories: z.object({ icon: z.string() }).nullable(),
})
export type Lot = z.infer<typeof lotSchema>

export const locationSchema = z.object({ id: z.string(), name: z.string() })
export type Location = z.infer<typeof locationSchema>

export const movementSchema = z.object({
  id: z.string(),
  pantry_item_id: z.string(),
  movement_type: z.enum(['in', 'consume', 'adjust', 'waste', 'transfer']),
  quantity_delta: z.number(),
  occurred_at: z.string(),
  reason: z.string().nullable(),
})
export type Movement = z.infer<typeof movementSchema>

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** «10 dic»; con año si no es el actual. */
export function formatDate(date: string, today: Date) {
  const [year, month, day] = date.split('-').map(Number)
  const base = `${day} ${MONTHS[(month ?? 1) - 1]}`
  return year === today.getFullYear() ? base : `${base} ${year}`
}

/** Días naturales hasta una fecha (negativo si ya pasó). */
export function daysUntil(date: string, today: Date) {
  const [year, month, day] = date.split('-').map(Number)
  const target = Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1)
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((target - now) / 86_400_000)
}

export type Tone = 'bad' | 'warn' | 'ok' | 'cold'
/** 0 congelado · 1 vencido o hoy · 2 pronto · 3 sin urgencia. */
export interface LotState {
  tone: Tone
  label: string
  urgency: 0 | 1 | 2 | 3
}

/** Estado visible de un lote. Siempre con texto e icono; nunca solo color. */
export function lotState(
  lot: Pick<Lot, 'status' | 'date_type' | 'date_value'>,
  today: Date,
  alertDays = ALERT_DAYS,
): LotState {
  const date = lot.date_type === 'unknown' ? null : lot.date_value
  const expiry = lot.date_type === 'expiry'
  if (lot.status === 'frozen') {
    const suffix = date ? ` · ${expiry ? 'cad.' : 'c. pref.'} ${formatDate(date, today)}` : ''
    return { tone: 'cold', label: `❄ Congelado${suffix}`, urgency: 0 }
  }
  if (!date) return { tone: 'ok', label: 'Sin fecha', urgency: 3 }
  const days = daysUntil(date, today)
  const word = expiry ? 'Caduca' : 'Consumo preferente'
  if (days < 0) {
    const past = expiry ? 'Caducado' : 'Pasó el c. preferente'
    return { tone: 'bad', label: `⚠ ${past} hace ${-days} d`, urgency: 1 }
  }
  if (days === 0) return { tone: 'bad', label: `⚠ ${word} hoy`, urgency: 1 }
  if (days <= alertDays) return { tone: 'warn', label: `⏳ ${word} en ${days} d`, urgency: 2 }
  return { tone: 'ok', label: `${word} ${formatDate(date, today)}`, urgency: 3 }
}

const key = (name: string) =>
  name.trim().replace(/\s+/g, ' ').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export interface Group {
  key: string
  name: string
  icon: string
  lots: Lot[]
  worst: LotState
}

/** Lotes agrupados por producto, lo más urgente primero. */
export function groupLots(
  lots: Lot[],
  options: { locationId: string | null; onlyReview: boolean },
  today: Date,
): Group[] {
  const groups = new Map<string, Group>()
  for (const lot of lots) {
    if (options.locationId && lot.location_id !== options.locationId) continue
    const id = key(lot.name_snapshot)
    const state = lotState(lot, today)
    const group = groups.get(id)
    if (group) {
      group.lots.push(lot)
      if (state.urgency < group.worst.urgency) group.worst = state
    } else {
      groups.set(id, {
        key: id,
        name: lot.name_snapshot,
        icon: lot.product_categories?.icon ?? '🛒',
        lots: [lot],
        worst: state,
      })
    }
  }
  return [...groups.values()]
    .filter((g) => !options.onlyReview || g.worst.urgency === 1 || g.worst.urgency === 2)
    .sort((a, b) => a.worst.urgency - b.worst.urgency || a.name.localeCompare(b.name, 'es'))
}

/** Lotes que piden atención: vencidos, de hoy o próximos. */
export const reviewLots = (lots: Lot[], today: Date) =>
  lots.filter((lot) => [1, 2].includes(lotState(lot, today).urgency))

const amount = (value: number) => String(Number(value.toFixed(3)))

/** «1 L + 3 L», sumando por unidad. */
export function totalLabel(lots: Pick<Lot, 'quantity' | 'unit'>[]) {
  const totals = new Map<string, number>()
  for (const lot of lots) totals.set(lot.unit, (totals.get(lot.unit) ?? 0) + lot.quantity)
  return [...totals].map(([unit, quantity]) => `${amount(quantity)} ${unit}`).join(' + ')
}

export const formatAmount = (lot: Pick<Lot, 'quantity' | 'unit'>) =>
  `${amount(lot.quantity)} ${lot.unit}`

export const MOVEMENT_LABELS: Record<Movement['movement_type'], string> = {
  in: 'Entrada',
  consume: 'Consumo',
  adjust: 'Ajuste',
  waste: 'Desperdicio',
  transfer: 'Traslado',
}

/** Texto de un movimiento para el historial. */
export function describeMovement(movement: Movement) {
  if (movement.movement_type === 'adjust' && movement.reason === 'freeze') return 'Congelado'
  if (movement.movement_type === 'adjust' && movement.reason === 'thaw') return 'Descongelado'
  const base = MOVEMENT_LABELS[movement.movement_type]
  return movement.quantity_delta ? `${base} · ${amount(Math.abs(movement.quantity_delta))}` : base
}

/** Valida el formulario de un lote nuevo; devuelve el texto del problema o ''. */
export function lotProblem(form: { quantity: number; dateType: DateType; date: string }) {
  if (!(form.quantity > 0)) return 'La cantidad debe ser mayor que cero.'
  if (form.dateType !== 'unknown' && !/^\d{4}-\d{2}-\d{2}$/.test(form.date))
    return 'Indica la fecha o elige «Sin fecha».'
  return ''
}
