<script setup lang="ts">
import { computed, onMounted, ref, useId } from 'vue'
import { canCreate, filterProducts, fold, type Category, type Item, type Product } from './shopping'

const props = defineProps<{
  products: Product[]
  categories: Category[]
  items: Item[]
  disabled: boolean
}>()
const emit = defineEmits<{
  pick: [product: Product]
  create: [name: string, categoryId: string | null]
  close: []
}>()

const dialog = ref<HTMLDialogElement>()
const query = ref('')
const categoryId = ref<string | null>(null)
const titleId = useId()
const icons = computed(() => new Map(props.categories.map((c) => [c.id, c.icon])))
const visible = computed(() => filterProducts(props.products, categoryId.value, query.value))
const creatable = computed(() => canCreate(props.products, query.value))
const inList = (product: Product) =>
  props.items.some(
    (item) => item.status === 'pending' && fold(item.name_snapshot) === fold(product.name),
  )

// showModal da el foco atrapado y el cierre con Esc sin código propio.
onMounted(() => dialog.value?.showModal())

function create() {
  emit('create', query.value, categoryId.value)
  query.value = ''
}

function submit() {
  if (creatable.value) create()
  else if (visible.value.length === 1 && visible.value[0]) emit('pick', visible.value[0])
}
</script>

<template>
  <dialog
    ref="dialog"
    class="sheet"
    :aria-labelledby="titleId"
    @close="emit('close')"
    @click.self="dialog?.close()"
  >
    <h2 :id="titleId" class="sr-only">Añadir productos</h2>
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

    <ul class="tiles min-h-0 flex-1 content-start overflow-y-auto">
      <li v-if="creatable">
        <button class="tile border-dashed" type="button" :disabled="disabled" @click="create">
          <span class="text-3xl" aria-hidden="true">＋</span>
          <span>Crear «{{ query.trim() }}»</span>
        </button>
      </li>
      <li v-for="product in visible" :key="`${product.source}-${product.id}`">
        <button
          class="tile"
          type="button"
          :aria-pressed="inList(product)"
          :disabled="disabled"
          @click="emit('pick', product)"
        >
          <span class="text-3xl" aria-hidden="true">{{
            icons.get(product.categoryId) ?? '🛒'
          }}</span>
          <span>{{ product.name }}</span>
          <small v-if="inList(product)" class="text-accent">✓ en la lista</small>
        </button>
      </li>
    </ul>

    <form class="flex gap-2" @submit.prevent="submit">
      <input
        v-model="query"
        class="input min-w-0 flex-1"
        aria-label="Buscar o crear producto"
        placeholder="Buscar o crear…"
        maxlength="80"
        autocomplete="off"
        enterkeyhint="done"
      />
      <button class="btn-ghost" type="button" @click="dialog?.close()">Cancelar</button>
    </form>
  </dialog>
</template>
