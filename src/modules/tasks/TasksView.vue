<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import AppNotice from '@/shared/components/AppNotice.vue'
import ConfirmStep from '@/shared/components/ConfirmStep.vue'
import LoadState from '@/shared/components/LoadState.vue'
import { addDays, isoDate, weekStart } from '@/modules/planning/planning'
import { useTasks } from './useTasks'
import {
  PRIORITIES,
  RECURRENCES,
  dueLabel,
  inTab,
  isOverdue,
  recurrenceLabel,
  taskProblem,
  weekProgress,
  type Occurrence,
  type Priority,
  type Recurrence,
  type Tab,
} from './tasks'

const props = defineProps<{ householdId: string; readonly: boolean }>()
const s = useTasks(props.householdId)
const today = isoDate(new Date())
const monday = isoDate(weekStart(new Date()))
const sunday = isoDate(addDays(weekStart(new Date()), 6))

const tab = ref<Tab>('today')
const TABS: { value: Tab; label: string }[] = [
  { value: 'today', label: 'Hoy' },
  { value: 'upcoming', label: 'Próximas' },
  { value: 'history', label: 'Historial' },
]
const all = computed(() => s.data.value?.occurrences ?? [])
const shown = computed(() => inTab(all.value, tab.value, today))
const progress = computed(() => weekProgress(all.value, monday, sunday))
const members = computed(() => s.data.value?.members ?? [])
const nameOf = (id: string | null) => members.value.find((m) => m.userId === id)?.name ?? 'alguien'

// Formulario «Nueva tarea»
const creating = ref(false)
const problem = ref('')
const form = reactive({
  title: '',
  description: '',
  priority: 'normal' as Priority,
  due: today,
  recurrence: 'none' as Recurrence,
  every: 1,
  assignees: [] as string[],
})
function openForm() {
  Object.assign(form, {
    title: '',
    description: '',
    priority: 'normal',
    due: today,
    recurrence: 'none',
    every: 1,
    assignees: [],
  })
  problem.value = ''
  creating.value = true
}
function toggleAssignee(id: string) {
  form.assignees = form.assignees.includes(id)
    ? form.assignees.filter((x) => x !== id)
    : [...form.assignees, id]
}
async function save() {
  problem.value = taskProblem(form) ?? ''
  if (problem.value) return
  if (await s.create({ ...form, title: form.title.trim(), description: form.description.trim() }))
    creating.value = false
}

// Reprogramar y archivar
const rescheduling = ref<Occurrence | null>(null)
const newDate = ref(today)
const archiving = ref<Occurrence | null>(null)
function closeSheets() {
  creating.value = false
  rescheduling.value = null
}
function startReschedule(o: Occurrence) {
  rescheduling.value = o
  newDate.value = o.due > today ? o.due : today
}
async function reschedule() {
  if (rescheduling.value && (await s.reschedule(rescheduling.value.id, newDate.value)))
    rescheduling.value = null
}
async function archive() {
  if (archiving.value && (await s.archive(archiving.value.taskId))) archiving.value = null
}
</script>

