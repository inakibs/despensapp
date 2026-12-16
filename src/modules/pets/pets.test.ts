import { describe, expect, it } from 'vitest'
import { ageLabel, petProblem, petSchema, textProblem } from './pets'

const TODAY = new Date(2026, 11, 16)

describe('mascotas', () => {
  it('calcula la edad', () => {
    expect(ageLabel(null, TODAY)).toBe('')
    expect(ageLabel('2026-12-10', TODAY)).toBe('Menos de un mes')
    expect(ageLabel('2026-08-16', TODAY)).toBe('4 meses')
    expect(ageLabel('2025-12-16', TODAY)).toBe('1 año')
    expect(ageLabel('2020-12-17', TODAY)).toBe('5 años')
    expect(ageLabel('2030-01-01', TODAY)).toBe('')
  })
  it('valida formularios', () => {
    expect(petProblem(' ')).not.toBeNull()
    expect(petProblem('Toby')).toBeNull()
    expect(textProblem('Vacuna', '')).not.toBeNull()
    expect(textProblem('Vacuna', '2026-12-20')).toBeNull()
  })
  it('ordena citas y deja solo las programadas', () => {
    const pet = petSchema.parse({
      id: '1',
      name: 'Toby',
      species: 'dog',
      breed: null,
      birth_date: null,
      notes: null,
      pet_appointments: [
        {
          id: 'b',
          reason: 'B',
          starts_at: '2026-12-20T10:00:00Z',
          place: null,
          status: 'scheduled',
        },
        {
          id: 'a',
          reason: 'A',
          starts_at: '2026-12-18T10:00:00Z',
          place: null,
          status: 'scheduled',
        },
        { id: 'c', reason: 'C', starts_at: '2026-12-17T10:00:00Z', place: null, status: 'done' },
      ],
      pet_reminders: [
        { id: 'x', title: 'X', due_date: '2026-12-30', status: 'done' },
        { id: 'y', title: 'Y', due_date: '2026-12-31', status: 'pending' },
      ],
    })
    expect(pet.appointments.map((a) => a.id)).toEqual(['a', 'b'])
    expect(pet.reminders.map((r) => r.id)).toEqual(['y', 'x'])
  })
})
