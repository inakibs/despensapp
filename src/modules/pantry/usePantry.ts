import { useAction } from '@/shared/composables/useAction'
import { useLoad } from '@/shared/composables/useLoad'
import { catalogRepository } from '@/shared/catalogRepository'
import type { Lot, Movement } from './pantry'
import { pantryRepository as repository, type NewLot } from './pantryRepository'

const SAVE_ERROR = 'No se pudo guardar el cambio. Actualiza e inténtalo de nuevo.'

/** La despensa de un hogar. Cada acción es una llamada atómica en el servidor. */
export function usePantry(householdId: string) {
  const state = useLoad(async () => {
    const [locations, lots, products, categories] = await Promise.all([
      repository.locations(householdId),
      repository.lots(householdId),
      catalogRepository.products(householdId),
      catalogRepository.categories(),
    ])
    return { locations, lots, products, categories }
  })
  const { busy, error, run } = useAction()

  function setLots(change: (lots: Lot[]) => Lot[]) {
    const current = state.data.value
    if (current) state.data.value = { ...current, lots: change(current.lots) }
  }
  const patch = (id: string, change: Partial<Lot>) => (lots: Lot[]) =>
    lots.map((lot) => (lot.id === id ? { ...lot, ...change } : lot))

  async function refresh() {
    const current = state.data.value
    if (current) state.data.value = { ...current, lots: await repository.lots(householdId) }
  }

  return {
    ...state,
    busy,
    error,
    add: (lot: Omit<NewLot, 'householdId'>) =>
      run(async () => {
        await repository.add({ ...lot, householdId })
        await refresh()
      }, SAVE_ERROR),
    use: (lot: Lot, quantity: number, kind: 'consume' | 'waste') =>
      run(async () => {
        await repository.use(lot.id, quantity, kind)
        const left = Number((lot.quantity - quantity).toFixed(6))
        setLots((lots) =>
          left > 0
            ? patch(lot.id, { quantity: left })(lots)
            : lots.filter((entry) => entry.id !== lot.id),
        )
      }, SAVE_ERROR),
    setFrozen: (lot: Lot, frozen: boolean) =>
      run(async () => {
        await repository.setFrozen(lot.id, frozen)
        setLots(patch(lot.id, { status: frozen ? 'frozen' : 'available' }))
      }, SAVE_ERROR),
    move: (lot: Lot, locationId: string) =>
      run(async () => {
        await repository.move(lot.id, locationId)
        setLots(patch(lot.id, { location_id: locationId }))
      }, SAVE_ERROR),
    history: (lots: Lot[]): Promise<Movement[]> =>
      repository.movements(lots.map((lot) => lot.id)).catch(() => []),
  }
}
