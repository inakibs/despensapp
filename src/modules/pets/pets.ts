import { z } from 'zod'

export const SPECIES = [
  { value: 'dog', label: 'Perro', icon: '🐕' },
  { value: 'cat', label: 'Gato', icon: '🐈' },
  { value: 'other', label: 'Otro', icon: '🐾' },
] as const
export type Species = (typeof SPECIES)[number]['value']

const appointmentSchema = z.object({
  id: z.string(),
  reason: z.string(),
  starts_at: z.string(),
  place: z.string().nullable(),
  status: z.enum(['scheduled', 'done', 'cancelled']),
})
const reminderSchema = z.object({
  id: z.string(),
  title: z.string(),
  due_date: z.string(),
  status: z.enum(['pending', 'done']),
})

export const petSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    species: z.enum(['dog', 'cat', 'other']),
    breed: z.string().nullable(),
    birth_date: z.string().nullable(),
    notes: z.string().nullable(),
    pet_appointments: z.array(appointmentSchema),
    pet_reminders: z.array(reminderSchema),
  })
  .transform((p) => ({
    id: p.id,
    name: p.name,
    species: p.species,
    breed: p.breed,
    birth: p.birth_date,
    notes: p.notes,
    appointments: p.pet_appointments
      .filter((a) => a.status === 'scheduled')
      .map((a) => ({ id: a.id, reason: a.reason, startsAt: a.starts_at, place: a.place }))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    reminders: p.pet_reminders
      .map((r) => ({ id: r.id, title: r.title, due: r.due_date, done: r.status === 'done' }))
      .sort((a, b) => Number(a.done) - Number(b.done) || a.due.localeCompare(b.due)),
  }))
export type Pet = z.infer<typeof petSchema>

export const speciesIcon = (s: Species) => SPECIES.find((x) => x.value === s)?.icon ?? '🐾'
export const speciesLabel = (s: Species) => SPECIES.find((x) => x.value === s)?.label ?? ''

/** «3 años», «8 meses» o «Menos de un mes»; vacío si no hay fecha. */
export function ageLabel(birth: string | null, today: Date) {
  if (!birth) return ''
  const [y = 0, m = 1, d = 1] = birth.split('-').map(Number)
  let months = (today.getFullYear() - y) * 12 + (today.getMonth() + 1 - m)
  if (today.getDate() < d) months -= 1
  if (months < 0) return ''
  if (months < 1) return 'Menos de un mes'
  if (months < 12) return months === 1 ? '1 mes' : `${months} meses`
  const years = Math.floor(months / 12)
  return years === 1 ? '1 año' : `${years} años`
}

export const petProblem = (name: string) => (name.trim() ? null : 'Indica el nombre.')
export const textProblem = (text: string, date: string) =>
  !text.trim() ? 'Indica qué es.' : !date ? 'Indica la fecha.' : null
