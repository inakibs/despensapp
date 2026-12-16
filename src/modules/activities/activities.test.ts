import { describe, expect, it } from 'vitest'
import {
  elapsedPercent,
  formatRemaining,
  isDue,
  minutesProblem,
  remainingMs,
  type Activity,
} from './activities'

const act = (over: Partial<Activity> = {}): Activity => ({
  id: '1',
  title: 'Lavadora',
  icon: null,
  minutes: 60,
  status: 'running',
  startedBy: null,
  watchers: [],
  startedAt: '2026-12-16T10:00:00Z',
  endAt: '2026-12-16T11:00:00Z',
  ...over,
})
const at = (iso: string) => new Date(iso).getTime()

describe('actividades', () => {
  it('calcula el tiempo restante sin bajar de cero', () => {
    expect(remainingMs(act(), at('2026-12-16T10:30:00Z'))).toBe(30 * 60_000)
    expect(remainingMs(act(), at('2026-12-16T12:00:00Z'))).toBe(0)
  })
  it('formatea la cuenta atrás', () => {
    expect(formatRemaining(90 * 60_000)).toBe('1:30:00')
    expect(formatRemaining(65_000)).toBe('01:05')
    expect(formatRemaining(0)).toBe('00:00')
  })
  it('detecta las vencidas solo si siguen en marcha', () => {
    expect(isDue(act(), at('2026-12-16T11:00:01Z'))).toBe(true)
    expect(isDue(act(), at('2026-12-16T10:59:00Z'))).toBe(false)
    expect(isDue(act({ status: 'finished' }), at('2026-12-16T12:00:00Z'))).toBe(false)
  })
  it('calcula el progreso acotado', () => {
    expect(elapsedPercent(act(), at('2026-12-16T10:15:00Z'))).toBe(25)
    expect(elapsedPercent(act(), at('2026-12-16T09:00:00Z'))).toBe(0)
    expect(elapsedPercent(act(), at('2026-12-16T13:00:00Z'))).toBe(100)
  })
  it('valida la duración', () => {
    expect(minutesProblem(90)).toBeNull()
    expect(minutesProblem(0)).not.toBeNull()
    expect(minutesProblem(1.5)).not.toBeNull()
    expect(minutesProblem(1441)).not.toBeNull()
  })
})
