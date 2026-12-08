<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { findByName, type Product } from '@/shared/catalog'
import AppNotice from '@/shared/components/AppNotice.vue'
import LoadState from '@/shared/components/LoadState.vue'
import { useOnline } from '@/shared/composables/useOnline'
import AddLotSheet from './AddLotSheet.vue'
import LotSheet from './LotSheet.vue'
import { groupLots, reviewLots, totalLabel, type Group, type Lot } from './pantry'
import type { NewLot } from './pantryRepository'
import { usePantry } from './usePantry'

const props = defineProps<{ householdId: string; readonly: boolean }>()
const { data, loading, failed, error, busy, load, add, use, setFrozen, move, history } = usePantry(
  props.householdId,
)
const online = useOnline()
const today = new Date()
const route = useRoute()
const router = useRouter()

// Llegada desde la compra: abre el formulario con el producto elegido.
const offered = typeof route.query.guardar === 'string' ? route.query.guardar.slice(0, 80) : ''
let handled = false
watch(
  data,
  (loaded) => {
    if (handled || !loaded) return
    handled = true
    if (!offered) return
    if (!props.readonly) adding.value = { query: '', product: entryFor(offered) }
    void router.replace({ name: 'pantry' })
  },
  { immediate: true },
)

const locationId = ref<string | null>(null)
const onlyReview = ref(false)
const openKey = ref<string | null>(null)
const adding = ref<{ query: string; product: { name: string; product?: Product } | null } | null>(
  null,
)
const draft = ref('')

const groups = computed(() =>
  groupLots(
    data.value?.lots ?? [],
    { locationId: locationId.value, onlyReview: onlyReview.value },
    today,
  ),
)
const all = computed(() =>
  groupLots(data.value?.lots ?? [], { locationId: null, onlyReview: false }, today),
)
const review = computed(() => reviewLots(data.value?.lots ?? [], today))
const urgent = computed(
  () =>
    review.value.filter(
      (lot) => lot.date_value && lot.date_value <= today.toISOString().slice(0, 10),
    ).length,
)
const open = computed<Group | undefined>(() => all.value.find((g) => g.key === openKey.value))
const disabled = computed(() => props.readonly || !online.value)

async function save(lot: Omit<NewLot, 'householdId'>) {
  if (await add(lot)) adding.value = null
}
function use1(lot: Lot, quantity: number, kind: 'consume' | 'waste') {
  void use(lot, quantity, kind).then(() => {
    if (!all.value.some((g) => g.key === openKey.value)) openKey.value = null
  })
}
/** Producto del catálogo con ese nombre, si existe; si no, solo el nombre. */
function entryFor(name: string) {
  const product = findByName(data.value?.products ?? [], name, (p) => p.name)
  return product ? { name: product.name, product } : { name }
}
function restock() {
  if (!open.value) return
  adding.value = { query: open.value.name, product: entryFor(open.value.name) }
  openKey.value = null
}
function startAdding() {
  adding.value = { query: draft.value, product: null }
  draft.value = ''
}
</script>

<template>
  <section class="grid gap-4 pb-24">
    <AppNotice v-if="error" tone="error">{{ error }}</AppNotice>
    <LoadState :loading="loading" :failed="failed" @retry="load">
      <h2 class="text-xl font-semibold">Despensa</h2>
      <div class="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Ubicación">
        <button
          class="chip"
          type="button"
          :aria-pressed="locationId === null"
          @click="locationId = null"
        >
          Todo
        </button>
        <button
          v-for="location in data?.locations"
          :key="location.id"
          class="chip"
          type="button"
          :aria-pressed="locationId === location.id"
          @click="locationId = location.id"
        >
          {{ location.name }}
        </button>
      </div>

      <div
        v-if="review.length"
        class="flex items-center justify-between gap-2 rounded-xl border border-border bg-notice-surface p-3"
      >
        <span>
          <strong>Por revisar:</strong>
          {{ urgent ? `${urgent} caducado/hoy · ` : '' }}{{ review.length - urgent }} caducan pronto
        </span>
        <button
          class="btn-small"
          type="button"
          :aria-pressed="onlyReview"
          @click="onlyReview = !onlyReview"
        >
          {{ onlyReview ? 'Ver todo' : 'Solo esto' }}
        </button>
      </div>

      <div
        v-if="!data?.lots.length"
        class="grid gap-1 rounded-xl border border-dashed border-border p-5 text-center"
      >
        <strong>La despensa está vacía</strong>
        <span class="text-muted">
          {{
            readonly
              ? 'Aún no hay nada guardado.'
              : 'Escribe abajo para guardar tu primer producto.'
          }}
        </span>
      </div>
      <p v-else-if="!groups.length" class="text-muted">Nada que mostrar con este filtro.</p>
      <ul v-else class="grid gap-2">
        <li v-for="group in groups" :key="group.key">
          <button class="pantry-row" type="button" @click="openKey = group.key">
            <span class="text-2xl" aria-hidden="true">{{ group.icon }}</span>
            <span class="min-w-0">
              <strong class="break-words">{{ group.name }}</strong>
              <small class="block text-muted">
                {{ totalLabel(group.lots) }}
                {{ group.lots.length > 1 ? `· ${group.lots.length} lotes` : '' }}
              </small>
            </span>
            <span class="badge" :class="`badge-${group.worst.tone}`">{{ group.worst.label }}</span>
          </button>
        </li>
      </ul>

      <div v-if="!readonly" class="bar-closed">
        <form class="flex gap-2" @submit.prevent="startAdding">
          <label class="sr-only" for="pantry-query">Guardar producto</label>
          <input
            id="pantry-query"
            v-model="draft"
            class="input min-h-12 min-w-0 flex-1 basis-0"
            placeholder="Guardar producto…"
            maxlength="80"
            autocomplete="off"
            :disabled="disabled"
            @focus="startAdding"
          />
          <button class="btn min-h-12 w-auto shrink-0" type="submit" :disabled="disabled">
            Añadir
          </button>
        </form>
      </div>

      <LotSheet
        v-if="open"
        :group="open"
        :locations="data?.locations ?? []"
        :today="today"
        :readonly="disabled"
        :busy="busy"
        :history="history"
        @use="use1"
        @freeze="setFrozen"
        @move="move"
        @restock="restock"
        @close="openKey = null"
      />
      <AddLotSheet
        v-if="adding && data"
        :products="data.products"
        :categories="data.categories"
        :locations="data.locations"
        :query="adding.query"
        :product="adding.product"
        :busy="busy"
        @save="save"
        @close="adding = null"
      />
    </LoadState>
  </section>
</template>
