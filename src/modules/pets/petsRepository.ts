import { z } from 'zod'
import { getSupabase } from '@/infrastructure/supabase/client'
import { petSchema } from './pets'

async function rpc(name: string, args: Record<string, unknown>) {
  const { data, error } = await getSupabase().rpc(name, args)
  if (error) throw error
  return data
}

export interface PetInput {
  name: string
  species: string
  breed: string
  birth: string
  notes: string
}

export const petsRepository = {
  async list(householdId: string) {
    const { data, error } = await getSupabase()
      .from('pets')
      .select(
        'id, name, species, breed, birth_date, notes, pet_appointments(id, reason, starts_at, place, status), pet_reminders(id, title, due_date, status)',
      )
      .eq('household_id', householdId)
      .eq('is_active', true)
      .order('name')
    if (error) throw error
    return z.array(petSchema).parse(data)
  },
  create: (householdId: string, p: PetInput) =>
    rpc('pet_create', {
      p_household: householdId,
      p_name: p.name,
      p_species: p.species,
      p_breed: p.breed,
      p_birth: p.birth || null,
      p_notes: p.notes,
    }),
  archive: (petId: string) => rpc('pet_archive', { p_pet: petId }),
  addAppointment: (petId: string, reason: string, startsAt: string, place: string) =>
    rpc('pet_appointment_add', {
      p_pet: petId,
      p_reason: reason,
      p_starts: new Date(startsAt).toISOString(),
      p_place: place,
    }),
  setAppointment: (id: string, status: 'done' | 'cancelled') =>
    rpc('pet_appointment_set', { p_appointment: id, p_status: status }),
  addReminder: (petId: string, title: string, due: string) =>
    rpc('pet_reminder_add', { p_pet: petId, p_title: title, p_due: due }),
  setReminder: (id: string, done: boolean) =>
    rpc('pet_reminder_set', { p_reminder: id, p_done: done }),
}
