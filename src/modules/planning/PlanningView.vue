<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import AppNotice from '@/shared/components/AppNotice.vue'
import ConfirmStep from '@/shared/components/ConfirmStep.vue'
import LoadState from '@/shared/components/LoadState.vue'
import { formatQuantity } from '@/shared/units'
import { usePlanning } from './usePlanning'
import {
  MEALS,
  dayLabel,
  defaultSelection,
  isoDate,
  mayHaveEnough,
  rangeLabel,
  spanDays,
  weekCount,
  type Meal,
  type Span,
  type ShoppingLine,
} from './planning'

const props = defineProps<{ householdId: string; readonly: boolean }>()
const route = useRoute()
const s = usePlanning(props.householdId)

const days = computed(() => spanDays(s.start.value, s.span.value))
const dayIndex = ref(
  Math.max(
    0,
    days.value.findIndex((d) => isoDate(d) === isoDate(new Date())),
  ),
)
const today = computed(() => days.value[dayIndex.value] ?? days.value[0] ?? new Date())
watch([() => s.start.value, () => s.span.value], () => {
  const i = days.value.findIndex((d) => isoDate(d) === isoDate(new Date()))
  dayIndex.value = Math.max(0, i)
})
const SPANS: { value: Span; label: string }[] = [
  { value: 7, label: 'Semana' },
  { value: 14, label: 'Quincena' },
]
const visible = computed(() => s.visibleEntries())

// Copiar la semana 1 a la 2: con confirmación si la 2 ya tiene comidas.
const confirmingCopy = ref(false)
const week1 = computed(() => weekCount(s.entries.value, s.start.value, 0))
const week2 = computed(() => weekCount(s.entries.value, s.start.value, 1))
function askCopy() {
  if (week2.value > 0) confirmingCopy.value = true
  else void copy()
}
async function copy() {
  confirmingCopy.value = false
  await s.copyWeek()
}
const dayEntries = (meal: Meal) =>
  s.entries.value.filter((e) => e.scheduled_date === isoDate(today.value) && e.meal_type === meal)
const hasEntries = (d: Date) => s.entries.value.some((e) => e.scheduled_date === isoDate(d))

// Hoja «añadir al menú»
const adding = ref<Meal | null>(null)
const free = ref('')
const pending = route.query.receta ? String(route.query.receta) : null
if (pending) adding.value = 'lunch'

async function add(recipeId: string | null) {
  const recipe = s.recipes.value.find((r) => r.id === recipeId)
  const title = recipe?.title ?? free.value.trim()
  if (!title || !adding.value) return
  const ok = await s.addEntry({
    recipeId,
    title,
    date: isoDate(today.value),
    meal: adding.value,
    servings: recipe?.servings ?? 4,
  })
  if (ok) {
    adding.value = null
    free.value = ''
  }
}

// Hoja «lista de la compra»
const lines = ref<ShoppingLine[] | null>(null)
const chosen = ref<Set<number>>(new Set())
const done = ref(0)
async function openList() {
  done.value = 0
  const result = await s.preview()
  if (result) {
    lines.value = result
    chosen.value = defaultSelection(result)
  }
}
const toggle = (i: number) => {
  const next = new Set(chosen.value)
  if (next.has(i)) next.delete(i)
  else next.add(i)
  chosen.value = next
}
async function addList() {
  const picked = (lines.value ?? []).filter((_, i) => chosen.value.has(i))
  if (await s.addToShopping(picked)) {
    done.value = picked.length
    lines.value = null
  }
}
function closeAll() {
  adding.value = null
  lines.value = null
}
const quantityText = (l: ShoppingLine) =>
  l.unit && l.quantity ? formatQuantity(l.quantity, l.unit) : 'al gusto'
</script>

