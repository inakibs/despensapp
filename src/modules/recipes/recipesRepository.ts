import { z } from 'zod'
import { getSupabase } from '@/infrastructure/supabase/client'
import { recipeSchema, type IngredientDraft } from './recipes'
import type { Unit } from '@/shared/units'

const SELECT =
  'id, owner_user_id, household_id, visibility, publication, public_author, copy_count, title, description, servings, prep_minutes, cook_minutes, difficulty, freezable, notes, archived_at, recipe_ingredients(id, catalog_product_id, household_product_id, ingredient_name, quantity, unit, preparation_note, sort_order), recipe_steps(id, step_number, instruction), recipe_tags(tag), recipe_favorites(user_id)'

export interface RecipeInput {
  title: string
  description: string | null
  servings: number
  prepMinutes: number | null
  cookMinutes: number | null
  difficulty: 'easy' | 'medium' | 'hard' | null
  freezable: boolean
  notes: string | null
  /** `null` = privada; un id = receta del hogar. */
  householdId: string | null
  ingredients: (Omit<IngredientDraft, 'quantity' | 'unit'> & {
    quantity: number | null
    unit: Unit | null
    catalogId: string | null
    householdProductId: string | null
  })[]
  steps: string[]
  tags: string[]
}

const queueItem = z.object({
  recipe_id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  author: z.string().nullable(),
  publication: z.string(),
  report_count: z.number(),
  reasons: z.record(z.string(), z.number()),
  ingredients: z.array(z.string()),
  steps: z.array(z.string()),
})
export type ModerationItem = z.infer<typeof queueItem>

const recipes = () => getSupabase().from('recipes')
const fail = (error: unknown) => {
  if (error) throw error
}

async function writeChildren(id: string, input: RecipeInput) {
  const db = getSupabase()
  fail((await db.from('recipe_ingredients').delete().eq('recipe_id', id)).error)
  fail((await db.from('recipe_steps').delete().eq('recipe_id', id)).error)
  fail((await db.from('recipe_tags').delete().eq('recipe_id', id)).error)
  if (input.ingredients.length)
    fail(
      (
        await db.from('recipe_ingredients').insert(
          input.ingredients.map((i, n) => ({
            recipe_id: id,
            ingredient_name: i.name,
            quantity: i.quantity,
            unit: i.unit,
            catalog_product_id: i.catalogId,
            household_product_id: i.householdProductId,
            preparation_note: i.note || null,
            sort_order: n,
          })),
        )
      ).error,
    )
  if (input.steps.length)
    fail(
      (
        await db.from('recipe_steps').insert(
          input.steps.map((instruction, n) => ({
            recipe_id: id,
            step_number: n + 1,
            instruction,
          })),
        )
      ).error,
    )
  if (input.tags.length)
    fail(
      (await db.from('recipe_tags').insert(input.tags.map((tag) => ({ recipe_id: id, tag }))))
        .error,
    )
}

const columns = (input: RecipeInput) => ({
  title: input.title,
  description: input.description,
  servings: input.servings,
  prep_minutes: input.prepMinutes,
  cook_minutes: input.cookMinutes,
  difficulty: input.difficulty,
  freezable: input.freezable,
  notes: input.notes,
  visibility: input.householdId ? ('household' as const) : ('private' as const),
  household_id: input.householdId,
})

export const recipesRepository = {
  async list() {
    const { data, error } = await recipes()
      .select(SELECT)
      .neq('visibility', 'public')
      .order('title')
    if (error) throw error
    return z.array(recipeSchema).parse(data)
  },
  /** Biblioteca pública: lo último publicado primero (incluye las propias, también las ocultas). */
  async library() {
    const { data, error } = await recipes()
      .select(SELECT)
      .eq('visibility', 'public')
      .order('published_at', { ascending: false })
      .limit(100)
    if (error) throw error
    return z.array(recipeSchema).parse(data)
  },
  /** Copia pública activa de una receta propia (si existe). */
  async publishedCopy(id: string) {
    const { data, error } = await recipes()
      .select('id, publication')
      .eq('published_from', id)
      .eq('visibility', 'public')
      .maybeSingle()
    if (error) throw error
    return data ? z.object({ id: z.string(), publication: z.string() }).parse(data) : null
  },
  async get(id: string) {
    const { data, error } = await recipes().select(SELECT).eq('id', id).maybeSingle()
    if (error) throw error
    return data ? recipeSchema.parse(data) : null
  },
  async create(input: RecipeInput) {
    const { data, error } = await recipes().insert(columns(input)).select('id').single()
    if (error) throw error
    const id = z.object({ id: z.string() }).parse(data).id
    try {
      await writeChildren(id, input)
    } catch (cause) {
      await recipes().delete().eq('id', id)
      throw cause
    }
    return id
  },
  async update(id: string, input: RecipeInput) {
    fail(
      (
        await recipes()
          .update({ ...columns(input), updated_at: new Date().toISOString() })
          .eq('id', id)
      ).error,
    )
    await writeChildren(id, input)
  },
  async archive(id: string) {
    fail((await recipes().update({ archived_at: new Date().toISOString() }).eq('id', id)).error)
  },
  async setFavorite(id: string, on: boolean) {
    const table = getSupabase().from('recipe_favorites')
    fail(
      (on ? await table.insert({ recipe_id: id }) : await table.delete().eq('recipe_id', id)).error,
    )
  },
  async publish(id: string, author: string) {
    fail((await getSupabase().rpc('recipe_publish', { p_recipe: id, p_author: author })).error)
  },
  async unpublish(id: string) {
    fail((await getSupabase().rpc('recipe_unpublish', { p_recipe: id })).error)
  },
  async saveCopy(id: string, householdId: string) {
    const { data, error } = await getSupabase().rpc('recipe_save_copy', {
      p_recipe: id,
      p_household: householdId,
    })
    if (error) throw error
    return z.string().parse(data)
  },
  async report(id: string, reason: string, detail: string) {
    fail(
      (
        await getSupabase().rpc('recipe_report', {
          p_recipe: id,
          p_reason: reason,
          p_detail: detail,
        })
      ).error,
    )
  },
  async isModerator() {
    const { data, error } = await getSupabase().rpc('is_platform_moderator')
    if (error) throw error
    return data === true
  },
  async moderationQueue() {
    const { data, error } = await getSupabase().rpc('moderation_queue')
    if (error) throw error
    return z.array(queueItem).parse(data)
  },
  async moderate(id: string, action: 'restore' | 'remove') {
    fail((await getSupabase().rpc('moderation_resolve', { p_recipe: id, p_action: action })).error)
  },
}
