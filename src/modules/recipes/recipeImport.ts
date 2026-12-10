import { z } from 'zod'
import { UNITS } from '@/shared/units'
import { parseTags, type IngredientDraft } from './recipes'

export const importResponseSchema = z.object({
  recipe: z.object({
    title: z.string(),
    description: z.string().nullish(),
    servings: z.number().nullish(),
    prep_minutes: z.number().nullish(),
    cook_minutes: z.number().nullish(),
    difficulty: z.enum(['easy', 'medium', 'hard']).nullish(),
    ingredients: z.array(
      z.object({
        name: z.string(),
        quantity: z.number().nullish(),
        unit: z.enum(UNITS).nullish(),
        note: z.string().nullish(),
      }),
    ),
    steps: z.array(z.string()),
    tags: z.array(z.string()).default([]),
    notes: z.string().nullish(),
    corrections: z.array(z.string()).default([]),
    warnings: z.array(z.string()).default([]),
  }),
})

/** Valores para precargar el formulario de receta. Nada se guarda hasta que la persona lo revise. */
export interface ImportDraft {
  title: string
  description: string
  servings: number
  prep: string
  cook: string
  difficulty: '' | 'easy' | 'medium' | 'hard'
  notes: string
  tags: string
  steps: string[]
  ingredients: IngredientDraft[]
  corrections: string[]
  warnings: string[]
}

export function toDraft(raw: unknown): ImportDraft {
  const { recipe } = importResponseSchema.parse(raw)
  const warnings = [...recipe.warnings]
  if (!recipe.servings) warnings.push('No aparecen las raciones: revisa el valor por defecto (4).')
  const text = (n: number | null | undefined) => (n ? String(Math.round(n)) : '')
  return {
    title: recipe.title.trim(),
    description: recipe.description?.trim() ?? '',
    servings: recipe.servings && recipe.servings > 0 ? recipe.servings : 4,
    prep: text(recipe.prep_minutes),
    cook: text(recipe.cook_minutes),
    difficulty: recipe.difficulty ?? '',
    notes: recipe.notes?.trim() ?? '',
    tags: parseTags(recipe.tags.join(',')).join(', '),
    steps: recipe.steps.map((s) => s.trim()).filter(Boolean),
    ingredients: recipe.ingredients
      .filter((i) => i.name.trim())
      .map((i) => {
        const hasQuantity = !!i.quantity && i.quantity > 0 && !!i.unit
        return {
          name: i.name.trim(),
          quantity: hasQuantity ? String(i.quantity).replace('.', ',') : '',
          unit: hasQuantity && i.unit ? i.unit : '',
          note: i.note?.trim() ?? '',
        }
      }),
    corrections: recipe.corrections,
    warnings,
  }
}

/** El borrador pasa de la pantalla de importar al formulario; vive solo en memoria. */
let pending: ImportDraft | null = null
export const keepDraft = (draft: ImportDraft) => (pending = draft)
export function takeDraft() {
  const draft = pending
  pending = null
  return draft
}

export const IMPORT_ERRORS: Record<string, string> = {
  limit: 'Has llegado al límite diario de importaciones. Inténtalo mañana.',
  too_large: 'El archivo es demasiado grande (máximo 4 MB).',
  unsupported: 'Solo se admiten documentos Word (.docx), PDF o texto.',
  unreadable: 'No se pudo leer el documento.',
}
