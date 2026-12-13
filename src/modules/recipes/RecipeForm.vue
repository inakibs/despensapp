<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { sessionUserId } from '@/core/auth/session'
import AppNotice from '@/shared/components/AppNotice.vue'
import LoadState from '@/shared/components/LoadState.vue'
import { findByName, tidy } from '@/shared/catalog'
import { UNITS } from '@/shared/units'
import { takeDraft } from './recipeImport'
import { useRecipes } from './useRecipes'
import { DIFFICULTIES, parseTags, recipeProblem, type IngredientDraft } from './recipes'
import type { RecipeInput } from './recipesRepository'

const props = defineProps<{ householdId: string; readonly: boolean; id: string | null }>()
const router = useRouter()
const state = useRecipes(props.householdId)

const form = reactive({
  title: '',
  description: '',
  servings: 4,
  prep: '',
  cook: '',
  difficulty: '' as '' | 'easy' | 'medium' | 'hard',
  freezable: false,
  notes: '',
  shared: false,
  tags: '',
  steps: [''] as string[],
})
const ingredients = ref<IngredientDraft[]>([{ name: '', quantity: '', unit: '', note: '' }])
const problem = ref('')
const notices = ref<string[]>([])
const imported = ref(false)
const draft = props.id ? null : takeDraft()
if (draft) {
  imported.value = true
  Object.assign(form, {
    title: draft.title,
    description: draft.description,
    servings: draft.servings,
    prep: draft.prep,
    cook: draft.cook,
    difficulty: draft.difficulty,
    notes: draft.notes,
    tags: draft.tags,
    steps: draft.steps.length ? draft.steps : [''],
  })
  if (draft.ingredients.length) ingredients.value = draft.ingredients
  notices.value = [...draft.corrections.map((c) => `Errata corregida: ${c}`), ...draft.warnings]
}
const loaded = ref(false)
const original = computed(() => state.data.value?.recipes.find((r) => r.id === props.id))

watch(
  () => state.data.value,
  () => {
    const r = original.value
    if (loaded.value || !state.data.value) return
    loaded.value = true
    if (!r) return
    Object.assign(form, {
      title: r.title,
      description: r.description ?? '',
      servings: r.servings,
      prep: r.prep_minutes?.toString() ?? '',
      cook: r.cook_minutes?.toString() ?? '',
      difficulty: r.difficulty ?? '',
      freezable: r.freezable,
      notes: r.notes ?? '',
      shared: r.visibility === 'household',
      tags: r.recipe_tags.map((t) => t.tag).join(', '),
      steps: [...r.recipe_steps]
        .sort((a, b) => a.step_number - b.step_number)
        .map((s) => s.instruction),
    })
    ingredients.value = [...r.recipe_ingredients]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((i) => ({
        name: i.ingredient_name,
        quantity: i.quantity?.toString() ?? '',
        unit: i.unit ?? '',
        note: i.preparation_note ?? '',
      }))
  },
  { immediate: true },
)

const minutes = (text: string) =>
  text.trim() === '' ? null : Math.max(0, Math.round(Number(text)))

async function save() {
  problem.value = recipeProblem(form.title, form.servings, ingredients.value) ?? ''
  if (problem.value) return
  const products = state.data.value?.products ?? []
  const input: RecipeInput = {
    title: tidy(form.title),
    description: form.description.trim() || null,
    servings: form.servings,
    prepMinutes: minutes(form.prep),
    cookMinutes: minutes(form.cook),
    difficulty: form.difficulty || null,
    freezable: form.freezable,
    notes: form.notes.trim() || null,
    householdId: form.shared ? props.householdId : null,
    ingredients: ingredients.value
      .filter((i) => i.name.trim())
      .map((i) => {
        const product = findByName(products, i.name, (p) => p.name)
        return {
          name: tidy(i.name),
          quantity: i.quantity.trim() === '' ? null : Number(i.quantity.replace(',', '.')),
          unit: i.unit === '' ? null : i.unit,
          note: i.note.trim(),
          catalogId: product?.source === 'catalog' ? product.id : null,
          householdProductId: product?.source === 'household' ? product.id : null,
        }
      }),
    steps: form.steps.map((s) => s.trim()).filter(Boolean),
    tags: parseTags(form.tags),
  }
  if (props.id) {
    if (await state.update(props.id, input))
      await router.push({ name: 'recipe', params: { id: props.id } })
  } else {
    const id = await state.create(input)
    if (id) await router.push({ name: 'recipe', params: { id } })
  }
}
</script>

