<script setup lang="ts">
import { RouterLink } from 'vue-router'
import AuthScreen from '@/app/layouts/AuthScreen.vue'
</script>

<template>
  <AuthScreen title="¿Cómo quieres empezar?">
    <RouterLink class="btn" :to="{ name: 'household-new' }">Crear un hogar</RouterLink>
    <RouterLink class="btn-ghost" :to="{ name: 'household-join' }">
      Tengo un enlace de invitación
    </RouterLink>
    <RouterLink class="btn-ghost" :to="{ name: 'home' }">Continuar solo en personal</RouterLink>
    <p class="text-muted">Podrás crear o unirte a un hogar más adelante.</p>
  </AuthScreen>
</template>
