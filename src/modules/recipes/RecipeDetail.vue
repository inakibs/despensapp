<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { sessionUserId } from '@/core/auth/session'
import AppNotice from '@/shared/components/AppNotice.vue'
import ConfirmStep from '@/shared/components/ConfirmStep.vue'
import LoadState from '@/shared/components/LoadState.vue'
import { formatQuantity } from '@/shared/units'
import { useRecipes } from './useRecipes'
import {
  DIFFICULTIES,
  REPORT_REASONS,
  scaleQuantity,
  visibilityLabel,
  type Recipe,
  type ReportReason,
} from './recipes'
import type { RecipeInput } from './recipesRepository'

const props = defineProps<{ householdId: string; readonly: boolean; id: string }>()
const router = useRouter()
const state = useRecipes(props.householdId, props.id)
const recipe = computed(
  () =>
    state.data.value?.recipes.find((r) => r.id === props.id) ??
    state.data.value?.focus ??
    undefined,
)
const isPublic = computed(() => recipe.value?.visibility === 'public')
const published = computed(() => state.data.value?.published ?? null)
const servings = ref<number | null>(null)
const target = computed(() => servings.value ?? recipe.value?.servings ?? 1)
const mine = computed(() => recipe.value?.owner_user_id === sessionUserId.value)
const confirming = ref(false)
const publishing = ref(false)
const unpublishing = ref(false)
const reporting = ref(false)
const author = ref('')
const acknowledged = ref(false)
const reason = ref<ReportReason>('spam')
const detail = ref('')
const notice = ref('')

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

async function saveCopy(r: Recipe) {
  const id = await state.saveCopy(r.id)
  if (id) await router.push({ name: 'recipe', params: { id } })
}

async function publish(r: Recipe) {
  if (!(await state.publish(r.id, author.value.trim()))) return
  publishing.value = false
  acknowledged.value = false
  notice.value = 'Receta publicada en la biblioteca.'
}

async function unpublish(copyId: string) {
  if (!(await state.unpublish(copyId))) return
  unpublishing.value = false
  if (copyId === props.id) await router.push({ name: 'recipes' })
  else notice.value = 'Receta retirada de la biblioteca.'
}

