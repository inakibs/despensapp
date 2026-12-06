import { z } from 'zod'
import { getSupabase } from '@/infrastructure/supabase/client'
import { categorySchema, itemSchema, productRowSchema, type Item, type Product } from './shopping'

const items = () => getSupabase().from('shopping_list_items')

export interface NewEntry {
  name: string
  categoryId: string
  catalogId?: string
  householdProductId?: string
}

export const shoppingRepository = {
  async listId(householdId: string) {
    const { data, error } = await getSupabase()
      .from('shopping_lists')
      .select('id')
      .eq('household_id', householdId)
      .single()
    if (error) throw error
    return z.object({ id: z.string() }).parse(data).id
  },
  async items(listId: string) {
    const { data, error } = await items()
      .select('id, name_snapshot, note, status, purchased_at, updated_at, product_categories(icon)')
      .eq('list_id', listId)
      .order('created_at')
    if (error) throw error
    return z.array(itemSchema).parse(data)
  },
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
  async createProduct(householdId: string, name: string, categoryId: string) {
    const { data, error } = await getSupabase()
      .from('household_products')
      .insert({ household_id: householdId, name, category_id: categoryId })
      .select('id')
      .single()
    if (error) throw error
    return z.object({ id: z.string() }).parse(data).id
  },
  async add(listId: string, entry: NewEntry) {
    const { error } = await items().insert({
      list_id: listId,
      name_snapshot: entry.name,
      category_id: entry.categoryId,
      catalog_product_id: entry.catalogId ?? null,
      household_product_id: entry.householdProductId ?? null,
    })
    if (error) throw error
  },
  async setStatus(id: string, status: Item['status']) {
    // .single() convierte en error un cambio que la RLS haya filtrado.
    const { error } = await items().update({ status }).eq('id', id).select('id').single()
    if (error) throw error
  },
  async remove(id: string) {
    const { error } = await items().delete().eq('id', id).select('id').single()
    if (error) throw error
  },
}
