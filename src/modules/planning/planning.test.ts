import { describe, expect, it } from 'vitest'
import {
  addDays,
  defaultSelection,
  isoDate,
  progress,
  mayHaveEnough,
  parseIso,
  entriesBetween,
  rangeLabel,
  spanDays,
  weekCount,
  weekDays,
  weekLabel,
  weekStart,
  type ShoppingLine,
} from './planning'

const line = (over: Partial<ShoppingLine>): ShoppingLine => ({
  name: 'Arroz',
  unit: 'g',
  quantity: 500,
  catalog_product_id: null,
  household_product_id: null,
  sources: [],
  pantry_quantity: null,
  ...over,
})

describe('semanas', () => {
  it('empieza en lunes', () => {
    expect(isoDate(weekStart(new Date(2026, 11, 9)))).toBe('2026-12-07')
    expect(isoDate(weekStart(new Date(2026, 11, 13)))).toBe('2026-12-07')
    expect(isoDate(weekStart(new Date(2026, 11, 14)))).toBe('2026-12-14')
  })
  it('lista siete días y cruza meses', () => {
    const days = weekDays(new Date(2026, 11, 28)).map(isoDate)
    expect(days[0]).toBe('2026-12-28')
    expect(days[6]).toBe('2027-01-03')
    expect(isoDate(addDays(parseIso('2026-12-31'), 1))).toBe('2027-01-01')
  })
  it('etiqueta la semana', () => {
    expect(weekLabel(new Date(2026, 11, 7))).toMatch(/^7–13 dic/)
  })
})

describe('lista desde el menú', () => {
  it('no asume que la despensa esté completa', () => {
    expect(mayHaveEnough(line({ pantry_quantity: null }))).toBe(false)
    expect(mayHaveEnough(line({ pantry_quantity: 200 }))).toBe(false)
    expect(mayHaveEnough(line({ pantry_quantity: 500 }))).toBe(true)
  })
  it('marca por defecto lo que falta', () => {
    const sel = defaultSelection([
      line({ pantry_quantity: 900 }),
      line({ name: 'Sal' }),
      line({ pantry_quantity: 10 }),
    ])
    expect([...sel]).toEqual([1, 2])
  })
})

describe('preparación', () => {
  it('cuenta tareas hechas', () => {
    const task = (done: boolean) => ({
      id: String(done),
      recipe_id: null,
      title: 'x',
      position: 0,
      done,
    })
    expect(progress([task(true), task(false), task(true)])).toEqual({ done: 2, total: 3 })
    expect(progress([])).toEqual({ done: 0, total: 0 })
  })
})

describe('quincena', () => {
  const start = new Date(2026, 11, 7)
  const e = (d: string) => ({ scheduled_date: d })
  it('genera 7 o 14 días desde el lunes', () => {
    expect(spanDays(start, 7)).toHaveLength(7)
    const days = spanDays(start, 14).map(isoDate)
    expect(days[0]).toBe('2026-12-07')
    expect(days[13]).toBe('2026-12-20')
  })
  it('etiqueta el rango completo', () => {
    expect(rangeLabel(start, 14)).toMatch(/^7–20 dic/)
  })
  it('filtra por ventana y cuenta por semana', () => {
    const list = [
      e('2026-12-06'),
      e('2026-12-07'),
      e('2026-12-13'),
      e('2026-12-14'),
      e('2026-12-21'),
    ]
    expect(entriesBetween(list, '2026-12-07', '2026-12-20')).toHaveLength(3)
    expect(weekCount(list, start, 0)).toBe(2)
    expect(weekCount(list, start, 1)).toBe(1)
  })
})
