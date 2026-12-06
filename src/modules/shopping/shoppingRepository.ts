import { z } from 'zod'
import { getSupabase } from '@/infrastructure/supabase/client'
import { itemSchema, productSchema, type Item, type Product } from './shopping'

const items = () => getSupabase().from('shopping_list_items')

export const shoppingRepository = {
  async listId(space: { householdId: string } | { userId: string }) {
    const [column, value] =
      'householdId' in space ? ['household_id', space.householdId] : ['owner_user_id', space.userId]
    const { data, error } = await getSupabase()
      .from('shopping_lists')
      .select('id')
      .eq(column, value)
      .single()
    if (error) throw error
    return z.object({ id: z.string() }).parse(data).id
  },
  async items(listId: string) {
    const { data, error } = await items()
      .select('id, name_snapshot, note, status, purchased_at, product_categories(icon)')
      .eq('list_id', listId)
      .order('created_at')
    if (error) throw error
    return z.array(itemSchema).parse(data)
  },
  async products() {
    const { data, error } = await getSupabase()
      .from('product_catalog')
      .select('id, name, category_id')
      .eq('is_active', true)
      .order('name')
    if (error) throw error
    return z.array(productSchema).parse(data)
  },
  async add(listId: string, name: string, product: Product | undefined) {
    const { error } = await items().insert({
      list_id: listId,
      name_snapshot: product?.name ?? name,
      catalog_product_id: product?.id ?? null,
      category_id: product?.category_id ?? null,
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
