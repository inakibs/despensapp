import { z } from 'zod'
import { fold } from '@/shared/catalog'
import { UNITS, type Unit } from '@/shared/units'

export const DIFFICULTIES = [
  { value: 'easy', label: 'Fácil' },
  { value: 'medium', label: 'Media' },
  { value: 'hard', label: 'Difícil' },
] as const

export const ingredientSchema = z.object({
  id: z.string(),
  catalog_product_id: z.string().nullable(),
  household_product_id: z.string().nullable(),
  ingredient_name: z.string(),
  quantity: z.number().nullable(),
  unit: z.enum(UNITS).nullable(),
  preparation_note: z.string().nullable(),
  sort_order: z.number(),
})

export const recipeSchema = z.object({
  id: z.string(),
  owner_user_id: z.string(),
  household_id: z.string().nullable(),
  visibility: z.enum(['private', 'household', 'public']),
  publication: z.enum(['none', 'pending', 'approved', 'rejected']),
  title: z.string(),
  description: z.string().nullable(),
  servings: z.number(),
  prep_minutes: z.number().nullable(),
  cook_minutes: z.number().nullable(),
  difficulty: z.enum(['easy', 'medium', 'hard']).nullable(),
  freezable: z.boolean(),
  notes: z.string().nullable(),
  archived_at: z.string().nullable(),
  recipe_ingredients: z.array(ingredientSchema),
  recipe_steps: z.array(
    z.object({ id: z.string(), step_number: z.number(), instruction: z.string() }),
  ),
  recipe_tags: z.array(z.object({ tag: z.string() })),
  recipe_favorites: z.array(z.object({ user_id: z.string() })),
})
export type Recipe = z.infer<typeof recipeSchema>
export type Ingredient = z.infer<typeof ingredientSchema>

export type Scope = 'all' | 'household' | 'mine' | 'favorites'

export const SCOPES: { value: Scope; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'household', label: 'Hogar' },
  { value: 'mine', label: 'Mías' },
  { value: 'favorites', label: 'Favoritas' },
]

export const visibilityLabel = (recipe: Pick<Recipe, 'visibility'>) =>
  recipe.visibility === 'household'
    ? '🏠 Hogar'
    : recipe.visibility === 'public'
      ? '🌍 Pública'
      : '🔒 Privada'

/** Solo recetas del hogar activo o privadas; nunca las de otro hogar. */
export const inContext = (recipes: Recipe[], householdId: string) =>
  recipes.filter(
    (r) => !r.archived_at && (r.household_id === null || r.household_id === householdId),
  )

export function filterRecipes(recipes: Recipe[], scope: Scope, query: string, userId: string) {
  const q = fold(query)
  return recipes
    .filter((r) => {
      if (scope === 'household' && r.visibility !== 'household') return false
      if (scope === 'mine' && r.owner_user_id !== userId) return false
      if (scope === 'favorites' && !r.recipe_favorites.length) return false
      if (!q) return true
      const haystack = [
        r.title,
        ...r.recipe_tags.map((t) => t.tag),
        ...r.recipe_ingredients.map((i) => i.ingredient_name),
      ]
      return haystack.some((text) => fold(text).includes(q))
    })
    .sort((a, b) => a.title.localeCompare(b.title, 'es'))
}

/** Cantidad del ingrediente para otras raciones (solo vista, no cambia la receta). */
export const scaleQuantity = (quantity: number, from: number, to: number) => (quantity * to) / from

export function parseTags(text: string) {
  return [
    ...new Set(
      text
        .split(',')
        .map((t) => fold(t))
        .filter((t) => t.length > 0 && t.length <= 30),
    ),
  ]
}

export interface IngredientDraft {
  name: string
  quantity: string
  unit: Unit | ''
  note: string
}

/** Primer problema del formulario, o `null` si se puede guardar. */
export function recipeProblem(title: string, servings: number, ingredients: IngredientDraft[]) {
  if (!title.trim()) return 'Escribe un nombre.'
  if (!(servings > 0)) return 'Las raciones deben ser mayores que 0.'
  const filled = ingredients.filter((i) => i.name.trim())
  if (!filled.length) return 'Añade al menos un ingrediente.'
  for (const i of filled) {
    const q = i.quantity.trim() === '' ? null : Number(i.quantity.replace(',', '.'))
    if (q !== null && !(q > 0)) return `La cantidad de «${i.name.trim()}» no es válida.`
    if ((q === null) !== (i.unit === ''))
      return `«${i.name.trim()}» necesita cantidad y unidad, o ninguna.`
  }
  return null
}
