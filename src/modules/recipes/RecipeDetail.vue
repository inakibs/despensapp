<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { sessionUserId } from '@/core/auth/session'
import AppNotice from '@/shared/components/AppNotice.vue'
import ConfirmStep from '@/shared/components/ConfirmStep.vue'
import LoadState from '@/shared/components/LoadState.vue'
import { formatQuantity } from '@/shared/units'
import { useRecipes } from './useRecipes'
import { DIFFICULTIES, scaleQuantity, visibilityLabel, type Recipe } from './recipes'
import type { RecipeInput } from './recipesRepository'

const props = defineProps<{ householdId: string; readonly: boolean; id: string }>()
const router = useRouter()
const state = useRecipes(props.householdId)
const recipe = computed(() => state.data.value?.recipes.find((r) => r.id === props.id))
const servings = ref<number | null>(null)
const target = computed(() => servings.value ?? recipe.value?.servings ?? 1)
const mine = computed(() => recipe.value?.owner_user_id === sessionUserId.value)
const confirming = ref(false)

const sorted = <T,>(list: T[], key: (x: T) => number) => [...list].sort((a, b) => key(a) - key(b))
const difficulty = (r: Recipe) => DIFFICULTIES.find((d) => d.value === r.difficulty)?.label

async function duplicate(r: Recipe) {
  const input: RecipeInput = {
    title: `${r.title} (copia)`,
    description: r.description,
    servings: r.servings,
    prepMinutes: r.prep_minutes,
    cookMinutes: r.cook_minutes,
    difficulty: r.difficulty,
    freezable: r.freezable,
    notes: r.notes,
    householdId: null,
    ingredients: sorted(r.recipe_ingredients, (i) => i.sort_order).map((i) => ({
      name: i.ingredient_name,
      quantity: i.quantity,
      unit: i.unit,
      note: i.preparation_note ?? '',
      catalogId: i.catalog_product_id,
      householdProductId: i.household_product_id,
    })),
    steps: sorted(r.recipe_steps, (s) => s.step_number).map((s) => s.instruction),
    tags: r.recipe_tags.map((t) => t.tag),
  }
  const id = await state.create(input)
  if (id) await router.push({ name: 'recipe', params: { id } })
}

async function archive(r: Recipe) {
  if (await state.archive(r.id)) await router.push({ name: 'recipes' })
}
</script>

