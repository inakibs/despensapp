<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppNotice from '@/shared/components/AppNotice.vue'
import LoadState from '@/shared/components/LoadState.vue'
import { filterRecipes } from './recipes'
import { useLibrary } from './useLibrary'

const state = useLibrary()
const query = ref('')
const tag = ref('')
const recipes = computed(() => state.data.value?.recipes ?? [])
const tags = computed(() => {
  const count = new Map<string, number>()
  for (const r of recipes.value)
    for (const t of r.recipe_tags) count.set(t.tag, (count.get(t.tag) ?? 0) + 1)
  return [...count]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([t]) => t)
})
const shown = computed(() =>
  filterRecipes(recipes.value, 'all', query.value, '').filter(
    (r) => !tag.value || r.recipe_tags.some((t) => t.tag === tag.value),
  ),
)
</script>

<template>
  <LoadState :loading="state.loading.value" :failed="state.failed.value" @retry="state.load">
    <AppNotice tone="info">
      Recetas de otras personas, visibles para todos. Guarda una copia en tu hogar para usarla en tu
      menú.
    </AppNotice>
    <input
      v-model="query"
      class="input"
      type="search"
      placeholder="Buscar en la biblioteca"
      aria-label="Buscar en la biblioteca"
    />
    <div v-if="tags.length" class="flex gap-2 overflow-x-auto" role="group" aria-label="Etiqueta">
      <button class="chip" type="button" :aria-pressed="tag === ''" @click="tag = ''">Todas</button>
      <button
        v-for="t in tags"
        :key="t"
        class="chip"
        type="button"
        :aria-pressed="tag === t"
        @click="tag = t"
      >
        {{ t }}
      </button>
    </div>
    <ul v-if="shown.length" class="grid gap-2">
      <li v-for="r in shown" :key="r.id">
        <RouterLink class="pantry-row no-underline" :to="{ name: 'recipe', params: { id: r.id } }">
          <span aria-hidden="true" class="text-2xl">🍽️</span>
          <span class="min-w-0">
            <strong class="block break-words">{{ r.title }}</strong>
            <small class="text-muted">
              por {{ r.public_author
              }}<template v-if="r.prep_minutes || r.cook_minutes">
                · {{ (r.prep_minutes ?? 0) + (r.cook_minutes ?? 0) }} min</template
              >
              · {{ r.servings }} raciones
            </small>
          </span>
          <span v-if="r.publication === 'hidden'" class="badge badge-warn">En revisión</span>
          <span v-else-if="r.copy_count" class="badge border-border text-muted">
            {{ r.copy_count }} {{ r.copy_count === 1 ? 'copia' : 'copias' }}
          </span>
        </RouterLink>
      </li>
    </ul>
    <div v-else class="grid gap-1 rounded-xl border border-dashed border-border p-5 text-center">
      <strong>{{ recipes.length ? 'Sin resultados' : 'La biblioteca aún está vacía' }}</strong>
      <span class="text-muted">
        {{
          recipes.length ? 'Prueba con otra búsqueda.' : 'Publica una de tus recetas para empezar.'
        }}
      </span>
    </div>
    <RouterLink
      v-if="state.data.value?.moderator"
      class="btn-ghost"
      :to="{ name: 'recipe-moderation' }"
      >Moderación</RouterLink
    >
  </LoadState>
</template>
