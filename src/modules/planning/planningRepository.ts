import { z } from 'zod'
import { getSupabase } from '@/infrastructure/supabase/client'
import {
  entrySchema,
  planSchema,
  sessionSchema,
  shoppingLineSchema,
  taskSchema,
  isoDate,
  addDays,
} from './planning'

const fail = (error: unknown) => {
  if (error) throw error
}

export const planningRepository = {
  /** Plan que cubre el día `start` (un plan semanal o quincenal), si existe. */
  async planCovering(householdId: string, start: Date) {
    const iso = isoDate(start)
    const { data, error } = await getSupabase()
      .from('meal_plans')
      .select('id, start_date, end_date')
      .eq('household_id', householdId)
      .lte('start_date', iso)
      .gte('end_date', iso)
      .order('start_date', { ascending: false })
      .limit(1)
    fail(error)
    return data?.[0] ? planSchema.parse(data[0]) : null
  },
  async createPlan(householdId: string, start: Date, span: 7 | 14 = 7) {
    const { data, error } = await getSupabase()
      .from('meal_plans')
      .insert({
        household_id: householdId,
        name: `${span === 14 ? 'Quincena' : 'Semana'} del ${isoDate(start)}`,
        start_date: isoDate(start),
        end_date: isoDate(addDays(start, span - 1)),
      })
      .select('id, start_date, end_date')
      .single()
    if (error) throw error
    return planSchema.parse(data)
  },
  async extend(planId: string) {
    fail((await getSupabase().rpc('plan_extend', { p_plan: planId })).error)
  },
  async copyWeek(planId: string) {
    const { data, error } = await getSupabase().rpc('plan_copy_week', { p_plan: planId })
    if (error) throw error
    return z.number().parse(data)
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
  async shopping(planId: string, from?: string, to?: string) {
    const { data, error } = await getSupabase().rpc('plan_shopping', {
      p_plan: planId,
      p_from: from ?? null,
      p_to: to ?? null,
    })
    if (error) throw error
    return z.array(shoppingLineSchema).parse(data)
  },
  async session(planId: string) {
    const { data, error } = await getSupabase()
      .from('batch_cooking_sessions')
      .select('id, session_date')
      .eq('meal_plan_id', planId)
      .maybeSingle()
    if (error) throw error
    return data ? sessionSchema.parse(data) : null
  },
  async createSession(planId: string, date: string) {
    const { data, error } = await getSupabase().rpc('batch_cooking_create', {
      p_plan: planId,
      p_date: date,
    })
    if (error) throw error
    return z.string().parse(data)
  },
  async tasks(sessionId: string) {
    const { data, error } = await getSupabase()
      .from('batch_cooking_tasks')
      .select('id, recipe_id, title, position, done')
      .eq('session_id', sessionId)
      .order('position')
    if (error) throw error
    return z.array(taskSchema).parse(data)
  },
  async setDone(id: string, done: boolean) {
    fail(
      (
        await getSupabase()
          .from('batch_cooking_tasks')
          .update({ done, done_at: done ? new Date().toISOString() : null })
          .eq('id', id)
      ).error,
    )
  },
  async addTask(sessionId: string, householdId: string, title: string, position: number) {
    fail(
      (
        await getSupabase()
          .from('batch_cooking_tasks')
          .insert({ session_id: sessionId, household_id: householdId, title, position })
      ).error,
    )
  },
  async removeTask(id: string) {
    fail((await getSupabase().from('batch_cooking_tasks').delete().eq('id', id)).error)
  },
}