<template>
  <LoadState :loading="state.loading.value" :failed="state.failed.value" @retry="state.load">
    <template v-if="recipe">
      <ConfirmStep
        v-if="confirming"
        title="¿Archivar la receta?"
        action="Archivar"
        :busy="state.busy.value"
        @confirm="archive(recipe)"
        @cancel="confirming = false"
      >
        «{{ recipe.title }}» dejará de mostrarse. Los menús ya planificados la conservan por nombre.
      </ConfirmStep>
      <template v-else>
        <RouterLink class="btn-ghost w-auto justify-self-start" :to="{ name: 'recipes' }"
          >‹ Recetas</RouterLink
        >
        <h1 class="text-2xl font-semibold break-words">{{ recipe.title }}</h1>
        <p class="flex flex-wrap items-center gap-2 text-sm text-muted">
          <span class="badge border-border">{{ visibilityLabel(recipe) }}</span>
          <span v-if="recipe.publication === 'pending'" class="badge badge-warn"
            >⏳ Pendiente de revisión</span
          >
          <span v-if="difficulty(recipe)">{{ difficulty(recipe) }}</span>
          <span v-if="recipe.prep_minutes || recipe.cook_minutes">
            · {{ (recipe.prep_minutes ?? 0) + (recipe.cook_minutes ?? 0) }} min
          </span>
          <span v-if="recipe.freezable" class="badge badge-cold">❄ Apta para congelar</span>
        </p>
        <p v-if="recipe.description" class="break-words">{{ recipe.description }}</p>
        <p v-if="recipe.recipe_tags.length" class="flex flex-wrap gap-1">
          <span v-for="t in recipe.recipe_tags" :key="t.tag" class="badge border-border text-muted"
            >#{{ t.tag }}</span
          >
        </p>

        <div class="flex flex-wrap gap-2">
          <button
            class="btn-ghost w-auto"
            type="button"
            :disabled="state.busy.value"
            @click="state.setFavorite(recipe.id, !recipe.recipe_favorites.length)"
          >
            {{ recipe.recipe_favorites.length ? '★ Quitar de favoritas' : '☆ Favorita' }}
          </button>
          <RouterLink
            class="btn-ghost w-auto"
            :to="{ name: 'planning', query: { receta: recipe.id } }"
            >Añadir al menú</RouterLink
          >
          <button
            v-if="!readonly"
            class="btn-ghost w-auto"
            type="button"
            :disabled="state.busy.value"
            @click="duplicate(recipe)"
          >
            Duplicar
          </button>
          <RouterLink
            v-if="mine && !readonly"
            class="btn-ghost w-auto"
            :to="{ name: 'recipe-edit', params: { id: recipe.id } }"
            >Editar</RouterLink
          >
        </div>

        <div class="flex items-center gap-2">
          <strong>Raciones</strong>
          <button
            class="btn-ghost w-auto shrink-0"
            type="button"
            aria-label="Menos raciones"
            @click="servings = Math.max(1, target - 1)"
          >
            −
          </button>
          <strong aria-live="polite">{{ target }}</strong>
          <button
            class="btn-ghost w-auto shrink-0"
            type="button"
            aria-label="Más raciones"
            @click="servings = target + 1"
          >
            ＋
          </button>
          <small v-if="target !== recipe.servings" class="text-muted"
            >Escalado desde {{ recipe.servings }}</small
          >
        </div>

        <section aria-label="Ingredientes">
          <h2 class="text-lg font-semibold">Ingredientes</h2>
          <ul>
            <li
              v-for="i in sorted(recipe.recipe_ingredients, (x) => x.sort_order)"
              :key="i.id"
              class="flex justify-between gap-3 border-b border-border py-2"
            >
              <span class="break-words"
                >{{ i.ingredient_name
                }}<small v-if="i.preparation_note" class="text-muted">
                  · {{ i.preparation_note }}</small
                ></span
              >
              <span class="whitespace-nowrap text-muted">
                {{
                  i.quantity !== null && i.unit
                    ? formatQuantity(scaleQuantity(i.quantity, recipe.servings, target), i.unit)
                    : 'al gusto'
                }}
              </span>
            </li>
          </ul>
        </section>
        <section v-if="recipe.recipe_steps.length" aria-label="Pasos">
          <h2 class="text-lg font-semibold">Pasos</h2>
          <ol class="grid list-decimal gap-2 pl-5">
            <li
              v-for="s in sorted(recipe.recipe_steps, (x) => x.step_number)"
              :key="s.id"
              class="break-words"
            >
              {{ s.instruction }}
            </li>
          </ol>
        </section>
        <p v-if="recipe.notes" class="text-sm text-muted break-words">{{ recipe.notes }}</p>

        <section
          v-if="mine && !readonly"
          class="grid gap-2 border-t border-border pt-3"
          aria-label="Compartir"
        >
          <template v-if="recipe.publication === 'pending'">
            <p class="text-sm text-muted">
              Propuesta enviada. Nadie más la ve hasta que se revise.
            </p>
            <button
              class="btn-ghost"
              type="button"
              :disabled="state.busy.value"
              @click="state.setPublication(recipe.id, false)"
            >
              Retirar propuesta
            </button>
          </template>
          <template v-else>
            <p class="text-sm text-muted">
              Puedes proponerla para la biblioteca pública. Se revisa antes de mostrarse y solo
              aparecería con tu nombre público.
            </p>
            <button
              class="btn-ghost"
              type="button"
              :disabled="state.busy.value"
              @click="state.setPublication(recipe.id, true)"
            >
              Proponer a la biblioteca pública
            </button>
          </template>
          <button class="btn-ghost text-danger" type="button" @click="confirming = true">
            Archivar receta
          </button>
        </section>
        <AppNotice v-if="state.error.value" tone="error">{{ state.error.value }}</AppNotice>
      </template>
    </template>
    <AppNotice v-else tone="info">No se encuentra esta receta.</AppNotice>
  </LoadState>
</template>
