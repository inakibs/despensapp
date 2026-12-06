import { z } from 'zod'

export const itemSchema = z.object({
  id: z.string(),
  name_snapshot: z.string(),
  note: z.string().nullable(),
  status: z.enum(['pending', 'purchased', 'removed']),
  purchased_at: z.string().nullable(),
  updated_at: z.string(),
  product_categories: z.object({ icon: z.string() }).nullable(),
})
export type Item = z.infer<typeof itemSchema>

export const categorySchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  icon: z.string(),
})
export type Category = z.infer<typeof categorySchema>

export const productRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  category_id: z.string(),
})

export interface Product {
  id: string
  name: string
  categoryId: string
  source: 'catalog' | 'household'
}

const RECENT = 12

export const fold = (text: string) =>
  text.trim().replace(/\s+/g, ' ').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function tidy(name: string): string {
  const clean = name.trim().replace(/\s+/g, ' ')
  return clean.charAt(0).toUpperCase() + clean.slice(1)
}

export function findByName<T>(list: T[], name: string, nameOf: (entry: T) => string) {
  return list.find((entry) => fold(nameOf(entry)) === fold(name))
}

/** Con texto se busca en todo el catálogo; la categoría solo filtra cuando no hay texto. */
export function filterProducts(products: Product[], categoryId: string | null, query: string) {
  const q = fold(query)
  const category = q ? null : categoryId
  return products
    .filter((p) => (!category || p.categoryId === category) && fold(p.name).includes(q))
    .sort((a, b) => {
      const starts = Number(fold(b.name).startsWith(q)) - Number(fold(a.name).startsWith(q))
      return starts || a.name.localeCompare(b.name, 'es')
    })
}

export const canCreate = (products: Product[], query: string) =>
  fold(query) !== '' && !findByName(products, query, (p) => p.name)

export function splitItems(items: Item[]) {
  return {
    pending: items.filter((item) => item.status === 'pending'),
    recent: items
      .filter((item) => item.status !== 'pending')
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .slice(0, RECENT),
  }
}
