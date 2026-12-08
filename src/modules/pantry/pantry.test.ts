import { describe, expect, it } from 'vitest'
import {
  daysUntil,
  formatDate,
  groupLots,
  lotProblem,
  lotState,
  reviewLots,
  totalLabel,
  type Lot,
} from './pantry'

const today = new Date(2026, 11, 8)
const lot = (over: Partial<Lot> & { id: string }): Lot => ({
  name_snapshot: 'Leche',
  location_id: 'nevera',
  quantity: 1,
  unit: 'L',
  date_type: 'expiry',
  date_value: '2026-12-20',
  status: 'available',
  category_id: null,
  product_categories: null,
  ...over,
})

describe('fechas', () => {
  it('cuenta días naturales', () => {
    expect(daysUntil('2026-12-08', today)).toBe(0)
    expect(daysUntil('2026-12-10', today)).toBe(2)
    expect(daysUntil('2026-12-07', today)).toBe(-1)
  })
  it('da el año solo si no es el actual', () => {
    expect(formatDate('2026-12-10', today)).toBe('10 dic')
    expect(formatDate('2027-03-15', today)).toBe('15 mar 2027')
  })
})

describe('estado del lote', () => {
  it('distingue vencido, hoy, pronto y sin urgencia, siempre con texto', () => {
    expect(lotState(lot({ id: 'a', date_value: '2026-12-07' }), today)).toMatchObject({
      urgency: 1,
      label: '⚠ Caducado hace 1 d',
    })
    expect(lotState(lot({ id: 'a', date_value: '2026-12-08' }), today).label).toBe('⚠ Caduca hoy')
    expect(lotState(lot({ id: 'a', date_value: '2026-12-10' }), today)).toMatchObject({
      urgency: 2,
      label: '⏳ Caduca en 2 d',
    })
    expect(lotState(lot({ id: 'a' }), today).urgency).toBe(3)
  })
  it('el consumo preferente usa su propio texto', () => {
    const state = lotState(
      lot({ id: 'a', date_type: 'best_before', date_value: '2026-12-09' }),
      today,
    )
    expect(state.label).toBe('⏳ Consumo preferente en 1 d')
  })
  it('sin fecha no tiene urgencia', () => {
    const state = lotState(lot({ id: 'a', date_type: 'unknown', date_value: null }), today)
    expect(state).toMatchObject({ urgency: 3, label: 'Sin fecha' })
  })
  it('congelado no recalcula ni urge, y conserva la fecha', () => {
    const state = lotState(lot({ id: 'a', status: 'frozen', date_value: '2026-12-09' }), today)
    expect(state).toMatchObject({ tone: 'cold', urgency: 0 })
    expect(state.label).toContain('9 dic')
  })
})

describe('agrupación', () => {
  const lots = [
    lot({ id: '1', date_value: '2026-12-10' }),
    lot({ id: '2', quantity: 3, date_value: '2027-01-20' }),
    lot({
      id: '3',
      name_snapshot: 'Arroz',
      unit: 'kg',
      location_id: 'despensa',
      date_type: 'unknown',
      date_value: null,
    }),
  ]
  it('junta los lotes de un producto y muestra el más urgente', () => {
    const groups = groupLots(lots, { locationId: null, onlyReview: false }, today)
    expect(groups.map((g) => g.name)).toEqual(['Leche', 'Arroz'])
    expect(groups[0]?.lots).toHaveLength(2)
    expect(groups[0]?.worst.urgency).toBe(2)
  })
  it('filtra por ubicación y por revisión', () => {
    expect(groupLots(lots, { locationId: 'despensa', onlyReview: false }, today)).toHaveLength(1)
    expect(groupLots(lots, { locationId: null, onlyReview: true }, today)).toHaveLength(1)
    expect(reviewLots(lots, today)).toHaveLength(1)
  })
  it('suma por unidad', () => {
    expect(totalLabel([lot({ id: '1' }), lot({ id: '2', quantity: 3 })])).toBe('4 L')
    expect(totalLabel([lot({ id: '1' }), lot({ id: '2', unit: 'ud' })])).toBe('1 L + 1 ud')
  })
})

describe('formulario', () => {
  it('exige cantidad positiva y fecha salvo «sin fecha»', () => {
    expect(lotProblem({ quantity: 0, dateType: 'unknown', date: '' })).toMatch(/cantidad/)
    expect(lotProblem({ quantity: 1, dateType: 'expiry', date: '' })).toMatch(/fecha/)
    expect(lotProblem({ quantity: 1, dateType: 'unknown', date: '' })).toBe('')
    expect(lotProblem({ quantity: 2, dateType: 'expiry', date: '2026-12-20' })).toBe('')
  })
})
