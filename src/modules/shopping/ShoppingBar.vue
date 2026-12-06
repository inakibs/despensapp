<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import {
  canCreate,
  filterProducts,
  findByName,
  fold,
  type Category,
  type Item,
  type Product,
} from './shopping'
import { useShoppingUi } from './shoppingUi'

const props = defineProps<{
  householdId: string
  products: Product[]
  categories: Category[]
  items: Item[]
  disabled: boolean
  error: string | null
}>()
const emit = defineEmits<{
  pick: [product: Product]
  create: [name: string, categoryId: string | null]
}>()

const { open, categoryId, query } = useShoppingUi(props.householdId)
const input = ref<HTMLInputElement>()
const labelId = useId()
const icons = computed(() => new Map(props.categories.map((c) => [c.id, c.icon])))
const visible = computed(() => filterProducts(props.products, categoryId.value, query.value))
const creatable = computed(() => canCreate(props.products, query.value))
const inList = (product: Product) =>
  props.items.some(
    (item) => item.status === 'pending' && fold(item.name_snapshot) === fold(product.name),
  )

function pick(product: Product) {
  emit('pick', product)
  query.value = ''
}

function create() {
  emit('create', query.value, categoryId.value)
  query.value = ''
}

function submit() {
  if (!fold(query.value)) {
    // Sin texto no hay nada que añadir: se abre el catálogo para elegir.
    open.value = true
    input.value?.focus()
    return
  }
  // Un nombre exacto añade ese producto; cualquier otro texto crea uno nuevo.
  const exact = findByName(props.products, query.value, (p) => p.name)
  if (exact) pick(exact)
  else create()
}

function close() {
  open.value = false
  query.value = ''
  input.value?.blur()
}
</script>

<template>
  <div v-if="open" class="bar-backdrop" aria-hidden="true" @click="close"></div>
  <div
    :class="open ? 'bar-open' : 'bar-closed'"
    role="region"
    aria-label="Añadir productos"
    @keydown.esc="close"
  >
    <template v-if="open">
      <div class="flex items-start gap-2">
        <div
          class="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1"
          role="group"
          aria-label="Categorías"
        >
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

        <button
          class="btn-ghost hidden min-h-10 min-w-10 px-0 lg:inline-block"
          type="button"
          aria-label="Cerrar catálogo"
          @click="close"
        >
          ✕
        </button>
      </div>

      <ul class="tiles bar-grid">
        <li v-if="creatable">
          <button class="tile border-dashed" type="button" :disabled="disabled" @click="create">
            <span class="text-3xl" aria-hidden="true">＋</span>
            <span>Crear «{{ query.trim() }}»</span>
          </button>
        </li>
        <li v-for="product in visible" :key="`${product.source}-${product.id}`">
          <button
            class="tile"
            :class="inList(product) ? 'tile-red' : 'tile-green'"
            type="button"
            :aria-pressed="inList(product)"
            :disabled="disabled"
            @click="pick(product)"
          >
            <span class="text-3xl" aria-hidden="true">{{
              icons.get(product.categoryId) ?? '🛒'
            }}</span>
            <span>{{ product.name }}</span>
            <small v-if="inList(product)">✓ en la lista</small>
          </button>
        </li>
        <li v-if="!visible.length && !creatable" class="col-span-full text-muted">
          Sin resultados.
        </li>
      </ul>
    </template>

    <p v-if="error" class="text-danger" role="alert">{{ error }}</p>
    <form class="flex gap-2" @submit.prevent="submit">
      <label :id="labelId" class="sr-only" for="shopping-query">Añadir producto</label>
      <input
        id="shopping-query"
        ref="input"
        v-model="query"
        class="input min-h-12 min-w-0 flex-1"
        placeholder="Añadir producto…"
        maxlength="80"
        autocomplete="off"
        enterkeyhint="done"
        :disabled="disabled"
        @focus="open = true"
      />
      <button class="btn min-h-12" type="submit" :disabled="disabled">Añadir</button>
      <button
        v-if="open"
        class="btn-ghost min-h-12 min-w-12 px-0 lg:hidden"
        type="button"
        aria-label="Cerrar catálogo"
        @click="close"
      >
        ✕
      </button>
    </form>
  </div>
</template>
