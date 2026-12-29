import { describe, expect, it } from 'vitest'
import {
  filterRecipes,
  inContext,
  libraryErrorMessage,
  parseTags,
  recipeProblem,
  scaleQuantity,
  type Recipe,
} from './recipes'

const recipe = (over: Partial<Recipe> & { id: string }): Recipe => ({
  owner_user_id: 'yo',
  household_id: null,
  visibility: 'private',
  publication: 'none',
  public_author: null,
  copy_count: 0,
  title: 'Lentejas',
  description: null,
  servings: 4,
  prep_minutes: null,
  cook_minutes: null,
  difficulty: null,
  freezable: false,
  notes: null,
  archived_at: null,
  recipe_ingredients: [],
  recipe_steps: [],
  recipe_tags: [],
  recipe_favorites: [],
  ...over,
})

describe('recetas', () => {
  it('no mezcla hogares ni archivadas', () => {
    const list = [
      recipe({ id: '1' }),
      recipe({ id: '2', visibility: 'household', household_id: 'a' }),
      recipe({ id: '3', visibility: 'household', household_id: 'b' }),
      recipe({ id: '4', archived_at: '2026-12-01' }),
    ]
    expect(inContext(list, 'a').map((r) => r.id)).toEqual(['1', '2'])
  })

  it('busca por nombre, ingrediente y etiqueta sin tildes', () => {
    const list = [
      recipe({
        id: '1',
        title: 'Tortilla',
        recipe_ingredients: [
          {
            id: 'i',
            catalog_product_id: null,
            household_product_id: null,
            ingredient_name: 'Patata',
            quantity: null,
            unit: null,
            preparation_note: null,
            sort_order: 0,
          },
        ],
      }),
      recipe({ id: '2', title: 'Sopa', recipe_tags: [{ tag: 'cuchara' }] }),
    ]
    expect(filterRecipes(list, 'all', 'PATATA', 'yo').map((r) => r.id)).toEqual(['1'])
    expect(filterRecipes(list, 'all', 'cuchára', 'yo').map((r) => r.id)).toEqual(['2'])
  })

  it('filtra por ámbito', () => {
    const list = [
      recipe({ id: '1', title: 'A', recipe_favorites: [{ user_id: 'yo' }] }),
      recipe({
        id: '2',
        title: 'B',
        owner_user_id: 'otra',
        visibility: 'household',
        household_id: 'a',
      }),
    ]
    expect(filterRecipes(list, 'mine', '', 'yo').map((r) => r.id)).toEqual(['1'])
    expect(filterRecipes(list, 'household', '', 'yo').map((r) => r.id)).toEqual(['2'])
    expect(filterRecipes(list, 'favorites', '', 'yo').map((r) => r.id)).toEqual(['1'])
  })

  it('escala cantidades', () => {
    expect(scaleQuantity(200, 2, 5)).toBe(500)
  })

  it('normaliza etiquetas', () => {
    expect(parseTags('Horno, horno, CUCHARA ,')).toEqual(['horno', 'cuchara'])
  })

  it('valida el formulario', () => {
    const ok = { name: 'Arroz', quantity: '200', unit: 'g' as const, note: '' }
    expect(recipeProblem('X', 4, [ok])).toBeNull()
    expect(recipeProblem(' ', 4, [ok])).toMatch(/nombre/)
    expect(recipeProblem('X', 0, [ok])).toMatch(/raciones/)
    expect(recipeProblem('X', 4, [])).toMatch(/ingrediente/)
    expect(recipeProblem('X', 4, [{ ...ok, quantity: '' }])).toMatch(/cantidad y unidad/)
    expect(recipeProblem('X', 4, [{ ...ok, quantity: '-1' }])).toMatch(/no es válida/)
    expect(recipeProblem('X', 4, [{ name: 'Sal', quantity: '', unit: '', note: '' }])).toBeNull()
  })
})

describe('biblioteca pública', () => {
  it('las recetas públicas no se mezclan con las del hogar', () => {
    const list = [
      recipe({ id: '1' }),
      recipe({ id: '2', visibility: 'public', publication: 'approved', public_author: 'Ane' }),
    ]
    expect(inContext(list, 'a').map((r) => r.id)).toEqual(['1'])
  })
  it('traduce los errores de la base de datos sin exponer detalles', () => {
    expect(libraryErrorMessage({ message: 'rate_limited' }, 'x')).toMatch(/límite/)
    expect(libraryErrorMessage({ message: 'already_reported' }, 'x')).toMatch(/Ya reportaste/)
    expect(libraryErrorMessage({ message: 'detalle interno' }, 'genérico')).toBe('genérico')
    expect(libraryErrorMessage(null, 'genérico')).toBe('genérico')
  })
})
