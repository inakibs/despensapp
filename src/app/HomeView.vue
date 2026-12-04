<script setup lang="ts">
import { RouterLink } from 'vue-router'
import ContextBadge from '@/core/households/components/ContextBadge.vue'
import { useSpaces } from '@/core/households/useHouseholds'
import AppNotice from '@/shared/components/AppNotice.vue'
import LoadState from '@/shared/components/LoadState.vue'
import OfflineNotice from '@/shared/components/OfflineNotice.vue'
import { useOnline } from '@/shared/composables/useOnline'

const online = useOnline()
const { data, loading, failed, load } = useSpaces()
</script>

<template>
  <header class="topbar">
    <RouterLink class="link" :to="{ name: 'profile' }">Perfil</RouterLink>
    <ContextBadge v-if="data" :name="data.active?.name" />
  </header>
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
        <RouterLink
          class="btn-ghost"
          :to="{ name: 'household-members', params: { id: data.active.id } }"
        >
          Miembros
        </RouterLink>
        <RouterLink
          class="btn-ghost"
          :to="{ name: 'household-settings', params: { id: data.active.id } }"
        >
          Ajustes del hogar
        </RouterLink>
      </template>
      <div class="grid gap-3 border-y border-border py-7">
        <strong>Todavía no hay nada aquí</strong>
        <p class="text-muted">
          Compras, despensa y recetas irán apareciendo en próximas versiones.
        </p>
        <RouterLink
          v-if="data && !data.households.length"
          class="btn-ghost"
          :to="{ name: 'start' }"
        >
          Crear o unirme a un hogar
        </RouterLink>
        <RouterLink class="btn-ghost" :to="{ name: 'profile' }">Completar mi perfil</RouterLink>
      </div>
    </LoadState>
  </main>
</template>
