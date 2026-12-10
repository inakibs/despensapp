import { z } from 'zod'
import { getSupabase } from '@/infrastructure/supabase/client'
import { recipeSchema, type IngredientDraft } from './recipes'
import type { Unit } from '@/shared/units'

const SELECT =
  'id, owner_user_id, household_id, visibility, publication, title, description, servings, prep_minutes, cook_minutes, difficulty, freezable, notes, archived_at, recipe_ingredients(id, catalog_product_id, household_product_id, ingredient_name, quantity, unit, preparation_note, sort_order), recipe_steps(id, step_number, instruction), recipe_tags(tag), recipe_favorites(user_id)'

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

export class ImportError extends Error {
  constructor(readonly code: string) {
    super(code)
  }
}

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

function toBase64(bytes: Uint8Array) {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000)
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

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
  /** Envía un documento o texto a la función de servidor y devuelve el borrador sin validar. */
  async importDocument(input: { text: string } | { file: File }) {
    let body: Record<string, string>
    if ('text' in input) body = { text: input.text }
    else {
      const name = input.file.name.toLowerCase()
      const mime = name.endsWith('.docx')
        ? DOCX
        : name.endsWith('.pdf')
          ? 'application/pdf'
          : input.file.type
      body = { mime, data: toBase64(new Uint8Array(await input.file.arrayBuffer())) }
    }
    const { data, error } = await getSupabase().functions.invoke('import-recipe', { body })
    if (error) {
      const response = (error as { context?: Response }).context
      const code = await response?.json().then(
        (j: { error?: string }) => j.error ?? 'provider',
        () => 'provider',
      )
      throw new ImportError(code ?? 'provider')
    }
    return data as unknown
  },
  async list() {
    const { data, error } = await recipes().select(SELECT).order('title')
    if (error) throw error
    return z.array(recipeSchema).parse(data)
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
  async setPublication(id: string, propose: boolean) {
    fail(
      (await getSupabase().rpc('recipe_set_publication', { p_recipe: id, p_propose: propose }))
        .error,
    )
  },
}
