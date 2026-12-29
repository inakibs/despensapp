<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { sessionUserId } from '@/core/auth/session'
import AppNotice from '@/shared/components/AppNotice.vue'
import LoadState from '@/shared/components/LoadState.vue'
import RecipeLibrary from './RecipeLibrary.vue'
import { useRecipes } from './useRecipes'
import { SCOPES, filterRecipes, visibilityLabel, type Scope } from './recipes'

const props = defineProps<{ householdId: string; readonly: boolean }>()
const state = useRecipes(props.householdId)
const query = ref('')
const tab = ref<'mine' | 'public'>('mine')
const scope = ref<Scope>('all')
const shown = computed(() =>
  filterRecipes(
    state.data.value?.recipes ?? [],
    scope.value,
    query.value,
    sessionUserId.value ?? '',
  ),
)
</script>

<template>
  <h1 class="text-2xl font-semibold">Recetas</h1>
  <div class="grid grid-cols-2 gap-2" role="group" aria-label="Origen de las recetas">
    <button
      class="chip justify-center"
      type="button"
      :aria-pressed="tab === 'mine'"
      @click="tab = 'mine'"
    >
      Mis recetas
    </button>
    <button
      class="chip justify-center"
      type="button"
      :aria-pressed="tab === 'public'"
      @click="tab = 'public'"
    >
      Biblioteca pública
    </button>
  </div>
  <RecipeLibrary v-if="tab === 'public'" />
  <LoadState v-else :loading="state.loading.value" :failed="state.failed.value" @retry="state.load">
    <input
      v-model="query"
      class="input"
      type="search"
      placeholder="Buscar por nombre, ingrediente o etiqueta"
      aria-label="Buscar recetas"
    />
    <div class="flex gap-2 overflow-x-auto" role="group" aria-label="Ámbito">
      <button
        v-for="s in SCOPES"
        :key="s.value"
        class="chip"
        type="button"
        :aria-pressed="scope === s.value"
        @click="scope = s.value"
      >
        {{ s.label }}
      </button>
    </div>
    <ul v-if="shown.length" class="grid gap-2">
      <li v-for="r in shown" :key="r.id">
        <RouterLink class="pantry-row no-underline" :to="{ name: 'recipe', params: { id: r.id } }">
          <span aria-hidden="true" class="text-2xl">🍽️</span>
          <span class="min-w-0">
            <strong class="block break-words">{{ r.title }}</strong>
            <small class="text-muted">
              {{ r.servings }} raciones<template v-if="r.prep_minutes || r.cook_minutes">
                · {{ (r.prep_minutes ?? 0) + (r.cook_minutes ?? 0) }} min</template
              >
            </small>
          </span>
          <span class="badge border-border text-muted">
            {{ visibilityLabel(r) }}<template v-if="r.recipe_favorites.length"> ★</template>
          </span>
        </RouterLink>
      </li>
    </ul>
    <div v-else class="grid gap-1 rounded-xl border border-dashed border-border p-5 text-center">
      <strong>{{
        state.data.value?.recipes.length ? 'Sin resultados' : 'Aún no hay recetas'
      }}</strong>
      <span class="text-muted">Prueba con otra búsqueda o crea una receta.</span>
    </div>
    <AppNotice v-if="state.error.value" tone="error">{{ state.error.value }}</AppNotice>
    <template v-if="!readonly">
      <RouterLink class="btn" :to="{ name: 'recipe-new' }">＋ Nueva receta</RouterLink>
      <RouterLink class="btn-ghost" :to="{ name: 'recipe-import' }"
        >Importar desde documento</RouterLink
      >
    </template>
  </LoadState>
</template>
