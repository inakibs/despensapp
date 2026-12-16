<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import AppNotice from '@/shared/components/AppNotice.vue'
import LoadState from '@/shared/components/LoadState.vue'
import { useActivities } from './useActivities'
import { PRESETS, elapsedPercent, formatRemaining, minutesProblem, remainingMs } from './activities'

const props = defineProps<{ householdId: string; readonly: boolean }>()
const s = useActivities(props.householdId)

const list = computed(() => s.data.value ?? [])
const running = computed(() => list.value.filter((a) => a.status === 'running'))
const finished = computed(() => list.value.filter((a) => a.status === 'finished'))

const starting = ref(false)
const problem = ref('')
const form = reactive({ title: 'Lavadora', icon: '🧺', minutes: 90, watch: true })
function openForm() {
  Object.assign(form, { title: 'Lavadora', icon: '🧺', minutes: 90, watch: true })
  problem.value = ''
  starting.value = true
}
function pick(p: (typeof PRESETS)[number]) {
  Object.assign(form, { title: p.title, icon: p.icon, minutes: p.minutes })
}
async function launch(title?: string, icon?: string, minutes?: number) {
  if (title) Object.assign(form, { title, icon, minutes })
  problem.value =
    minutesProblem(form.minutes) ?? (form.title.trim() ? '' : 'Indica qué se pone en marcha.')
  if (problem.value) return
  if (await s.start(form.title.trim(), form.icon, form.minutes, form.watch)) starting.value = false
}
const again = (a: { title: string; icon: string | null; minutes: number }) =>
  launch(a.title, a.icon ?? '', a.minutes)
</script>

<template>
  <h1 class="text-2xl font-semibold">Actividades</h1>
  <p class="text-muted">
    Lavadora, secadora, lavavajillas… El servidor decide cuándo terminan; el contador solo lo
    muestra.
  </p>
  <LoadState :loading="s.loading.value" :failed="s.failed.value" @retry="s.load">
    <h2 class="font-semibold">En marcha</h2>
    <ul v-if="running.length" class="grid gap-2">
      <li
        v-for="a in running"
        :key="a.id"
        class="grid gap-2 rounded-xl border border-border bg-surface-raised p-3"
      >
        <div class="flex items-start justify-between gap-2">
          <strong class="min-w-0 break-words"
            ><span aria-hidden="true">{{ a.icon }}</span> {{ a.title }}</strong
          >
          <span class="badge badge-warn shrink-0">En marcha</span>
        </div>
        <div class="text-2xl font-semibold tabular-nums" aria-live="off">
          {{ formatRemaining(remainingMs(a, s.now.value)) }}
        </div>
        <div class="h-2 overflow-hidden rounded-full bg-border" aria-hidden="true">
          <div class="h-full bg-accent" :style="{ width: `${elapsedPercent(a, s.now.value)}%` }" />
        </div>
        <small class="text-muted">
          Termina a las
          {{
            new Date(a.endAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
          }}
          <template v-if="a.watchers.length"> · hay quien quiere el aviso</template>
        </small>
        <div v-if="!readonly" class="flex gap-2">
          <button
            class="btn-ghost w-auto"
            type="button"
            :disabled="s.busy.value"
            @click="s.close(a.id, 'finish')"
          >
            Ya está
          </button>
          <button
            class="btn-ghost w-auto"
            type="button"
            :disabled="s.busy.value"
            @click="s.close(a.id, 'cancel')"
          >
            Cancelar
          </button>
        </div>
      </li>
    </ul>
    <div v-else class="grid gap-1 rounded-xl border border-dashed border-border p-5 text-center">
      <strong>Nada en marcha</strong>
      <span class="text-muted">Inicia una actividad para ver cuándo termina.</span>
    </div>

    <template v-if="finished.length">
      <h2 class="font-semibold">Finalizadas</h2>
      <ul class="grid gap-2">
        <li
          v-for="a in finished"
          :key="a.id"
          class="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-raised p-3"
        >
          <span class="min-w-0 break-words"
            ><span aria-hidden="true">{{ a.icon }}</span> {{ a.title }}
            <span class="badge shrink-0">✓ Finalizada</span></span
          >
          <button
            v-if="!readonly"
            class="btn-ghost w-auto shrink-0"
            type="button"
            :disabled="s.busy.value"
            @click="again(a)"
          >
            Volver a lanzar
          </button>
        </li>
      </ul>
    </template>

    <AppNotice v-if="s.error.value" tone="error">{{ s.error.value }}</AppNotice>
    <button v-if="!readonly" class="btn" type="button" @click="openForm">
      ＋ Iniciar actividad
    </button>

    <div v-if="starting" class="bar-backdrop" @click="starting = false" />
    <section v-if="starting" class="sheet-open" role="dialog" aria-label="Iniciar actividad">
      <header class="flex items-start justify-between gap-2">
        <h2 class="text-lg font-semibold">Iniciar actividad</h2>
        <button
          class="btn-ghost w-auto shrink-0"
          type="button"
          aria-label="Cerrar"
          @click="starting = false"
        >
          ✕
        </button>
      </header>
      <form class="grid gap-3" novalidate @submit.prevent="launch()">
        <div class="flex flex-wrap gap-2">
          <button
            v-for="p in PRESETS"
            :key="p.title"
            class="chip"
            type="button"
            :aria-pressed="form.title === p.title"
            @click="pick(p)"
          >
            {{ p.icon }} {{ p.title }} · {{ p.minutes }} min
          </button>
        </div>
        <label class="grid gap-1 text-sm font-medium"
          >Nombre<input v-model="form.title" class="input" maxlength="60"
        /></label>
        <label class="grid gap-1 text-sm font-medium"
          >Duración (min)
          <input
            v-model.number="form.minutes"
            class="input"
            type="number"
            min="1"
            max="1440"
            inputmode="numeric"
          />
        </label>
        <label class="flex items-center gap-2 text-sm">
          <input v-model="form.watch" type="checkbox" /> Avísame cuando termine
        </label>
        <p class="text-sm text-muted">
          Los avisos llegan en la fase de notificaciones; mientras tanto verás el estado aquí.
        </p>
        <AppNotice v-if="problem" tone="error">{{ problem }}</AppNotice>
        <button class="btn" type="submit" :disabled="s.busy.value">Iniciar</button>
      </form>
    </section>
  </LoadState>
</template>
