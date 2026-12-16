<script setup lang="ts">
import { reactive, watch } from 'vue'
import AppNotice from '@/shared/components/AppNotice.vue'
import LoadState from '@/shared/components/LoadState.vue'
import { usePush } from '@/core/push/usePush'
import { STATE_TEXT } from '@/core/push/push'
import { usePreferences } from './useNotifications'
import { CATEGORIES, defaultPreferences } from './notifications'

const s = usePreferences()
const push = usePush()
const form = reactive(defaultPreferences())
const saved = reactive({ value: false })
watch(
  () => s.data.value,
  (p) => p && Object.assign(form, p),
  { immediate: true },
)
async function save() {
  saved.value = false
  saved.value = await s.save({ ...form })
}
</script>

<template>
  <h1 class="text-2xl font-semibold">Preferencias de avisos</h1>
  <LoadState :loading="s.loading.value" :failed="s.failed.value" @retry="s.load">
    <section
      class="grid gap-2 rounded-xl border border-border bg-surface-raised p-3"
      aria-label="Avisos en este dispositivo"
    >
      <div class="flex items-start justify-between gap-2">
        <strong>Avisos en este dispositivo</strong>
        <span class="badge shrink-0" :class="push.state.value === 'subscribed' ? '' : 'badge-warn'">
          {{ push.state.value === 'subscribed' ? '✓ Activados' : 'No activados' }}
        </span>
      </div>
      <p class="text-sm text-muted">{{ STATE_TEXT[push.state.value] }}</p>
      <button
        v-if="push.state.value === 'default' || push.state.value === 'granted'"
        class="btn"
        type="button"
        :disabled="push.busy.value"
        @click="push.enable"
      >
        Activar avisos
      </button>
      <button
        v-if="push.state.value === 'subscribed'"
        class="btn-ghost"
        type="button"
        :disabled="push.busy.value"
        @click="push.disable"
      >
        Desactivar en este dispositivo
      </button>
      <AppNotice v-if="push.error.value" tone="error">{{ push.error.value }}</AppNotice>
    </section>
    <form class="grid gap-4" novalidate @submit.prevent="save">
      <fieldset class="grid gap-1 rounded-xl border border-border bg-surface-raised p-3">
        <legend class="px-1 text-sm font-semibold uppercase tracking-wide text-muted">
          Qué quieres recibir
        </legend>
        <label
          v-for="c in CATEGORIES"
          :key="c.key"
          class="flex items-center justify-between gap-3 py-2"
        >
          <span
            ><span aria-hidden="true">{{ c.icon }}</span> {{ c.label }}</span
          >
          <input v-model="form[c.key]" type="checkbox" class="size-5 accent-[var(--accent)]" />
        </label>
      </fieldset>
      <fieldset class="grid gap-2 rounded-xl border border-border bg-surface-raised p-3">
        <legend class="px-1 text-sm font-semibold uppercase tracking-wide text-muted">
          Horas de silencio
        </legend>
        <label class="flex items-center justify-between gap-3">
          <span>No molestar</span>
          <input
            v-model="form.quietEnabled"
            type="checkbox"
            class="size-5 accent-[var(--accent)]"
          />
        </label>
        <div v-if="form.quietEnabled" class="grid grid-cols-2 gap-2">
          <label class="grid gap-1 text-sm font-medium"
            >Desde<input v-model="form.quietStart" class="input" type="time"
          /></label>
          <label class="grid gap-1 text-sm font-medium"
            >Hasta<input v-model="form.quietEnd" class="input" type="time"
          /></label>
        </div>
        <small class="text-muted">Zona horaria: {{ form.timezone }}</small>
      </fieldset>
      <p class="text-sm text-muted">
        Cada aviso se crea una sola vez y se comprueba tu pertenencia al hogar. El envío al móvil
        llegará más adelante; mientras tanto los verás en la app. No se garantiza la hora exacta.
      </p>
      <AppNotice v-if="s.error.value" tone="error">{{ s.error.value }}</AppNotice>
      <AppNotice v-else-if="saved.value" tone="info">Preferencias guardadas.</AppNotice>
      <button class="btn" type="submit" :disabled="s.busy.value">Guardar preferencias</button>
    </form>
  </LoadState>
</template>
