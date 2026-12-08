import { z } from 'zod'
import { getSupabase } from '@/infrastructure/supabase/client'
import { categorySchema, productRowSchema, type Product } from './catalog'

export const catalogRepository = {
  async categories() {
    const { data, error } = await getSupabase()
      .from('product_categories')
      .select('id, slug, name, icon')
      .eq('is_active', true)
      .order('sort_order')
    if (error) throw error
    return z.array(categorySchema).parse(data)
  },
  /** Catálogo global más productos propios del hogar. */
  async products(householdId: string): Promise<Product[]> {
    const [catalog, own] = await Promise.all([
      getSupabase().from('product_catalog').select('id, name, category_id').eq('is_active', true),
      getSupabase()
        .from('household_products')
        .select('id, name, category_id')
        .eq('household_id', householdId),
    ])
    if (catalog.error) throw catalog.error
    if (own.error) throw own.error
    const rows = z.array(productRowSchema)
    const make = (source: Product['source']) => (row: z.infer<typeof productRowSchema>) => ({
      id: row.id,
      name: row.name,
      categoryId: row.category_id,
      source,
    })
    return [
      ...rows.parse(catalog.data).map(make('catalog')),
      ...rows.parse(own.data).map(make('household')),
    ]
  },
}
