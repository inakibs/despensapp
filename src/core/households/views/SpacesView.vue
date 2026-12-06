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
      <ul class="grid gap-2">
        <li>
          <button class="space-card" type="button" @click="open(null)">
            <span class="min-w-0">
              <strong>Personal</strong>
              <span class="block text-sm text-muted">Solo tú</span>
            </span>
            <span class="text-2xl text-muted" aria-hidden="true">›</span>
          </button>
        </li>
        <li v-for="household in data?.households" :key="household.id">
          <button class="space-card" type="button" @click="open(household.id)">
            <span class="min-w-0 break-words">
              <strong>{{ household.name }}</strong>
              <span class="block text-sm text-muted">
                {{ ROLE_LABELS[household.role]
                }}{{ household.status === 'archived' ? ' · Archivado' : '' }}
              </span>
            </span>
            <span class="text-2xl text-muted" aria-hidden="true">›</span>
          </button>
        </li>
      </ul>
    </LoadState>
    <RouterLink class="btn-ghost" :to="{ name: 'household-new' }">Crear un hogar</RouterLink>
    <RouterLink class="btn-ghost" :to="{ name: 'household-join' }">Unirme con un enlace</RouterLink>
  </AuthScreen>
</template>
