import { z } from 'zod'

export const itemSchema = z.object({
  id: z.string(),
  name_snapshot: z.string(),
  note: z.string().nullable(),
  status: z.enum(['pending', 'purchased']),
  purchased_at: z.string().nullable(),
  product_categories: z.object({ icon: z.string() }).nullable(),
})
export type Item = z.infer<typeof itemSchema>

export const productSchema = z.object({ id: z.string(), name: z.string(), category_id: z.string() })
export type Product = z.infer<typeof productSchema>

const RECENT = 12

const fold = (text: string) =>
  text.trim().replace(/\s+/g, ' ').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function findByName<T>(list: T[], name: string, nameOf: (entry: T) => string) {
  return list.find((entry) => fold(nameOf(entry)) === fold(name))
}

export function splitItems(items: Item[]) {
  return {
    pending: items.filter((item) => item.status === 'pending'),
    recent: items
      .filter((item) => item.status === 'purchased')
      .sort((a, b) => (b.purchased_at ?? '').localeCompare(a.purchased_at ?? ''))
      .slice(0, RECENT),
  }
}
