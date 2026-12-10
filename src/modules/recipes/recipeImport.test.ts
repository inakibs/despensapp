import { describe, expect, it } from 'vitest'
import { keepDraft, takeDraft, toDraft } from './recipeImport'

const raw = {
  recipe: {
    title: ' Alitas de pollo ',
    servings: null,
    cook_minutes: 120,
    ingredients: [
      { name: 'Alitas de pollo', quantity: 1, unit: 'kg', note: null },
      { name: 'Ajo', quantity: null, unit: null, note: '5 dientes' },
      { name: 'Jengibre en polvo', quantity: 0.5, unit: 'cdta', note: null },
      { name: '  ', quantity: 1, unit: 'g', note: null },
      { name: 'Pimienta negra', quantity: 2, unit: null, note: null },
    ],
    steps: [' Trocea los ajos ', ''],
    tags: ['Pollo', 'pollo'],
    notes: 'Thermomix 100 °C',
    corrections: ['Pimient → Pimienta'],
    warnings: [],
  },
}

describe('importar receta', () => {
  it('convierte la respuesta en un borrador editable', () => {
    const d = toDraft(raw)
    expect(d.title).toBe('Alitas de pollo')
    expect(d.cook).toBe('120')
    expect(d.steps).toEqual(['Trocea los ajos'])
    expect(d.tags).toBe('pollo')
    expect(d.ingredients).toHaveLength(4)
    expect(d.ingredients[0]).toMatchObject({ quantity: '1', unit: 'kg' })
    expect(d.ingredients[1]).toMatchObject({ quantity: '', unit: '', note: '5 dientes' })
    expect(d.ingredients[2]).toMatchObject({ quantity: '0,5', unit: 'cdta' })
  })
  it('descarta cantidades sin unidad y avisa de raciones ausentes', () => {
    const d = toDraft(raw)
    expect(d.ingredients[3]).toMatchObject({ quantity: '', unit: '' })
    expect(d.servings).toBe(4)
    expect(d.warnings.join(' ')).toMatch(/raciones/)
    expect(d.corrections).toEqual(['Pimient → Pimienta'])
  })
  it('rechaza unidades fuera de la lista', () => {
    expect(() =>
      toDraft({
        recipe: { ...raw.recipe, ingredients: [{ name: 'X', quantity: 1, unit: 'taza' }] },
      }),
    ).toThrow()
  })
  it('el borrador se entrega una sola vez', () => {
    keepDraft(toDraft(raw))
    expect(takeDraft()?.title).toBe('Alitas de pollo')
    expect(takeDraft()).toBeNull()
  })
})
