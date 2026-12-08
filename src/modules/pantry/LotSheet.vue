<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  describeMovement,
  formatAmount,
  lotState,
  totalLabel,
  type Group,
  type Location,
  type Lot,
  type Movement,
} from './pantry'

const props = defineProps<{
  group: Group
  locations: Location[]
  today: Date
  readonly: boolean
  busy: boolean
  history: (lots: Lot[]) => Promise<Movement[]>
}>()
const emit = defineEmits<{
  use: [lot: Lot, quantity: number, kind: 'consume' | 'waste']
  freeze: [lot: Lot, frozen: boolean]
  move: [lot: Lot, locationId: string]
  restock: []
  close: []
}>()

const amounts = ref<Record<string, number>>({})
const movements = ref<Movement[]>([])
const where = (lot: Lot) => props.locations.find((l) => l.id === lot.location_id)?.name ?? ''
const amountOf = (lot: Lot) => Math.min(amounts.value[lot.id] ?? 1, lot.quantity)

onMounted(async () => {
  movements.value = await props.history(props.group.lots)
})
</script>

<template>
  <div class="bar-backdrop" aria-hidden="true" @click="emit('close')"></div>
  <div class="sheet-open" role="dialog" :aria-label="group.name" @keydown.esc="emit('close')">
    <header class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <h2 class="text-lg font-semibold break-words">{{ group.icon }} {{ group.name }}</h2>
        <p class="text-muted">
          {{ group.lots.length }} {{ group.lots.length === 1 ? 'lote' : 'lotes' }} ·
          {{ totalLabel(group.lots) }}
        </p>
      </div>
      <button
        class="btn-ghost min-h-11 w-11 shrink-0 px-0"
        type="button"
        aria-label="Cerrar"
        @click="emit('close')"
      >
        ✕
      </button>
    </header>

    <p v-if="!group.lots.length" class="text-muted">Ya no quedan existencias.</p>
    <section
      v-for="lot in group.lots"
      :key="lot.id"
      class="grid gap-2 rounded-xl border border-border bg-surface-raised p-3"
      :aria-label="`Lote de ${formatAmount(lot)} en ${where(lot)}`"
    >
      <div class="flex items-center justify-between gap-2">
        <strong>{{ formatAmount(lot) }} · {{ where(lot) }}</strong>
        <span class="badge" :class="`badge-${lotState(lot, today).tone}`">
          {{ lotState(lot, today).label }}
        </span>
      </div>
      <div v-if="!readonly" class="flex flex-wrap items-center gap-2">
        <label class="sr-only" :for="`qty-${lot.id}`">Cantidad a retirar</label>
        <input
          :id="`qty-${lot.id}`"
          class="input min-h-10 w-20"
          type="number"
          min="0"
          step="any"
          inputmode="decimal"
          :max="lot.quantity"
          :value="amountOf(lot)"
          @input="amounts[lot.id] = Number(($event.target as HTMLInputElement).value)"
        />
        <button
          class="btn-small"
          type="button"
          :disabled="busy"
          @click="emit('use', lot, amountOf(lot), 'consume')"
        >
          Consumir
        </button>
        <button
          class="btn-small"
          type="button"
          :disabled="busy"
          @click="emit('use', lot, amountOf(lot), 'waste')"
        >
          Desperdicio
        </button>
        <button
          class="btn-small"
          type="button"
          :disabled="busy"
          @click="emit('freeze', lot, lot.status !== 'frozen')"
        >
          {{ lot.status === 'frozen' ? 'Descongelar' : 'Congelar' }}
        </button>
        <label class="sr-only" :for="`loc-${lot.id}`">Mover a</label>
        <select
          :id="`loc-${lot.id}`"
          class="input min-h-10 w-auto"
          :value="lot.location_id"
          :disabled="busy"
          @change="emit('move', lot, ($event.target as HTMLSelectElement).value)"
        >
          <option v-for="location in locations" :key="location.id" :value="location.id">
            {{ location.name }}
          </option>
        </select>
      </div>
      <p v-if="lot.status === 'frozen'" class="text-sm text-muted">
        La app no recalcula la fecha al congelar.
      </p>
    </section>

    <button v-if="!readonly" class="btn-ghost" type="button" @click="emit('restock')">
      ＋ Otro lote
    </button>

    <section v-if="movements.length" aria-label="Historial">
      <h3 class="text-sm font-semibold">Historial</h3>
      <ul class="grid gap-0.5 text-sm text-muted">
        <li v-for="movement in movements" :key="movement.id">
          {{ new Date(movement.occurred_at).toLocaleDateString('es-ES') }} ·
          {{ describeMovement(movement) }}
        </li>
      </ul>
    </section>
  </div>
</template>
