import { z } from 'zod'
import { getSupabase } from '@/infrastructure/supabase/client'
import { notificationSchema, preferencesSchema, type Preferences } from './notifications'

async function rpc(name: string, args: Record<string, unknown>) {
  const { data, error } = await getSupabase().rpc(name, args)
  if (error) throw error
  return data
}

export const notificationsRepository = {
  /** Los avisos propios de este hogar (la base de datos ya filtra por usuario y pertenencia). */
  async list(householdId: string) {
    const { data, error } = await getSupabase()
      .from('notifications')
      .select('id, category, title, body, created_at, read_at')
      .eq('household_id', householdId)
      .order('created_at', { ascending: false })
      .limit(50)
    if (error) throw error
    return z.array(notificationSchema).parse(data)
  },
  markRead: (id: string) => rpc('notification_mark_read', { p_notification: id }),
  markAllRead: (householdId: string) =>
    rpc('notification_mark_all_read', { p_household: householdId }),
  async preferences() {
    const { data, error } = await getSupabase()
      .from('notification_preferences')
      .select('*')
      .maybeSingle()
    if (error) throw error
    return data ? preferencesSchema.parse(data) : null
  },
  savePreferences: (p: Preferences) =>
    rpc('notification_preferences_save', {
      p_tasks: p.tasks,
      p_activities: p.activities,
      p_pets: p.pets,
      p_pantry: p.pantry,
      p_quiet: p.quietEnabled,
      p_start: p.quietStart,
      p_end: p.quietEnd,
      p_timezone: p.timezone,
    }),
}
