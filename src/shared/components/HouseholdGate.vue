<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { useSpaces } from '@/core/households/useHouseholds'
import AppNotice from './AppNotice.vue'
import LoadState from './LoadState.vue'
import OfflineNotice from './OfflineNotice.vue'
import { useOnline } from '@/shared/composables/useOnline'

defineProps<{ title: string }>()
const online = useOnline()
const { data, loading, failed, load } = useSpaces()
</script>

<template>
  <main class="screen">
    <OfflineNotice v-if="!online" />
    <LoadState :loading="loading" :failed="failed" @retry="load">
      <template v-if="data?.active">
        <p class="text-sm text-muted break-words">{{ data.active.name }}</p>
        <AppNotice v-if="data.active.status === 'archived'" tone="info"
          >Hogar archivado: solo lectura.</AppNotice
        >
        <AppNotice v-else-if="data.active.role === 'viewer'" tone="info"
          >Tienes acceso de solo lectura.</AppNotice
        >
        <slot
          :key="data.active.id"
          :household-id="data.active.id"
          :readonly="data.active.role === 'viewer' || data.active.status === 'archived'"
        />
      </template>
      <template v-else-if="data">
        <h1 class="text-2xl font-semibold">{{ title }}</h1>
        <p class="text-muted">Elige un hogar para verlo.</p>
        <RouterLink class="btn" :to="{ name: 'spaces' }">Ir a mis espacios</RouterLink>
      </template>
    </LoadState>
  </main>
</template>