async function report(r: Recipe) {
  if (!(await state.report(r.id, reason.value, detail.value.trim()))) return
  reporting.value = false
  detail.value = ''
  notice.value = 'Reporte enviado. Gracias.'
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
      <ConfirmStep
        v-else-if="unpublishing"
        key="unpublish"
        title="¿Retirar de la biblioteca?"
        action="Retirar"
        :busy="state.busy.value"
        @confirm="unpublish(isPublic ? recipe.id : (published?.id ?? ''))"
        @cancel="unpublishing = false"
      >
        Dejará de verse en la biblioteca. Las copias que otras personas ya guardaron se quedan con
        ellas.
      </ConfirmStep>
      <section v-else-if="publishing" key="publish" class="grid gap-3" aria-label="Publicar">
        <h2 class="text-xl font-semibold">Publicar en la biblioteca</h2>
        <AppNotice tone="info">
          Será visible para cualquier usuario. Se publica al instante, sin revisión previa, y otras
          personas pueden reportarla.
        </AppNotice>
        <label class="grid gap-1 font-medium">
          Nombre público
          <input v-model="author" class="input" maxlength="30" autocomplete="nickname" />
        </label>
        <p class="text-sm text-muted">
          Se muestra este nombre, nunca tu correo ni el nombre de tu hogar. Se publica una copia con
          título, ingredientes, pasos y etiquetas; tus notas privadas no.
        </p>
        <label class="flex items-start gap-2">
          <input v-model="acknowledged" type="checkbox" class="mt-1 size-5" />
          <span>Confirmo que es mía o que puedo compartirla.</span>
        </label>
        <AppNotice v-if="state.error.value" tone="error">{{ state.error.value }}</AppNotice>
        <button
          class="btn"
          type="button"
          :disabled="state.busy.value || !acknowledged || !author.trim()"
          @click="publish(recipe)"
        >
          Publicar
        </button>
        <button class="btn-ghost" type="button" @click="publishing = false">Cancelar</button>
      </section>
      <section v-else-if="reporting" key="report" class="grid gap-3" aria-label="Reportar">
        <h2 class="text-xl font-semibold">Reportar esta receta</h2>
        <fieldset class="grid gap-2">
          <legend class="sr-only">Motivo</legend>
          <label v-for="o in REPORT_REASONS" :key="o.value" class="flex items-center gap-2">
            <input v-model="reason" type="radio" name="reason" :value="o.value" class="size-5" />
            {{ o.label }}
          </label>
        </fieldset>
        <label class="grid gap-1 font-medium">
          Detalle (opcional)
          <textarea v-model="detail" class="input" rows="2" maxlength="300"></textarea>
        </label>
        <p class="text-sm text-muted">
          Un reporte por persona. Con 3 reportes de personas distintas, la receta se oculta hasta
          que se revise. La autora no ve quién reportó.
        </p>
        <AppNotice v-if="state.error.value" tone="error">{{ state.error.value }}</AppNotice>
        <button class="btn" type="button" :disabled="state.busy.value" @click="report(recipe)">
          Enviar reporte
        </button>
        <button class="btn-ghost" type="button" @click="reporting = false">Cancelar</button>
      </section>
      <template v-else>
        <RouterLink class="btn-ghost w-auto justify-self-start" :to="{ name: 'recipes' }"
          >‹ Recetas</RouterLink
        >
        <h1 class="text-2xl font-semibold break-words">{{ recipe.title }}</h1>
        <p class="flex flex-wrap items-center gap-2 text-sm text-muted">
          <span class="badge border-border">{{ visibilityLabel(recipe) }}</span>
          <span v-if="isPublic" class="badge badge-cold">por {{ recipe.public_author }}</span>
          <span v-if="recipe.publication === 'hidden'" class="badge badge-warn"
            >⚠ En revisión: oculta por reportes</span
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
            v-if="recipe.publication !== 'hidden'"
            class="btn-ghost w-auto"
            :to="{ name: 'planning', query: { receta: recipe.id } }"
            >Añadir al menú</RouterLink
          >
          <button
            v-if="!readonly && !isPublic"
            class="btn-ghost w-auto"
            type="button"
            :disabled="state.busy.value"
            @click="duplicate(recipe)"
          >
            Duplicar
          </button>
          <button
            v-if="isPublic && !mine && !readonly"
            class="btn w-auto"
            type="button"
            :disabled="state.busy.value"
            @click="saveCopy(recipe)"
          >
            Guardar copia en mi hogar
          </button>
          <button
            v-if="isPublic && !mine"
            class="btn-ghost w-auto"
            type="button"
            @click="reporting = true"
          >
            Reportar
          </button>
          <RouterLink
            v-if="mine && !readonly && !isPublic"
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

        <AppNotice v-if="notice" tone="info">{{ notice }}</AppNotice>
        <section
          v-if="mine && !readonly"
          class="grid gap-2 border-t border-border pt-3"
          aria-label="Compartir"
        >
          <template v-if="isPublic">
            <p class="text-sm text-muted">
              Esta es tu copia pública. No se edita: para cambiarla, retírala y vuelve a publicar.
            </p>
            <button class="btn-ghost" type="button" @click="unpublishing = true">
              Retirar de la biblioteca
            </button>
          </template>
          <template v-else>
            <template v-if="published">
              <p class="text-sm text-muted">
                {{
                  published.publication === 'hidden'
                    ? 'Tu copia pública está oculta por reportes mientras se revisa.'
                    : 'Publicada en la biblioteca.'
                }}
              </p>
              <button class="btn-ghost" type="button" @click="unpublishing = true">
                Retirar de la biblioteca
              </button>
            </template>
            <template v-else>
              <p class="text-sm text-muted">
                Puedes publicar una copia en la biblioteca pública, con tu nombre público.
              </p>
              <button class="btn-ghost" type="button" @click="publishing = true">
                Publicar en la biblioteca…
              </button>
            </template>
            <button class="btn-ghost text-danger" type="button" @click="confirming = true">
              Archivar receta
            </button>
          </template>
        </section>
        <AppNotice v-if="state.error.value" tone="error">{{ state.error.value }}</AppNotice>
      </template>
    </template>
    <AppNotice v-else tone="info">No se encuentra esta receta.</AppNotice>
  </LoadState>
</template>
