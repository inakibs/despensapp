import type { Unit } from '@/shared/units'
import { fold } from '@/shared/catalog'
import type { ImportDraft } from './recipeImport'

/** Lector por reglas de recetas con secciones INGREDIENTES / PASOS (sin IA, en el navegador). */

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 }

const UNIT_WORDS: Record<string, Unit> = {
  kg: 'kg',
  kilo: 'kg',
  kilos: 'kg',
  g: 'g',
  gr: 'g',
  grs: 'g',
  gramo: 'g',
  gramos: 'g',
  ml: 'ml',
  cl: 'ml',
  l: 'L',
  lt: 'L',
  litro: 'L',
  litros: 'L',
  cda: 'cda',
  cdas: 'cda',
  cucharada: 'cda',
  cucharadas: 'cda',
  cdta: 'cdta',
  cdtas: 'cdta',
  cucharadita: 'cdta',
  cucharaditas: 'cdta',
}
// Medidas sin unidad convertible: se quedan como nota y no como cantidad.
const NOTE_WORDS = [
  'diente',
  'dientes',
  'puñado',
  'puñados',
  'pizca',
  'pizcas',
  'rama',
  'ramas',
  'hoja',
  'hojas',
  'loncha',
  'lonchas',
  'lata',
  'latas',
]

const SECTION_NAMES: Record<string, string[]> = {
  ingredients: ['ingredientes'],
  steps: ['pasos', 'preparacion', 'elaboracion', 'instrucciones', 'procedimiento'],
  cooking: ['coccion'],
  other: ['otros datos', 'notas', 'observaciones'],
}

function sectionOf(line: string) {
  const key = fold(
    line
      .replace(/\(.*?\)/g, '')
      .replace(/[:\s]+$/, '')
      .trim(),
  )
  return Object.entries(SECTION_NAMES).find(([, names]) => names.includes(key))?.[0] ?? null
}

const QUANTITY = /^(\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?|[½¼¾⅓⅔])\s*/

function parseNumber(text: string) {
  const fraction = FRACTIONS[text]
  if (fraction) return fraction
  const ratio = /^(\d+)\s*\/\s*(\d+)$/.exec(text)
  if (ratio) return Number(ratio[1]) / Number(ratio[2])
  return Number(text.replace(',', '.'))
}

export function parseIngredient(raw: string) {
  const line = raw
    .trim()
    .replace(/[.;,]+$/, '')
    .trim()
  const match = QUANTITY.exec(line)
  if (!match) return { name: line, quantity: '', unit: '' as const, note: '' }
  const number = parseNumber(match[1] ?? '')
  let rest = line.slice(match[0].length)
  const word = /^([A-Za-zÀ-ÿ.]+)\s*(.*)$/.exec(rest)
  const unit = word ? UNIT_WORDS[fold(word[1] ?? '').replace(/\./g, '')] : undefined
  const noteWord = word && NOTE_WORDS.map(fold).includes(fold(word[1] ?? ''))
  const tidy = (text: string) => text.replace(/^(de|del)\s+/i, '').trim()
  if (unit && word) {
    return { name: tidy(word[2] ?? ''), quantity: String(number).replace('.', ','), unit, note: '' }
  }
  if (noteWord && word) {
    return {
      name: tidy(word[2] ?? ''),
      quantity: '',
      unit: '' as const,
      note: `${match[1]} ${word[1]}`,
    }
  }
  rest = tidy(rest)
  return { name: rest, quantity: String(number).replace('.', ','), unit: 'ud' as const, note: '' }
}

export function parseRecipeText(text: string): ImportDraft {
  const lines = text.split(/\r?\n/).map((l) => l.trim())
  const first = lines.findIndex(Boolean)
  const title = (lines[first] ?? '').replace(/\s+/g, ' ')
  const groups: Record<string, string[]> = { ingredients: [], steps: [], cooking: [], other: [] }
  let servings: number | null = null
  let current: string | null = null
  for (const line of lines.slice(first + 1)) {
    if (!line) continue
    const section = sectionOf(line)
    if (section) {
      current = section
      const count = /\((\d+)\s*(?:personas?|raciones|porciones)\)/i.exec(line)
      if (count) servings = Number(count[1])
      continue
    }
    if (current) groups[current]?.push(line)
  }

  const warnings: string[] = []
  const ingredients = (groups.ingredients ?? []).map(parseIngredient).filter((i) => i.name)
  const steps = (groups.steps ?? [])
    .map((s) => s.replace(/^\d+\s*[.)-]\s*/, '').trim())
    .filter(Boolean)
  if (!title) warnings.push('No se encontró el título.')
  if (!ingredients.length)
    warnings.push('No se encontraron ingredientes: ¿hay un apartado «INGREDIENTES»?')
  if (!steps.length) warnings.push('No se encontraron pasos: ¿hay un apartado «PASOS»?')
  if (!servings) warnings.push('No aparecen las raciones: revisa el valor por defecto (4).')

  const cooking = groups.cooking ?? []
  const minutes = cooking.map((l) => /(\d+)\s*min/i.exec(l)?.[1]).find(Boolean)
  if (minutes) warnings.push('El tiempo de cocción sale del apartado COCCIÓN: revísalo.')
  const notes = [cooking.length ? `Cocción: ${cooking.join(' · ')}` : '', ...(groups.other ?? [])]
    .filter(Boolean)
    .join('\n')

  return {
    title,
    description: '',
    servings: servings ?? 4,
    prep: '',
    cook: minutes ?? '',
    difficulty: '',
    notes,
    tags: '',
    steps,
    ingredients,
    corrections: [],
    warnings,
  }
}