<template>
  <h1 class="text-2xl font-semibold">Menú</h1>
  <LoadState :loading="s.loading.value" :failed="s.failed.value" @retry="s.load">
    <div class="flex items-center justify-between gap-2">
      <button
        class="btn-ghost w-auto shrink-0"
        type="button"
        :aria-label="s.span.value === 14 ? 'Quincena anterior' : 'Semana anterior'"
        @click="s.shift(-1)"
      >
        ‹
      </button>
      <strong
        >{{ s.span.value === 14 ? 'Quincena' : 'Semana' }}
        {{ rangeLabel(s.start.value, s.span.value) }}</strong
      >
      <button
        class="btn-ghost w-auto shrink-0"
        type="button"
        :aria-label="s.span.value === 14 ? 'Quincena siguiente' : 'Semana siguiente'"
        @click="s.shift(1)"
      >
        ›
      </button>
    </div>
    <div class="flex gap-2" role="group" aria-label="Vista del menú">
      <button
        v-for="o in SPANS"
        :key="o.value"
        class="chip"
        type="button"
        :aria-pressed="s.span.value === o.value"
        :disabled="s.busy.value"
        @click="s.setSpan(o.value)"
      >
        {{ o.label }}
      </button>
    </div>
    <div class="grid grid-cols-7 gap-1" role="group" aria-label="Día">
      <button
        v-for="(d, i) in days"
        :key="i"
        class="chip min-w-0 px-0 text-center"
        type="button"
        :aria-pressed="dayIndex === i"
        @click="dayIndex = i"
      >
        <span aria-hidden="true"
          >{{ d.toLocaleDateString('es-ES', { weekday: 'narrow' }).toUpperCase() }}<br />{{
            d.getDate()
          }}{{ hasEntries(d) ? '●' : '○' }}</span
        >
        <span class="sr-only">{{ dayLabel(d) + (hasEntries(d) ? ', con comidas' : '') }}</span>
      </button>
    </div>
    <h2 class="text-lg font-semibold capitalize">{{ dayLabel(today) }}</h2>
    <section
      v-for="m in MEALS"
      :key="m.value"
      class="grid gap-2 rounded-xl border border-border bg-surface-raised p-3"
      :aria-label="m.label"
    >
      <h3 class="text-xs font-semibold tracking-wider text-muted uppercase">{{ m.label }}</h3>
      <div
        v-for="e in dayEntries(m.value)"
        :key="e.id"
        class="flex items-center justify-between gap-2"
      >
        <span class="min-w-0 break-words">
          <strong>{{ e.title_snapshot }}</strong>
          <small class="block text-muted"
            >{{ e.servings }} raciones{{ e.recipe_id ? '' : ' · comida libre' }}</small
          >
        </span>
        <button
          v-if="!readonly"
          class="btn-ghost w-auto shrink-0"
          type="button"
          :aria-label="`Quitar ${e.title_snapshot}`"
          @click="s.removeEntry(e.id)"
        >
          ✕
        </button>
      </div>
      <button v-if="!readonly" class="btn-ghost" type="button" @click="adding = m.value">
        ＋ Añadir a {{ m.label.toLowerCase() }}
      </button>
    </section>
    <AppNotice v-if="done" tone="info"
      >{{ done }} {{ done === 1 ? 'producto añadido' : 'productos añadidos' }} a la
      compra.</AppNotice
    >
    <AppNotice v-if="s.error.value" tone="error">{{ s.error.value }}</AppNotice>
    <button class="btn" type="button" :disabled="s.busy.value || !visible.length" @click="openList">
      Generar lista de la compra ({{ s.span.value }} días)
    </button>
    <button
      v-if="s.span.value === 14 && !readonly"
      class="btn-ghost"
      type="button"
      :disabled="s.busy.value || !week1"
      @click="askCopy"
    >
      Copiar semana 1 a la semana 2
    </button>
    <ConfirmStep
      v-if="confirmingCopy"
      title="¿Copiar la semana 1 a la 2?"
      action="Copiar"
      :busy="s.busy.value"
      @confirm="copy"
      @cancel="confirmingCopy = false"
    >
      La semana 2 ya tiene {{ week2 }} {{ week2 === 1 ? 'comida' : 'comidas' }}. Se añadirán las
      {{ week1 }} de la semana 1 sin borrar nada.
    </ConfirmStep>
    <RouterLink
      class="btn-ghost"
      :to="{ name: 'batch', query: { semana: isoDate(s.start.value) } }"
    >
      Preparación (batch cooking)
    </RouterLink>
    <p class="text-sm text-muted">Planificar no toca la despensa: no se descuenta nada.</p>

    <div v-if="adding || lines" class="bar-backdrop" @click="closeAll" />
    <section v-if="adding" class="sheet-open" role="dialog" aria-label="Añadir al menú">
      <header class="flex items-start justify-between gap-2">
        <h2 class="text-lg font-semibold">
          {{ MEALS.find((m) => m.value === adding)?.label }} · {{ dayLabel(today) }}
        </h2>
        <button
          class="btn-ghost w-auto shrink-0"
          type="button"
          aria-label="Cerrar"
          @click="adding = null"
        >
          ✕
        </button>
      </header>
      <ul class="grid gap-2">
        <li v-for="r in s.recipes.value" :key="r.id">
          <button
            class="pantry-row"
            type="button"
            :disabled="s.busy.value"
            :class="{ 'border-accent': r.id === pending }"
            @click="add(r.id)"
          >
            <span aria-hidden="true">🍽️</span
            ><strong class="min-w-0 break-words">{{ r.title }}</strong
            ><small class="text-muted">{{ r.servings }} rac.</small>
          </button>
        </li>
      </ul>
      <form class="flex gap-2" @submit.prevent="add(null)">
        <input
          v-model="free"
          class="input min-w-0 flex-1 basis-0"
          placeholder="Comida libre (ej. Sobras)"
          aria-label="Comida libre"
        />
        <button class="btn w-auto shrink-0" type="submit" :disabled="s.busy.value">Añadir</button>
      </form>
    </section>
    <section v-if="lines" class="sheet-open" role="dialog" aria-label="Lista de la compra">
      <header class="flex items-start justify-between gap-2">
        <h2 class="text-lg font-semibold">Lista desde el menú</h2>
        <button
          class="btn-ghost w-auto shrink-0"
          type="button"
          aria-label="Cerrar"
          @click="lines = null"
        >
          ✕
        </button>
      </header>
      <p v-if="!lines.length" class="text-muted">El menú no tiene recetas con ingredientes.</p>
      <label
        v-for="(l, i) in lines"
        :key="i"
        class="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-border py-2"
      >
        <input type="checkbox" class="h-5 w-5" :checked="chosen.has(i)" @change="toggle(i)" />
        <span class="min-w-0 break-words">
          <strong>{{ l.name }}</strong> · {{ quantityText(l) }}
          <small class="block text-muted"
            >{{ l.sources.join(', ')
            }}<template v-if="l.pantry_quantity !== null && l.unit">
              · Posible stock: {{ formatQuantity(l.pantry_quantity, l.unit) }}</template
            ></small
          >
        </span>
        <span v-if="mayHaveEnough(l)" class="badge border-border text-muted"
          >✓ Puede que ya tengas</span
        >
        <span v-else-if="l.pantry_quantity" class="badge badge-warn">Tienes algo</span>
      </label>
      <p class="text-sm text-muted">
        El posible stock sale de la despensa, que puede estar incompleta: decides tú qué añadir.
        Nada se descuenta.
      </p>
      <button class="btn" type="button" :disabled="s.busy.value || !chosen.size" @click="addList">
        Añadir marcados a la compra
      </button>
    </section>
  </LoadState>
</template>
