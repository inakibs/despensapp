<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { useSpaces } from '@/core/households/useHouseholds'
import ShoppingList from '@/modules/shopping/ShoppingList.vue'
import AppNotice from '@/shared/components/AppNotice.vue'
import LoadState from '@/shared/components/LoadState.vue'
import OfflineNotice from '@/shared/components/OfflineNotice.vue'
import { useOnline } from '@/shared/composables/useOnline'

const online = useOnline()
const { data, loading, failed, load } = useSpaces()
</script>

<template>
  <main class="screen">
    <OfflineNotice v-if="!online" />
    <LoadState :loading="loading" :failed="failed" @retry="load">
      <h1 class="text-2xl font-semibold break-words">{{ data?.active?.name ?? 'Inicio' }}</h1>
      <template v-if="data?.active">
        <AppNotice v-if="data.active.status === 'archived'" tone="info">
          Hogar archivado: solo lectura.
        </AppNotice>
        <AppNotice v-else-if="data.active.role === 'viewer'" tone="info">
          Tienes acceso de solo lectura.
        </AppNotice>
      </template>
      <ShoppingList
        :key="data?.active?.id ?? 'personal'"
        :household-id="data?.active?.id"
        :readonly="
          !!data?.active && (data.active.role === 'viewer' || data.active.status === 'archived')
        "
      />
      <RouterLink v-if="data && !data.households.length" class="btn-ghost" :to="{ name: 'start' }">
        Crear o unirme a un hogar
      </RouterLink>
    </LoadState>
  </main>
</template>
