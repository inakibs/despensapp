import { describe, expect, it } from 'vitest'
import { parseIngredient, parseRecipeText } from './documentParser'

const ALITAS = `Alitas de pollo en salsa de soja, miel y limón
INGREDIENTES

1kg de alitas de pollo
5 dientes de ajo
40gr de zumo de limón
½ cdta de jengibre en polvo
Pimienta negra

PASOS

Pon en el vaso los ajos y trocea 6 segundos en velocidad 5
Retira el cubilete y programa 15 minutos, 110º

COCCIÓN

 THERMOMIX
100 - 110ºC
120 min

OTROS DATOS
`

const PASTA = `pasta casalinga (La Tagliatella)
INGREDIENTES (2 personas)
160 gr Tagliatelle
3 longanizas blancas
1 puñado de piñones
2 cucharadas de salsa de tomate
200 ml de nata fresca
Hojas de Albahaca
Aceite de Oliva (AOVE)

PASOS
1. Corta los champiñones.
2) Saltéalos.

OTROS DATOS
Con moderación`

describe('parseIngredient', () => {
  it('lee cantidad y unidad pegadas o separadas', () => {
    expect(parseIngredient('1kg de alitas de pollo')).toMatchObject({
      name: 'alitas de pollo',
      quantity: '1',
      unit: 'kg',
    })
    expect(parseIngredient('40gr de zumo de limón')).toMatchObject({
      name: 'zumo de limón',
      quantity: '40',
      unit: 'g',
    })
    expect(parseIngredient('160 gr Tagliatelle')).toMatchObject({
      name: 'Tagliatelle',
      quantity: '160',
      unit: 'g',
    })
    expect(parseIngredient('200 ml de nata fresca')).toMatchObject({ quantity: '200', unit: 'ml' })
  })
  it('entiende fracciones y cucharadas', () => {
    expect(parseIngredient('½ cdta de jengibre en polvo')).toMatchObject({
      name: 'jengibre en polvo',
      quantity: '0,5',
      unit: 'cdta',
    })
    expect(parseIngredient('2 cucharadas de salsa de tomate')).toMatchObject({
      quantity: '2',
      unit: 'cda',
    })
    expect(parseIngredient('1/2 l de leche')).toMatchObject({ quantity: '0,5', unit: 'L' })
  })
  it('deja dientes y puñados como nota y cuenta unidades', () => {
    expect(parseIngredient('5 dientes de ajo')).toMatchObject({
      name: 'ajo',
      quantity: '',
      unit: '',
      note: '5 dientes',
    })
    expect(parseIngredient('1 puñado de piñones')).toMatchObject({
      name: 'piñones',
      note: '1 puñado',
    })
    expect(parseIngredient('3 longanizas blancas')).toMatchObject({
      name: 'longanizas blancas',
      quantity: '3',
      unit: 'ud',
    })
  })
  it('sin cantidad queda «al gusto»', () => {
    expect(parseIngredient('Pimienta negra')).toMatchObject({
      name: 'Pimienta negra',
      quantity: '',
      unit: '',
    })
    expect(parseIngredient('Aceite de Oliva (AOVE)').name).toBe('Aceite de Oliva (AOVE)')
  })
})

describe('parseRecipeText', () => {
  it('lee una receta con cocción', () => {
    const d = parseRecipeText(ALITAS)
    expect(d.title).toBe('Alitas de pollo en salsa de soja, miel y limón')
    expect(d.ingredients).toHaveLength(5)
    expect(d.steps).toHaveLength(2)
    expect(d.cook).toBe('120')
    expect(d.notes).toBe('Cocción: THERMOMIX · 100 - 110ºC · 120 min')
    expect(d.warnings.join(' ')).toMatch(/raciones/)
    expect(d.warnings.join(' ')).toMatch(/COCCIÓN/)
  })
  it('lee raciones, numeración de pasos y otros datos', () => {
    const d = parseRecipeText(PASTA)
    expect(d.servings).toBe(2)
    expect(d.steps).toEqual(['Corta los champiñones.', 'Saltéalos.'])
    expect(d.notes).toBe('Con moderación')
    expect(d.warnings).toEqual([])
  })
  it('avisa si faltan apartados', () => {
    const d = parseRecipeText('Solo un título')
    expect(d.warnings.join(' ')).toMatch(/ingredientes/)
    expect(d.warnings.join(' ')).toMatch(/pasos/)
  })
})