<template>
  <h1 class="text-2xl font-semibold">Tareas</h1>
  <LoadState :loading="s.loading.value" :failed="s.failed.value" @retry="s.load">
    <ConfirmStep
      v-if="archiving"
      title="¿Archivar la tarea?"
      action="Archivar"
      :busy="s.busy.value"
      @confirm="archive"
      @cancel="archiving = null"
    >
      «{{ archiving.title }}» dejará de repetirse y se cancelará su ocurrencia pendiente. El
      historial se conserva.
    </ConfirmStep>
    <template v-else>
      <div v-if="progress.total" class="grid gap-1">
        <div
          class="h-2 overflow-hidden rounded-full bg-border"
          role="progressbar"
          :aria-valuenow="progress.done"
          :aria-valuemax="progress.total"
          aria-label="Progreso de la semana"
        >
          <div
            class="h-full bg-accent"
            :style="{ width: `${(100 * progress.done) / progress.total}%` }"
          />
        </div>
        <span class="text-sm text-muted"
          >{{ progress.done }} de {{ progress.total }} hechas esta semana</span
        >
      </div>
      <div class="flex gap-2" role="group" aria-label="Vista">
        <button
          v-for="t in TABS"
          :key="t.value"
          class="chip"
          type="button"
          :aria-pressed="tab === t.value"
          @click="tab = t.value"
        >
          {{ t.label }}
        </button>
      </div>

      <ul v-if="shown.length" class="grid gap-2">
        <li
          v-for="o in shown"
          :key="o.id"
          class="grid gap-2 rounded-xl border bg-surface-raised p-3"
          :class="isOverdue(o, today) ? 'border-danger' : 'border-border'"
        >
          <div class="flex items-start justify-between gap-2">
            <span class="min-w-0 break-words">
              <strong>{{ o.title }}</strong>
              <small class="block text-muted">
                <template v-if="o.status === 'pending'">
                  <span v-if="isOverdue(o, today)">⚠ Vencida · </span>{{ dueLabel(o.due, today) }} ·
                  {{ recurrenceLabel(o.recurrence, o.every) }}
                  <template v-if="o.priority === 'high'"> · Prioridad alta</template>
                </template>
                <template v-else
                  >{{ o.status === 'done' ? 'Completada' : 'Omitida' }} por
                  {{ nameOf(o.completedBy) }}</template
                >
              </small>
              <small v-if="o.assignees.length" class="block text-muted"
                >Para: {{ o.assignees.map(nameOf).join(', ') }}</small
              >
            </span>
          </div>
          <div v-if="o.status === 'pending' && !readonly" class="flex flex-wrap gap-2">
            <button
              class="btn-ghost w-auto"
              type="button"
              :disabled="s.busy.value"
              @click="s.close(o.id, 'done')"
            >
              ✓ Completar
            </button>
            <button
              class="btn-ghost w-auto"
              type="button"
              :disabled="s.busy.value"
              @click="s.close(o.id, 'skip')"
            >
              Omitir
            </button>
            <button class="btn-ghost w-auto" type="button" @click="startReschedule(o)">
              Reprogramar
            </button>
            <button class="btn-ghost w-auto" type="button" @click="archiving = o">Archivar</button>
          </div>
        </li>
      </ul>
      <div v-else class="grid gap-1 rounded-xl border border-dashed border-border p-5 text-center">
        <strong>{{ tab === 'history' ? 'Sin historial todavía' : 'Nada pendiente' }}</strong>
        <span class="text-muted">{{
          tab === 'today' ? 'Todo al día.' : 'Crea una tarea para repartir el hogar.'
        }}</span>
      </div>
      <AppNotice v-if="s.error.value" tone="error">{{ s.error.value }}</AppNotice>
      <button v-if="!readonly" class="btn" type="button" @click="openForm">＋ Nueva tarea</button>

      <div v-if="creating || rescheduling" class="bar-backdrop" @click="closeSheets" />
      <section v-if="creating" class="sheet-open" role="dialog" aria-label="Nueva tarea">
        <header class="flex items-start justify-between gap-2">
          <h2 class="text-lg font-semibold">Nueva tarea</h2>
          <button
            class="btn-ghost w-auto shrink-0"
            type="button"
            aria-label="Cerrar"
            @click="creating = false"
          >
            ✕
          </button>
        </header>
        <form class="grid gap-3" novalidate @submit.prevent="save">
          <label class="grid gap-1 text-sm font-medium"
            >Título<input v-model="form.title" class="input" maxlength="120"
          /></label>
          <label class="grid gap-1 text-sm font-medium"
            >Descripción (opcional)<textarea
              v-model="form.description"
              class="input"
              rows="2"
              maxlength="1000"
            />
          </label>
          <div class="grid grid-cols-2 gap-2">
            <label class="grid gap-1 text-sm font-medium"
              >Fecha<input v-model="form.due" class="input" type="date"
            /></label>
            <label class="grid gap-1 text-sm font-medium"
              >Prioridad
              <select v-model="form.priority" class="input">
                <option v-for="p in PRIORITIES" :key="p.value" :value="p.value">
                  {{ p.label }}
                </option>
              </select>
            </label>
          </div>
          <fieldset class="grid gap-2">
            <legend class="text-sm font-medium">Repetir</legend>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="r in RECURRENCES"
                :key="r.value"
                class="chip"
                type="button"
                :aria-pressed="form.recurrence === r.value"
                @click="form.recurrence = r.value"
              >
                {{ r.label }}
              </button>
            </div>
            <label v-if="form.recurrence !== 'none'" class="grid gap-1 text-sm font-medium"
              >Cada cuántos
              <input
                v-model.number="form.every"
                class="input"
                type="number"
                min="1"
                max="52"
                inputmode="numeric"
              />
            </label>
          </fieldset>
          <fieldset class="grid gap-2">
            <legend class="text-sm font-medium">Asignar a</legend>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="m in members"
                :key="m.userId"
                class="chip"
                type="button"
                :aria-pressed="form.assignees.includes(m.userId)"
                @click="toggleAssignee(m.userId)"
              >
                {{ m.name }}
              </button>
            </div>
          </fieldset>
          <AppNotice v-if="problem" tone="error">{{ problem }}</AppNotice>
          <button class="btn" type="submit" :disabled="s.busy.value">Guardar tarea</button>
        </form>
      </section>
      <section v-if="rescheduling" class="sheet-open" role="dialog" aria-label="Reprogramar">
        <header class="flex items-start justify-between gap-2">
          <h2 class="text-lg font-semibold break-words">Reprogramar «{{ rescheduling.title }}»</h2>
          <button
            class="btn-ghost w-auto shrink-0"
            type="button"
            aria-label="Cerrar"
            @click="rescheduling = null"
          >
            ✕
          </button>
        </header>
        <label class="grid gap-1 text-sm font-medium"
          >Nueva fecha<input v-model="newDate" class="input" type="date"
        /></label>
        <button class="btn" type="button" :disabled="s.busy.value || !newDate" @click="reschedule">
          Reprogramar
        </button>
      </section>
    </template>
  </LoadState>
</template>
