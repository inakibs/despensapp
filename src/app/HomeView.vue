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
      <template v-if="data?.active">
        <h1 class="text-2xl font-semibold break-words">{{ data.active.name }}</h1>
        <AppNotice v-if="data.active.status === 'archived'" tone="info">
          Hogar archivado: solo lectura.
        </AppNotice>
        <AppNotice v-else-if="data.active.role === 'viewer'" tone="info">
          Tienes acceso de solo lectura.
        </AppNotice>
        <ShoppingList
          :key="data.active.id"
          :household-id="data.active.id"
          :readonly="data.active.role === 'viewer' || data.active.status === 'archived'"
        />
      </template>
      <template v-else-if="data">
        <h1 class="text-2xl font-semibold">Inicio</h1>
        <div class="grid gap-3 border-y border-border py-7">
          <strong>Tu espacio personal</strong>
          <p class="text-muted">
            Es privado: aquí irán tus temas de salud cuando estén disponibles. La compra y el resto
            de tareas son del hogar.
          </p>
          <RouterLink v-if="data.households.length" class="btn" :to="{ name: 'spaces' }">
            Ir a un hogar
          </RouterLink>
          <RouterLink v-else class="btn" :to="{ name: 'start' }">
            Crear o unirme a un hogar
          </RouterLink>
        </div>
      </template>
    </LoadState>
  </main>
</template>
