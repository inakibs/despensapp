<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import AppNotice from '@/shared/components/AppNotice.vue'
import ConfirmStep from '@/shared/components/ConfirmStep.vue'
import LoadState from '@/shared/components/LoadState.vue'
import { usePets } from './usePets'
import {
  SPECIES,
  ageLabel,
  petProblem,
  speciesIcon,
  speciesLabel,
  textProblem,
  type Pet,
} from './pets'

const props = defineProps<{ householdId: string; readonly: boolean }>()
const s = usePets(props.householdId)
const pets = computed(() => s.data.value ?? [])
const today = new Date()

type Sheet = { kind: 'pet' } | { kind: 'appointment' | 'reminder'; pet: Pet } | null
const sheet = ref<Sheet>(null)
const problem = ref('')
const archiving = ref<Pet | null>(null)
const form = reactive({
  name: '',
  species: 'dog',
  breed: '',
  birth: '',
  notes: '',
  text: '',
  date: '',
  place: '',
})

function open(next: Sheet) {
  Object.assign(form, {
    name: '',
    species: 'dog',
    breed: '',
    birth: '',
    notes: '',
    text: '',
    date: '',
    place: '',
  })
  problem.value = ''
  sheet.value = next
}
async function save() {
  const cur = sheet.value
  if (!cur) return
  problem.value =
    (cur.kind === 'pet' ? petProblem(form.name) : textProblem(form.text, form.date)) ?? ''
  if (problem.value) return
  const ok =
    cur.kind === 'pet'
      ? await s.create({ ...form, name: form.name.trim() })
      : cur.kind === 'appointment'
        ? await s.addAppointment(cur.pet.id, form.text.trim(), form.date, form.place)
        : await s.addReminder(cur.pet.id, form.text.trim(), form.date)
  if (ok) sheet.value = null
}
async function archive() {
  if (archiving.value && (await s.archive(archiving.value.id))) archiving.value = null
}
const when = (iso: string) =>
  new Date(iso).toLocaleString('es-ES', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
const sheetTitle = computed(() =>
  sheet.value?.kind === 'pet'
    ? 'Nueva mascota'
    : sheet.value?.kind === 'appointment'
      ? 'Nueva cita'
      : 'Nuevo recordatorio',
)
</script>

<template>
  <h1 class="text-2xl font-semibold">Mascotas</h1>
  <LoadState :loading="s.loading.value" :failed="s.failed.value" @retry="s.load">
    <ConfirmStep
      v-if="archiving"
      title="¿Archivar la mascota?"
      action="Archivar"
      :busy="s.busy.value"
      @confirm="archive"
      @cancel="archiving = null"
    >
      «{{ archiving.name }}» dejará de mostrarse junto con sus citas y recordatorios.
    </ConfirmStep>
    <template v-else>
      <section
        v-for="p in pets"
        :key="p.id"
        class="grid gap-3 rounded-xl border border-border bg-surface-raised p-3"
        :aria-label="p.name"
      >
        <div class="flex items-start justify-between gap-2">
          <span class="min-w-0 break-words">
            <span aria-hidden="true">{{ speciesIcon(p.species) }}</span>
            <strong>{{ p.name }}</strong>
            <small class="block text-muted">
              {{
                [speciesLabel(p.species), p.breed, ageLabel(p.birth, today)]
                  .filter(Boolean)
                  .join(' · ')
              }}
            </small>
          </span>
          <button
            v-if="!readonly"
            class="btn-ghost w-auto shrink-0"
            type="button"
            @click="archiving = p"
          >
            Archivar
          </button>
        </div>
        <p v-if="p.notes" class="text-sm">{{ p.notes }}</p>

        <h2 class="font-semibold">Próximas citas</h2>
        <ul v-if="p.appointments.length" class="grid gap-2">
          <li
            v-for="a in p.appointments"
            :key="a.id"
            class="grid gap-1 rounded-lg border border-border p-2"
          >
            <strong>{{ a.reason }}</strong>
            <small class="text-muted"
              >{{ when(a.startsAt) }}<template v-if="a.place"> · {{ a.place }}</template></small
            >
            <div v-if="!readonly" class="flex gap-2">
              <button
                class="btn-ghost w-auto"
                type="button"
                :disabled="s.busy.value"
                @click="s.setAppointment(a.id, 'done')"
              >
                Hecha
              </button>
              <button
                class="btn-ghost w-auto"
                type="button"
                :disabled="s.busy.value"
                @click="s.setAppointment(a.id, 'cancelled')"
              >
                Cancelar
              </button>
            </div>
          </li>
        </ul>
        <p v-else class="text-sm text-muted">Sin citas programadas.</p>
        <button
          v-if="!readonly"
          class="btn-ghost"
          type="button"
          @click="open({ kind: 'appointment', pet: p })"
        >
          ＋ Cita
        </button>

        <h2 class="font-semibold">Recordatorios</h2>
        <ul v-if="p.reminders.length" class="grid gap-2">
          <li v-for="r in p.reminders" :key="r.id">
            <label class="flex items-start gap-2">
              <input
                type="checkbox"
                :checked="r.done"
                :disabled="readonly || s.busy.value"
                @change="s.setReminder(r.id, !r.done)"
              />
              <span class="min-w-0 break-words"
                ><strong>{{ r.title }}</strong
                ><small class="block text-muted">{{ r.due }}</small></span
              >
            </label>
          </li>
        </ul>
        <p v-else class="text-sm text-muted">Sin recordatorios.</p>
        <button
          v-if="!readonly"
          class="btn-ghost"
          type="button"
          @click="open({ kind: 'reminder', pet: p })"
        >
          ＋ Recordatorio
        </button>
      </section>

      <div
        v-if="!pets.length"
        class="grid gap-1 rounded-xl border border-dashed border-border p-5 text-center"
      >
        <strong>Aún no hay mascotas</strong>
        <span class="text-muted">Añade una para guardar sus citas y recordatorios.</span>
      </div>
      <p class="text-sm text-muted">Solo datos mínimos. No sustituye el consejo veterinario.</p>
      <AppNotice v-if="s.error.value" tone="error">{{ s.error.value }}</AppNotice>
      <button v-if="!readonly" class="btn" type="button" @click="open({ kind: 'pet' })">
        ＋ Nueva mascota
      </button>

      <div v-if="sheet" class="bar-backdrop" @click="sheet = null" />
      <section v-if="sheet" class="sheet-open" role="dialog" :aria-label="sheetTitle">
        <header class="flex items-start justify-between gap-2">
          <h2 class="text-lg font-semibold">{{ sheetTitle }}</h2>
          <button
            class="btn-ghost w-auto shrink-0"
            type="button"
            aria-label="Cerrar"
            @click="sheet = null"
          >
            ✕
          </button>
        </header>
        <form class="grid gap-3" novalidate @submit.prevent="save">
          <template v-if="sheet.kind === 'pet'">
            <label class="grid gap-1 text-sm font-medium"
              >Nombre<input v-model="form.name" class="input" maxlength="60"
            /></label>
            <div class="flex flex-wrap gap-2" role="group" aria-label="Especie">
              <button
                v-for="x in SPECIES"
                :key="x.value"
                class="chip"
                type="button"
                :aria-pressed="form.species === x.value"
                @click="form.species = x.value"
              >
                {{ x.icon }} {{ x.label }}
              </button>
            </div>
            <label class="grid gap-1 text-sm font-medium"
              >Raza (opcional)<input v-model="form.breed" class="input" maxlength="60"
            /></label>
            <label class="grid gap-1 text-sm font-medium"
              >Nacimiento (opcional)<input
                v-model="form.birth"
                class="input"
                type="date"
                :max="new Date().toISOString().slice(0, 10)"
            /></label>
            <label class="grid gap-1 text-sm font-medium"
              >Notas (opcional)<textarea
                v-model="form.notes"
                class="input"
                rows="2"
                maxlength="1000"
              />
            </label>
          </template>
          <template v-else>
            <label class="grid gap-1 text-sm font-medium"
              >{{ sheet.kind === 'appointment' ? 'Motivo' : 'Recordatorio'
              }}<input v-model="form.text" class="input" maxlength="120"
            /></label>
            <label class="grid gap-1 text-sm font-medium"
              >{{ sheet.kind === 'appointment' ? 'Fecha y hora' : 'Fecha' }}
              <input
                v-model="form.date"
                class="input"
                :type="sheet.kind === 'appointment' ? 'datetime-local' : 'date'"
              />
            </label>
            <label v-if="sheet.kind === 'appointment'" class="grid gap-1 text-sm font-medium"
              >Lugar (opcional)<input v-model="form.place" class="input" maxlength="120"
            /></label>
          </template>
          <AppNotice v-if="problem" tone="error">{{ problem }}</AppNotice>
          <button class="btn" type="submit" :disabled="s.busy.value">Guardar</button>
        </form>
      </section>
    </template>
  </LoadState>
</template>
