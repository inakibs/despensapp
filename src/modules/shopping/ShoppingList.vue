<script setup lang="ts">
import { computed, ref } from 'vue'
import AppNotice from '@/shared/components/AppNotice.vue'
import LoadState from '@/shared/components/LoadState.vue'
import { useAction } from '@/shared/composables/useAction'
import { useOnline } from '@/shared/composables/useOnline'
import ShoppingBar from './ShoppingBar.vue'
import { splitItems } from './shopping'
import { useShopping } from './useShopping'

const props = defineProps<{ householdId: string; readonly: boolean }>()
const { data, loading, failed, load, pick, create, toggle, remove } = useShopping(props.householdId)
const { busy, error, run } = useAction()
const online = useOnline()
const editing = ref(false)
const lists = computed(() => splitItems(data.value?.items ?? []))
const disabled = computed(() => props.readonly || busy.value || !online.value)

const attempt = (action: () => Promise<void>) =>
  run(action, 'No se pudo guardar el cambio. Actualiza e inténtalo de nuevo.')

function createProduct(name: string, categoryId: string | null) {
  const fallback = data.value?.categories.find((category) => category.slug === 'otros')?.id
  const target = categoryId ?? fallback
  return attempt(async () => {
    if (!target) throw new Error('Sin categoría')
    await create(name, target)
  })
}
</script>

<template>
  <section class="grid gap-4 pb-4" aria-label="Lista de la compra">
    <AppNotice v-if="error" tone="error">{{ error }}</AppNotice>
    <LoadState :loading="loading" :failed="failed" @retry="load">
      <h2 class="font-semibold">Por comprar · {{ lists.pending.length }}</h2>
      <p v-if="!lists.pending.length" class="text-muted">
        No falta nada. Escribe abajo para añadir productos.
      </p>
      <ul v-else class="tiles">
        <li v-for="item in lists.pending" :key="item.id">
          <button
            class="tile tile-red"
            type="button"
            :disabled="disabled"
            :aria-label="`Marcar comprado: ${item.name_snapshot}`"
            @click="attempt(() => toggle(item))"
          >
            <span class="text-3xl" aria-hidden="true">
              {{ item.product_categories?.icon ?? '🛒' }}
            </span>
            <span>{{ item.name_snapshot }}</span>
          </button>
        </li>
      </ul>

      <p v-if="!lists.recent.length" class="text-muted">Aquí aparecerá lo que compres o quites.</p>
      <template v-else>
        <div class="flex items-center justify-between gap-2">
          <h2 class="font-semibold">Añadidos recientemente</h2>
          <button v-if="!readonly" class="btn-small" type="button" @click="editing = !editing">
            {{ editing ? 'Hecho' : 'Borrar' }}
          </button>
        </div>
        <ul class="tiles">
          <li v-for="item in lists.recent" :key="item.id">
            <button
              class="tile tile-green"
              type="button"
              :disabled="disabled"
              :aria-label="`${editing ? 'Quitar de la lista' : 'Volver a añadir'}: ${item.name_snapshot}`"
              @click="attempt(() => (editing ? remove(item) : toggle(item)))"
            >
              <span class="text-3xl" aria-hidden="true">
                {{ editing ? '✕' : (item.product_categories?.icon ?? '🛒') }}
              </span>
              <span>{{ item.name_snapshot }}</span>
              <small>{{
                editing ? 'borrar' : item.status === 'purchased' ? '✓ comprado' : 'quitado'
              }}</small>
            </button>
          </li>
        </ul>
      </template>

      <ShoppingBar
        v-if="data && !readonly"
        :household-id="householdId"
        :products="data.products"
        :categories="data.categories"
        :items="data.items"
        :disabled="disabled"
        @pick="(product) => attempt(() => pick(product))"
        @create="createProduct"
      />
    </LoadState>
  </section>
</template>
