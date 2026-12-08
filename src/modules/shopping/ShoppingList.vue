<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppNotice from '@/shared/components/AppNotice.vue'
import LoadState from '@/shared/components/LoadState.vue'
import { useOnline } from '@/shared/composables/useOnline'
import ShoppingBar from './ShoppingBar.vue'
import { splitItems, type Item } from './shopping'
import { useShopping } from './useShopping'

const props = defineProps<{ householdId: string; readonly: boolean }>()
const { data, loading, failed, error, load, pick, create, toggle } = useShopping(props.householdId)
const online = useOnline()
const lists = computed(() => splitItems(data.value?.items ?? []))
const disabled = computed(() => props.readonly || !online.value)

// Tras comprar se ofrece guardar en la despensa; nunca se crea stock por sí solo.
const offer = ref<string | null>(null)
function buy(item: Item) {
  toggle(item)
  offer.value = item.name_snapshot
}

function createProduct(name: string, categoryId: string | null) {
  const fallback = data.value?.categories.find((category) => category.slug === 'otros')?.id
  const target = categoryId ?? fallback
  if (target) void create(name, target)
}
</script>

<template>
  <section class="grid gap-4 pb-24" aria-label="Lista de la compra">
    <AppNotice v-if="error" tone="error">{{ error }}</AppNotice>
    <AppNotice v-if="offer && !readonly" tone="info">
      «{{ offer }}» comprado.
      <RouterLink
        class="font-semibold underline"
        :to="{ name: 'pantry', query: { guardar: offer } }"
      >
        Guardar en la despensa
      </RouterLink>
      ·
      <button class="underline" type="button" @click="offer = null">Ahora no</button>
    </AppNotice>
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
            @click="buy(item)"
          >
            <span class="text-3xl" aria-hidden="true">
              {{ item.product_categories?.icon ?? '🛒' }}
            </span>
            <span>{{ item.name_snapshot }}</span>
          </button>
        </li>
      </ul>

      <h2 class="font-semibold">Añadidos recientemente</h2>
      <p v-if="!lists.recent.length" class="text-muted">Aquí aparecerá lo que compres o quites.</p>
      <ul v-else class="tiles">
        <li v-for="item in lists.recent" :key="item.id">
          <button
            class="tile tile-green"
            type="button"
            :disabled="disabled"
            :aria-label="`Volver a añadir: ${item.name_snapshot}`"
            @click="toggle(item)"
          >
            <span class="text-3xl" aria-hidden="true">
              {{ item.product_categories?.icon ?? '🛒' }}
            </span>
            <span>{{ item.name_snapshot }}</span>
          </button>
        </li>
      </ul>

      <ShoppingBar
        v-if="data && !readonly"
        :household-id="householdId"
        :products="data.products"
        :categories="data.categories"
        :items="data.items"
        :disabled="disabled"
        :error="error"
        @pick="pick"
        @create="createProduct"
      />
    </LoadState>
  </section>
</template>
