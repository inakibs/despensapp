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

export {
  canCreate,
  categorySchema,
  filterProducts,
  findByName,
  fold,
  productRowSchema,
  tidy,
  type Category,
  type Product,
} from '@/shared/catalog'

const RECENT = 12

export function splitItems(items: Item[]) {
  return {
    pending: items.filter((item) => item.status === 'pending'),
    recent: items
      .filter((item) => item.status !== 'pending')
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .slice(0, RECENT),
  }
}
