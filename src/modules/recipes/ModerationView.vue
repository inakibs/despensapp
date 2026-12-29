<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppNotice from '@/shared/components/AppNotice.vue'
import ConfirmStep from '@/shared/components/ConfirmStep.vue'
import LoadState from '@/shared/components/LoadState.vue'
import { REPORT_REASONS } from './recipes'
import { useModeration } from './useLibrary'

const state = useModeration()
const removing = ref<{ id: string; title: string } | null>(null)
const reasonLabel = (key: string) => REPORT_REASONS.find((r) => r.value === key)?.label ?? key

async function remove() {
  if (!removing.value) return
  if (await state.resolve(removing.value.id, 'remove')) removing.value = null
}
</script>

<template>
  <ConfirmStep
    v-if="removing"
    title="¿Retirar la receta?"
    action="Retirar"
    :busy="state.busy.value"
    @confirm="remove"
    @cancel="removing = null"
  >
    «{{ removing.title }}» dejará de ser pública y quedará como receta privada de su autora. La
    decisión queda registrada.
  </ConfirmStep>
  <template v-else>
    <RouterLink class="btn-ghost w-auto justify-self-start" :to="{ name: 'recipes' }"
      >‹ Recetas</RouterLink
    >
    <h1 class="text-2xl font-semibold">Moderación</h1>
    <AppNotice tone="info">
      Solo ves recetas públicas con reportes. No tienes acceso a recetas privadas ni a datos de
      ningún hogar. Cada decisión queda registrada.
    </AppNotice>
    <LoadState :loading="state.loading.value" :failed="state.failed.value" @retry="state.load">
      <ul v-if="state.data.value?.length" class="grid gap-3">
        <li
          v-for="r in state.data.value"
          :key="r.recipe_id"
          class="grid gap-2 rounded-xl border border-border bg-surface-raised p-3"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="break-words">{{ r.title }}</strong>
            <span
              class="badge"
              :class="r.publication === 'hidden' ? 'badge-warn' : 'border-border'"
            >
              {{ r.publication === 'hidden' ? 'Oculta' : 'Visible' }} · {{ r.report_count }}
              {{ r.report_count === 1 ? 'reporte' : 'reportes' }}
            </span>
          </div>
          <small class="text-muted">por {{ r.author }}</small>
          <p v-if="r.description" class="break-words text-sm">{{ r.description }}</p>
          <ul class="list-disc pl-5 text-sm text-muted">
            <li v-for="(count, key) in r.reasons" :key="key">
              {{ reasonLabel(key) }} × {{ count }}
            </li>
          </ul>
          <details>
            <summary class="cursor-pointer text-sm">Ver ingredientes y pasos</summary>
            <p class="mt-1 text-sm break-words">{{ r.ingredients.join(', ') }}</p>
            <ol class="mt-1 list-decimal pl-5 text-sm">
              <li v-for="(step, n) in r.steps" :key="n" class="break-words">{{ step }}</li>
            </ol>
          </details>
          <div class="grid grid-cols-2 gap-2">
            <button
              class="btn"
              type="button"
              :disabled="state.busy.value"
              @click="state.resolve(r.recipe_id, 'restore')"
            >
              Restaurar
            </button>
            <button
              class="btn-danger"
              type="button"
              :disabled="state.busy.value"
              @click="removing = { id: r.recipe_id, title: r.title }"
            >
              Retirar…
            </button>
          </div>
        </li>
      </ul>
      <div v-else class="grid gap-1 rounded-xl border border-dashed border-border p-5 text-center">
        <strong>Nada pendiente</strong>
        <span class="text-muted">No hay recetas reportadas.</span>
      </div>
      <AppNotice v-if="state.error.value" tone="error">{{ state.error.value }}</AppNotice>
    </LoadState>
  </template>
</template>
