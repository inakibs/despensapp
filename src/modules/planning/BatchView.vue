<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import AppNotice from '@/shared/components/AppNotice.vue'
import LoadState from '@/shared/components/LoadState.vue'
import { useBatch } from './useBatch'
import { parseIso, progress, weekLabel, weekStart } from './planning'

const props = defineProps<{ householdId: string; readonly: boolean }>()
const route = useRoute()
const start = route.query.semana
  ? weekStart(parseIso(String(route.query.semana)))
  : weekStart(new Date())
const s = useBatch(props.householdId, start)
const title = ref('')
const summary = computed(() => progress(s.tasks.value))

async function addTask() {
  const text = title.value.trim()
  if (text && (await s.add(text))) title.value = ''
}
</script>

<template>
  <RouterLink class="btn-ghost w-auto justify-self-start" :to="{ name: 'planning' }"
    >‹ Menú</RouterLink
  >
  <h1 class="text-2xl font-semibold">Preparación</h1>
  <p class="text-muted">Semana {{ weekLabel(start) }}. Marcar tareas no toca la despensa.</p>
  <LoadState :loading="s.loading.value" :failed="s.failed.value" @retry="s.load">
    <AppNotice v-if="!s.plan.value" tone="info">
      Esta semana aún no tiene menú. Añade recetas al menú y vuelve para preparar la lista.
    </AppNotice>
    <template v-else-if="!s.session.value">
      <p>
        Crea una lista de tareas a partir de las recetas del menú: cocinar cada receta y congelar
        las que lo permiten.
      </p>
      <button v-if="!readonly" class="btn" type="button" :disabled="s.busy.value" @click="s.create">
        Crear lista de preparación
      </button>
    </template>
    <template v-else>
      <p class="font-medium" aria-live="polite">
        {{ summary.done }} de {{ summary.total }} tareas hechas
      </p>
      <ul class="grid gap-2">
        <li
          v-for="t in s.tasks.value"
          :key="t.id"
          class="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-surface-raised p-3"
        >
          <input
            type="checkbox"
            class="h-5 w-5"
            :checked="t.done"
            :disabled="readonly"
            :aria-label="t.title"
            @change="s.toggle(t)"
          />
          <span class="break-words" :class="{ 'text-muted line-through': t.done }">
            {{ t.title }}<span v-if="t.done" class="sr-only"> (hecha)</span>
          </span>
          <button
            v-if="!readonly"
            class="btn-ghost w-auto shrink-0"
            type="button"
            :aria-label="`Quitar ${t.title}`"
            @click="s.remove(t.id)"
          >
            ✕
          </button>
        </li>
      </ul>
      <form v-if="!readonly" class="flex gap-2" @submit.prevent="addTask">
        <input
          v-model="title"
          class="input min-w-0 flex-1 basis-0"
          placeholder="Otra tarea (ej. Hacer caldo)"
          aria-label="Nueva tarea"
          maxlength="160"
        />
        <button class="btn w-auto shrink-0" type="submit" :disabled="s.busy.value">Añadir</button>
      </form>
    </template>
    <AppNotice v-if="s.error.value" tone="error">{{ s.error.value }}</AppNotice>
  </LoadState>
</template>
