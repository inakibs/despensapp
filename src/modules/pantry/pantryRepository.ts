import { z } from 'zod'
import { getSupabase } from '@/infrastructure/supabase/client'
import { locationSchema, lotSchema, movementSchema, type DateType, type Unit } from './pantry'

export interface NewLot {
  householdId: string
  name: string
  catalogId: string | null
  householdProductId: string | null
  categoryId: string | null
  locationId: string
  quantity: number
  unit: Unit
  dateType: DateType
  date: string | null
  frozen: boolean
}

const rpc = async (name: string, args: Record<string, unknown>) => {
  const { data, error } = await getSupabase().rpc(name, args)
  if (error) throw error
  return data as unknown
}

export const pantryRepository = {
  async locations(householdId: string) {
    const { data, error } = await getSupabase()
      .from('pantry_locations')
      .select('id, name')
      .eq('household_id', householdId)
      .order('created_at')
    if (error) throw error
    return z.array(locationSchema).parse(data)
  },
  async lots(householdId: string) {
    const { data, error } = await getSupabase()
      .from('pantry_items')
      .select(
        'id, name_snapshot, location_id, quantity, unit, date_type, date_value, status, category_id, product_categories(icon)',
      )
      .eq('household_id', householdId)
      .in('status', ['available', 'frozen'])
      .order('created_at')
    if (error) throw error
    return z.array(lotSchema).parse(data)
  },
  async movements(lotIds: string[]) {
    if (!lotIds.length) return []
    const { data, error } = await getSupabase()
      .from('pantry_movements')
      .select('id, pantry_item_id, movement_type, quantity_delta, occurred_at, reason')
      .in('pantry_item_id', lotIds)
      .order('occurred_at', { ascending: false })
      .limit(6)
    if (error) throw error
    return z.array(movementSchema).parse(data)
  },
  async add(lot: NewLot) {
    return z.string().parse(
      await rpc('pantry_add', {
        p_household: lot.householdId,
        p_name: lot.name,
        p_catalog: lot.catalogId,
        p_hproduct: lot.householdProductId,
        p_category: lot.categoryId,
        p_location: lot.locationId,
        p_quantity: lot.quantity,
        p_unit: lot.unit,
        p_date_type: lot.dateType,
        p_date: lot.date,
        p_frozen: lot.frozen,
        p_purchased: null,
      }),
    )
  },
  async use(lotId: string, quantity: number, kind: 'consume' | 'waste') {
    await rpc('pantry_use', { p_item: lotId, p_quantity: quantity, p_kind: kind, p_reason: null })
  },
  async setFrozen(lotId: string, frozen: boolean) {
    await rpc('pantry_set_frozen', { p_item: lotId, p_frozen: frozen })
  },
  async move(lotId: string, locationId: string) {
    await rpc('pantry_move', { p_item: lotId, p_location: locationId })
  },
}
