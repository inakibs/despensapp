<script setup lang="ts">
import { RouterLink } from 'vue-router'
import AuthScreen from '@/app/layouts/AuthScreen.vue'
import { useSpaces } from '@/core/households/useHouseholds'

const { data } = useSpaces()
</script>

<template>
  <AuthScreen title="Más">
    <RouterLink class="btn-ghost" :to="{ name: 'profile' }">Perfil</RouterLink>
    <RouterLink class="btn-ghost" :to="{ name: 'spaces' }">Mis espacios</RouterLink>
    <RouterLink
      v-if="data?.active"
      class="btn-ghost"
      :to="{ name: 'household-settings', params: { id: data.active.id } }"
    >
      Ajustes del hogar
    </RouterLink>
    <RouterLink class="btn-ghost" :to="{ name: 'logout' }">Cerrar sesión</RouterLink>
  </AuthScreen>
</template>
