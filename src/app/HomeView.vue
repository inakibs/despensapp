<script setup lang="ts">
import { RouterLink } from 'vue-router'
import OfflineNotice from '@/shared/components/OfflineNotice.vue'
import { useOnline } from '@/shared/composables/useOnline'

const online = useOnline()
</script>

<template>
  <header class="topbar">
    <span class="context">Personal · solo tú</span>
    <RouterLink class="link" :to="{ name: 'profile' }">Perfil</RouterLink>
  </header>
  <main class="screen">
    <h1 class="text-2xl font-semibold">Inicio</h1>
    <OfflineNotice v-if="!online" />
    <div class="grid gap-3 border-y border-border py-7">
      <strong>Todavía no hay nada aquí</strong>
      <p class="text-muted">Compras, despensa y recetas irán apareciendo en próximas versiones.</p>
      <RouterLink class="btn-ghost" :to="{ name: 'profile' }">Completar mi perfil</RouterLink>
    </div>
  </main>
</template>
