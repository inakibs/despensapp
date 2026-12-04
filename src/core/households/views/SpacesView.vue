<script setup lang="ts">
import { RouterLink, useRouter } from 'vue-router'
import AuthScreen from '@/app/layouts/AuthScreen.vue'
import LoadState from '@/shared/components/LoadState.vue'
import { ROLE_LABELS } from '../households'
import { selectContext, useSpaces } from '../useHouseholds'

const { data, loading, failed, load } = useSpaces()
const router = useRouter()

async function open(householdId: string | null) {
  selectContext(householdId)
  await router.push({ name: 'home' })
}
</script>

<template>
  <AuthScreen title="¿Dónde quieres estar?">
    <LoadState :loading="loading" :failed="failed" @retry="load">
      <ul>
        <li class="row">
          <span
            ><strong>Personal</strong><span class="block text-sm text-muted">Solo tú</span></span
          >
          <button class="btn-small" type="button" aria-label="Abrir personal" @click="open(null)">
            Abrir
          </button>
        </li>
        <li v-for="household in data?.households" :key="household.id" class="row">
          <span class="min-w-0 break-words">
            <strong>{{ household.name }}</strong>
            <span class="block text-sm text-muted">
              {{ ROLE_LABELS[household.role]
              }}{{ household.status === 'archived' ? ' · Archivado' : '' }}
            </span>
          </span>
          <button
            class="btn-small"
            type="button"
            :aria-label="`Abrir ${household.name}`"
            @click="open(household.id)"
          >
            Abrir
          </button>
        </li>
      </ul>
    </LoadState>
    <RouterLink class="btn-ghost" :to="{ name: 'household-new' }">Crear un hogar</RouterLink>
    <RouterLink class="btn-ghost" :to="{ name: 'household-join' }">Unirme con un enlace</RouterLink>
  </AuthScreen>
</template>
