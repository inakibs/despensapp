/** Unidades y conversiones comunes (recetas, planificación, despensa). */
export const UNITS = ['ud', 'g', 'kg', 'ml', 'L', 'pack', 'cda', 'cdta'] as const
export type Unit = (typeof UNITS)[number]

const FAMILY: Record<Unit, { base: Unit; factor: number }> = {
  ud: { base: 'ud', factor: 1 },
  pack: { base: 'pack', factor: 1 },
  g: { base: 'g', factor: 1 },
  kg: { base: 'g', factor: 1000 },
  ml: { base: 'ml', factor: 1 },
  L: { base: 'ml', factor: 1000 },
  cda: { base: 'ml', factor: 15 },
  cdta: { base: 'ml', factor: 5 },
}

/** Pasa a la unidad base de su familia (kg→g, L→ml). */
export function toBase(quantity: number, unit: Unit) {
  const { base, factor } = FAMILY[unit]
  return { quantity: quantity * factor, unit: base }
}

export const compatible = (a: Unit, b: Unit) => FAMILY[a].base === FAMILY[b].base

/** Convierte entre unidades de la misma familia; `null` si no son compatibles. */
export function convert(quantity: number, from: Unit, to: Unit): number | null {
  if (!compatible(from, to)) return null
  return (quantity * FAMILY[from].factor) / FAMILY[to].factor
}

const trim = (n: number) => String(Number(n.toFixed(2))).replace('.', ',')

/** Texto legible: 1500 g → «1,5 kg», 250 ml → «250 ml». */
export function formatQuantity(quantity: number, unit: Unit) {
  if (unit === 'g' && quantity >= 1000) return `${trim(quantity / 1000)} kg`
  if (unit === 'ml' && quantity >= 1000) return `${trim(quantity / 1000)} L`
  if (unit === 'kg' && quantity < 1) return `${trim(quantity * 1000)} g`
  if (unit === 'L' && quantity < 1) return `${trim(quantity * 1000)} ml`
  return `${trim(quantity)} ${unit}`
}
