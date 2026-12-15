import { describe, expect, it } from 'vitest'
import {
  dueLabel,
  inTab,
  isOverdue,
  recurrenceLabel,
  taskProblem,
  weekProgress,
  type Occurrence,
} from './tasks'

const occ = (over: Partial<Occurrence> & { id: string }): Occurrence => ({
  taskId: 't',
  due: '2026-12-15',
  status: 'pending',
  completedAt: null,
  completedBy: null,
  title: 'Basura',
  description: null,
  priority: 'normal',
  recurrence: 'none',
  every: 1,
  assignees: [],
  ...over,
})
const TODAY = '2026-12-15'

describe('tareas', () => {
  const list = [
    occ({ id: 'a', due: '2026-12-14', title: 'Vencida' }),
    occ({ id: 'b', due: '2026-12-15', title: 'Hoy' }),
    occ({ id: 'c', due: '2026-12-20', title: 'Luego' }),
    occ({ id: 'd', status: 'done', completedAt: '2026-12-14T10:00:00Z' }),
    occ({ id: 'e', status: 'skipped', completedAt: '2026-12-15T10:00:00Z' }),
  ]
  it('reparte por pestañas', () => {
    expect(inTab(list, 'today', TODAY).map((o) => o.id)).toEqual(['a', 'b'])
    expect(inTab(list, 'upcoming', TODAY).map((o) => o.id)).toEqual(['c'])
    expect(inTab(list, 'history', TODAY).map((o) => o.id)).toEqual(['e', 'd'])
  })
  const byId = (i: number) => {
    const o = list[i]
    if (!o) throw new Error('fixture')
    return o
  }
  it('detecta vencidas solo si están pendientes', () => {
    expect(isOverdue(byId(0), TODAY)).toBe(true)
    expect(isOverdue(byId(1), TODAY)).toBe(false)
    expect(isOverdue(byId(3), TODAY)).toBe(false)
  })
  it('etiqueta fechas', () => {
    expect(dueLabel('2026-12-15', TODAY)).toBe('Hoy')
    expect(dueLabel('2026-12-16', TODAY)).toBe('Mañana')
    expect(dueLabel('2026-12-14', TODAY)).toBe('Ayer')
  })
  it('etiqueta recurrencias', () => {
    expect(recurrenceLabel('none', 1)).toBe('Una vez')
    expect(recurrenceLabel('weekly', 1)).toBe('Cada semana')
    expect(recurrenceLabel('daily', 3)).toBe('Cada 3 días')
    expect(recurrenceLabel('monthly', 2)).toBe('Cada 2 meses')
  })
  it('calcula el progreso semanal', () => {
    expect(weekProgress(list, '2026-12-14', '2026-12-20')).toEqual({ done: 1, total: 4 })
  })
  it('valida el formulario', () => {
    const ok = { title: 'X', due: '2026-12-15', every: 1 }
    expect(taskProblem(ok)).toBeNull()
    expect(taskProblem({ ...ok, title: ' ' })).toMatch(/título/)
    expect(taskProblem({ ...ok, due: '' })).toMatch(/fecha/)
    expect(taskProblem({ ...ok, every: 0 })).toMatch(/intervalo/)
  })
})
