import { describe, expect, it } from 'vitest'
import {
  ago,
  defaultPreferences,
  notificationSchema,
  preferencesSchema,
  unreadCount,
} from './notifications'

const NOW = new Date('2026-12-16T12:00:00Z').getTime()

describe('avisos', () => {
  it('cuenta los no leídos', () => {
    expect(unreadCount([{ read: false }, { read: true }, { read: false }])).toBe(2)
  })
  it('interpreta el aviso del servidor', () => {
    const n = notificationSchema.parse({
      id: '1',
      category: 'activities',
      title: 'Actividad terminada',
      body: 'Lavadora',
      created_at: '2026-12-16T11:58:00Z',
      read_at: null,
    })
    expect(n.read).toBe(false)
  })
  it('recorta la hora a HH:MM', () => {
    const p = preferencesSchema.parse({
      tasks: true,
      activities: false,
      pets: true,
      pantry: true,
      quiet_enabled: true,
      quiet_start: '22:00:00',
      quiet_end: '08:00:00',
      timezone: 'Europe/Madrid',
    })
    expect(p.quietStart).toBe('22:00')
    expect(p.activities).toBe(false)
  })
  it('por defecto todo activado', () => {
    const d = defaultPreferences()
    expect([d.tasks, d.activities, d.pets, d.pantry]).toEqual([true, true, true, true])
  })
  it('formatea el tiempo transcurrido', () => {
    expect(ago('2026-12-16T11:59:50Z', NOW)).toBe('ahora mismo')
    expect(ago('2026-12-16T11:58:00Z', NOW)).toBe('hace 2 min')
    expect(ago('2026-12-16T09:00:00Z', NOW)).toBe('hace 3 h')
    expect(ago('2026-12-15T09:00:00Z', NOW)).toBe('ayer')
  })
})
