<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { useSpaces } from '@/core/households/useHouseholds'
import AppNotice from '@/shared/components/AppNotice.vue'
import LoadState from '@/shared/components/LoadState.vue'
import OfflineNotice from '@/shared/components/OfflineNotice.vue'
import { useOnline } from '@/shared/composables/useOnline'
import PantryList from './PantryList.vue'

const online = useOnline()
const { data, loading, failed, load } = useSpaces()
</script>

<template>
  <main class="screen">
    <OfflineNotice v-if="!online" />
    <LoadState :loading="loading" :failed="failed" @retry="load">
      <template v-if="data?.active">
        <p class="text-sm text-muted break-words">{{ data.active.name }}</p>
        <AppNotice v-if="data.active.status === 'archived'" tone="info">
          Hogar archivado: solo lectura.
        </AppNotice>
        <AppNotice v-else-if="data.active.role === 'viewer'" tone="info">
          Tienes acceso de solo lectura.
        </AppNotice>
        <PantryList
          :key="data.active.id"
          :household-id="data.active.id"
          :readonly="data.active.role === 'viewer' || data.active.status === 'archived'"
        />
      </template>
      <template v-else-if="data">
        <h1 class="text-2xl font-semibold">Despensa</h1>
        <p class="text-muted">La despensa es del hogar. Elige un hogar para verla.</p>
        <RouterLink class="btn" :to="{ name: 'spaces' }">Ir a mis espacios</RouterLink>
      </template>
    </LoadState>
  </main>
</template>
