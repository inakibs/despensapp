import { z } from 'zod'
import { getSupabase } from '@/infrastructure/supabase/client'
import { entrySchema, planSchema, shoppingLineSchema, isoDate, addDays } from './planning'

const fail = (error: unknown) => {
  if (error) throw error
}

export const planningRepository = {
  /** Plan de la semana que empieza en `start`; se crea si no existe. */
  async weekPlan(householdId: string, start: Date) {
    const db = getSupabase()
    const startIso = isoDate(start)
    const found = await db
      .from('meal_plans')
      .select('id, start_date, end_date')
      .eq('household_id', householdId)
      .eq('start_date', startIso)
      .maybeSingle()
    fail(found.error)
    return found.data ? planSchema.parse(found.data) : null
  },
  async createPlan(householdId: string, start: Date) {
    const { data, error } = await getSupabase()
      .from('meal_plans')
      .insert({
        household_id: householdId,
        name: `Semana del ${isoDate(start)}`,
        start_date: isoDate(start),
        end_date: isoDate(addDays(start, 6)),
      })
      .select('id, start_date, end_date')
      .single()
    if (error) throw error
    return planSchema.parse(data)
  },
  async entries(planId: string) {
    const { data, error } = await getSupabase()
      .from('meal_plan_entries')
      .select('id, recipe_id, title_snapshot, scheduled_date, meal_type, servings, status')
      .eq('meal_plan_id', planId)
      .order('created_at')
    if (error) throw error
    return z.array(entrySchema).parse(data)
  },
  async addEntry(
    planId: string,
    householdId: string,
    entry: { recipeId: string | null; title: string; date: string; meal: string; servings: number },
  ) {
    fail(
      (
        await getSupabase().from('meal_plan_entries').insert({
          meal_plan_id: planId,
          household_id: householdId,
          recipe_id: entry.recipeId,
          title_snapshot: entry.title,
          scheduled_date: entry.date,
          meal_type: entry.meal,
          servings: entry.servings,
        })
      ).error,
    )
  },
  async removeEntry(id: string) {
    fail((await getSupabase().from('meal_plan_entries').delete().eq('id', id)).error)
  },
  async shopping(planId: string) {
    const { data, error } = await getSupabase().rpc('plan_shopping', { p_plan: planId })
    if (error) throw error
    return z.array(shoppingLineSchema).parse(data)
  },
}
