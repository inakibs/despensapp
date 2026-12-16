import { z } from 'zod'
import { getSupabase } from '@/infrastructure/supabase/client'
import { activitySchema } from './activities'

async function rpc(name: string, args: Record<string, unknown>) {
  const { data, error } = await getSupabase().rpc(name, args)
  if (error) throw error
  return data
}

export const activitiesRepository = {
  /** Cierra en servidor las vencidas y devuelve en marcha + últimas finalizadas. */
  async list(householdId: string) {
    await rpc('activity_sync', { p_household: householdId })
    const { data, error } = await getSupabase()
      .from('household_activities')
      .select(
        'id, title, icon, duration_minutes, started_at, expected_end_at, status, started_by, activity_watchers(user_id)',
      )
      .eq('household_id', householdId)
      .in('status', ['running', 'finished'])
      .order('started_at', { ascending: false })
      .limit(20)
    if (error) throw error
    return z.array(activitySchema).parse(data)
  },
  start: (householdId: string, title: string, icon: string, minutes: number, watch: boolean) =>
    rpc('activity_start', {
      p_household: householdId,
      p_title: title,
      p_icon: icon,
      p_minutes: minutes,
      p_watch: watch,
    }),
  close: (id: string, action: 'finish' | 'cancel') =>
    rpc('activity_close', { p_activity: id, p_action: action }),
}