<template>
  <LoadState :loading="state.loading.value" :failed="state.failed.value" @retry="state.load">
    <AppNotice v-if="readonly" tone="info">No puedes crear ni editar recetas.</AppNotice>
    <AppNotice v-else-if="props.id && !original" tone="info"
      >No se encuentra esta receta.</AppNotice
    >
    <AppNotice
      v-else-if="props.id && original && original.owner_user_id !== sessionUserId"
      tone="info"
    >
      Solo quien creó la receta puede editarla.
    </AppNotice>
    <form v-else class="grid gap-4" novalidate @submit.prevent="save">
      <RouterLink
        class="btn-ghost w-auto justify-self-start"
        :to="props.id ? { name: 'recipe', params: { id: props.id } } : { name: 'recipes' }"
        >‹ Cancelar</RouterLink
      >
      <h1 class="text-2xl font-semibold">{{ props.id ? 'Editar receta' : 'Nueva receta' }}</h1>
      <label class="grid gap-1 text-sm font-medium"
        >Nombre<input v-model="form.title" class="input" maxlength="120"
      /></label>
      <label class="grid gap-1 text-sm font-medium"
        >Descripción (opcional)<textarea
          v-model="form.description"
          class="input"
          rows="2"
          maxlength="1000"
        />
      </label>
      <div class="grid grid-cols-3 gap-2">
        <label class="grid gap-1 text-sm font-medium"
          >Raciones<input
            v-model.number="form.servings"
            class="input"
            type="number"
            min="1"
            inputmode="decimal"
        /></label>
        <label class="grid gap-1 text-sm font-medium"
          >Prep. (min)<input
            v-model="form.prep"
            class="input"
            type="number"
            min="0"
            inputmode="numeric"
        /></label>
        <label class="grid gap-1 text-sm font-medium"
          >Cocción (min)<input
            v-model="form.cook"
            class="input"
            type="number"
            min="0"
            inputmode="numeric"
        /></label>
      </div>
      <fieldset class="grid gap-2">
        <legend class="text-sm font-medium">Dificultad</legend>
        <div class="flex flex-wrap gap-2">
          <button
            class="chip"
            type="button"
            :aria-pressed="form.difficulty === ''"
            @click="form.difficulty = ''"
          >
            Sin indicar
          </button>
          <button
            v-for="d in DIFFICULTIES"
            :key="d.value"
            class="chip"
            type="button"
            :aria-pressed="form.difficulty === d.value"
            @click="form.difficulty = d.value"
          >
            {{ d.label }}
          </button>
        </div>
      </fieldset>
      <fieldset class="grid gap-2">
        <legend class="text-sm font-medium">Quién la ve</legend>
        <div class="flex flex-wrap gap-2" role="group">
          <button
            class="chip"
            type="button"
            :aria-pressed="!form.shared"
            @click="form.shared = false"
          >
            🔒 Solo yo
          </button>
          <button
            class="chip"
            type="button"
            :aria-pressed="form.shared"
            @click="form.shared = true"
          >
            🏠 Mi hogar
          </button>
        </div>
        <p class="text-sm text-muted">
          {{
            form.shared
              ? 'La ven los miembros del hogar; solo tú puedes editarla.'
              : 'Solo tú la ves. Para añadirla al menú del hogar, compártela con el hogar.'
          }}
        </p>
      </fieldset>

      <fieldset class="grid gap-3">
        <legend class="text-sm font-medium">Ingredientes</legend>
        <datalist id="product-names">
          <option v-for="p in state.data.value?.products ?? []" :key="p.id" :value="p.name" />
        </datalist>
        <div
          v-for="(i, n) in ingredients"
          :key="n"
          class="grid grid-cols-[minmax(0,1fr)_5rem_5rem_auto] items-end gap-2"
        >
          <label class="grid gap-1 text-sm"
            >Ingrediente<input v-model="i.name" class="input" list="product-names" maxlength="80"
          /></label>
          <label class="grid gap-1 text-sm"
            >Cantidad<input v-model="i.quantity" class="input" inputmode="decimal"
          /></label>
          <label class="grid gap-1 text-sm"
            >Unidad
            <select v-model="i.unit" class="input" aria-label="Unidad">
              <option value="">—</option>
              <option v-for="u in UNITS" :key="u">{{ u }}</option>
            </select>
          </label>
          <button
            class="btn-ghost w-auto shrink-0"
            type="button"
            :aria-label="`Quitar ingrediente ${n + 1}`"
            @click="ingredients.splice(n, 1)"
          >
            ✕
          </button>
        </div>
        <button
          class="btn-ghost"
          type="button"
          @click="ingredients.push({ name: '', quantity: '', unit: '', note: '' })"
        >
          ＋ Ingrediente
        </button>
        <p class="text-sm text-muted">
          Sin cantidad ni unidad = «al gusto». Se convierte automáticamente entre g/kg y ml/L.
        </p>
      </fieldset>

      <fieldset class="grid gap-3">
        <legend class="text-sm font-medium">Pasos</legend>
        <div
          v-for="(_, n) in form.steps"
          :key="n"
          class="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2"
        >
          <label class="grid gap-1 text-sm"
            >Paso {{ n + 1
            }}<textarea v-model="form.steps[n]" class="input" rows="2" maxlength="1000" />
          </label>
          <button
            class="btn-ghost w-auto shrink-0"
            type="button"
            :aria-label="`Quitar paso ${n + 1}`"
            @click="form.steps.splice(n, 1)"
          >
            ✕
          </button>
        </div>
        <button class="btn-ghost" type="button" @click="form.steps.push('')">＋ Paso</button>
      </fieldset>

      <label class="grid gap-1 text-sm font-medium"
        >Etiquetas (separadas por comas)<input v-model="form.tags" class="input"
      /></label>
      <label class="flex items-center gap-2"
        ><input v-model="form.freezable" type="checkbox" class="h-5 w-5" /> Apta para
        congelar</label
      >
      <label class="grid gap-1 text-sm font-medium"
        >Notas de conservación (opcional)<textarea
          v-model="form.notes"
          class="input"
          rows="2"
          maxlength="2000"
        />
      </label>

      <AppNotice v-if="imported" tone="info">
        Borrador importado: revísalo antes de guardar.
        <ul v-if="notices.length" class="list-disc pl-5">
          <li v-for="n in notices" :key="n">{{ n }}</li>
        </ul>
      </AppNotice>
      <AppNotice v-if="problem" tone="error">{{ problem }}</AppNotice>
      <AppNotice v-if="state.error.value" tone="error">{{ state.error.value }}</AppNotice>
      <button class="btn" type="submit" :disabled="state.busy.value">Guardar receta</button>
    </form>
  </LoadState>
</template>
