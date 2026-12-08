<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  filterProducts,
  findByName,
  fold,
  tidy,
  type Category,
  type Product,
} from '@/shared/catalog'
import { DATE_TYPES, UNITS, lotProblem, type DateType, type Location, type Unit } from './pantry'
import type { NewLot } from './pantryRepository'

const props = defineProps<{
  products: Product[]
  categories: Category[]
  locations: Location[]
  query: string
  product: { name: string; product?: Product } | null
  busy: boolean
}>()
const emit = defineEmits<{
  save: [lot: Omit<NewLot, 'householdId'>]
  close: []
}>()

const search = ref(props.query)
const categoryId = ref<string | null>(null)
const picked = ref(props.product)
const quantity = ref(1)
const unit = ref<Unit>('ud')
const locationId = ref(props.locations[0]?.id ?? '')
const dateType = ref<DateType>('expiry')
const date = ref('')
const problem = ref('')

const shown = computed(() => filterProducts(props.products, categoryId.value, search.value))
const custom = computed(() => {
  const name = tidy(search.value)
  return name && !findByName(props.products, name, (p) => p.name) ? name : ''
})
const icon = (product: Product) =>
  props.categories.find((c) => c.id === product.categoryId)?.icon ?? '🛒'
const frozen = computed(
  () => fold(props.locations.find((l) => l.id === locationId.value)?.name ?? '') === 'congelador',
)

function choose(name: string, product?: Product) {
  picked.value = product ? { name, product } : { name }
}

function submit() {
  const current = picked.value
  if (!current) return
  problem.value = lotProblem({
    quantity: quantity.value,
    dateType: dateType.value,
    date: date.value,
  })
  if (problem.value) return
  const product = current.product
  emit('save', {
    name: current.name,
    catalogId: product?.source === 'catalog' ? product.id : null,
    householdProductId: product?.source === 'household' ? product.id : null,
    categoryId: product?.categoryId ?? null,
    locationId: locationId.value,
    quantity: quantity.value,
    unit: unit.value,
    dateType: dateType.value,
    date: dateType.value === 'unknown' ? null : date.value,
    frozen: frozen.value,
  })
}
</script>

<template>
  <div class="bar-backdrop" aria-hidden="true" @click="emit('close')"></div>
  <div
    class="sheet-open"
    role="dialog"
    aria-label="Añadir a la despensa"
    @keydown.esc="emit('close')"
  >
    <header class="flex items-start justify-between gap-2">
      <h2 class="text-lg font-semibold break-words">
        {{ picked ? `Nuevo lote de ${picked.name}` : '¿Qué guardas?' }}
      </h2>
      <button
        class="btn-ghost min-h-11 w-11 shrink-0 px-0"
        type="button"
        aria-label="Cerrar"
        @click="emit('close')"
      >
        ✕
      </button>
    </header>

    <template v-if="!picked">
      <label class="grid gap-1 font-medium">
        Buscar producto
        <input
          v-model="search"
          class="input min-h-12"
          maxlength="80"
          autocomplete="off"
          autofocus
        />
      </label>
      <div class="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Categorías">
        <button
          class="chip"
          type="button"
          :aria-pressed="categoryId === null"
          @click="categoryId = null"
        >
          Todo
        </button>
        <button
          v-for="category in categories"
          :key="category.id"
          class="chip"
          type="button"
          :aria-pressed="categoryId === category.id"
          @click="categoryId = category.id"
        >
          {{ category.icon }} {{ category.name }}
        </button>
      </div>
      <ul class="tiles bar-grid">
        <li v-if="custom">
          <button class="tile border-dashed" type="button" @click="choose(custom)">
            <span class="text-3xl" aria-hidden="true">＋</span>
            <span>Guardar «{{ custom }}»</span>
          </button>
        </li>
        <li v-for="entry in shown" :key="`${entry.source}-${entry.id}`">
          <button class="tile tile-green" type="button" @click="choose(entry.name, entry)">
            <span class="text-3xl" aria-hidden="true">{{ icon(entry) }}</span>
            <span>{{ entry.name }}</span>
          </button>
        </li>
      </ul>
    </template>

    <form v-else class="grid gap-3" novalidate @submit.prevent="submit">
      <div class="grid grid-cols-2 gap-2">
        <label class="grid gap-1 font-medium">
          Cantidad
          <input
            v-model.number="quantity"
            class="input min-h-12"
            type="number"
            min="0"
            step="any"
            inputmode="decimal"
          />
        </label>
        <label class="grid gap-1 font-medium">
          Unidad
          <select v-model="unit" class="input min-h-12">
            <option v-for="option in UNITS" :key="option" :value="option">{{ option }}</option>
          </select>
        </label>
      </div>
      <div role="group" aria-label="Ubicación" class="grid gap-1">
        <span class="font-medium">Ubicación</span>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="location in locations"
            :key="location.id"
            class="chip"
            type="button"
            :aria-pressed="locationId === location.id"
            @click="locationId = location.id"
          >
            {{ location.name }}
          </button>
        </div>
      </div>
      <div role="group" aria-label="Tipo de fecha" class="grid gap-1">
        <span class="font-medium">Tipo de fecha</span>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="type in DATE_TYPES"
            :key="type.value"
            class="chip"
            type="button"
            :aria-pressed="dateType === type.value"
            @click="dateType = type.value"
          >
            {{ type.label }}
          </button>
        </div>
      </div>
      <label v-if="dateType !== 'unknown'" class="grid gap-1 font-medium">
        Fecha
        <input v-model="date" class="input min-h-12" type="date" />
      </label>
      <p v-if="problem" class="font-medium text-danger" role="alert">{{ problem }}</p>
      <p class="text-sm text-muted">
        La app no deduce si un alimento es seguro: solo recuerda la fecha que indiques.
      </p>
      <div class="flex gap-2">
        <button class="btn w-auto px-6" type="submit" :disabled="busy">Guardar lote</button>
        <button class="btn-ghost w-auto px-6" type="button" @click="emit('close')">Cancelar</button>
      </div>
    </form>
  </div>
</template>
