<script setup lang="ts">
import { RouterLink } from 'vue-router'
import AuthScreen from '@/app/layouts/AuthScreen.vue'
import AppNotice from '@/shared/components/AppNotice.vue'
import { sessionUserId } from '../session'
import { hasLinkError } from '../validation'

const failed = hasLinkError(window.location.href)
</script>

<template>
  <AuthScreen v-if="sessionUserId" title="Te damos la bienvenida">
    <p>Ya tienes tu espacio personal. Lo que guardes en él es privado.</p>
    <RouterLink class="btn" :to="{ name: 'home' }">Continuar en mi espacio personal</RouterLink>
    <RouterLink class="btn-ghost" :to="{ name: 'start' }">Crear o unirme a un hogar</RouterLink>
  </AuthScreen>

  <AuthScreen v-else-if="failed" title="El enlace ya no sirve">
    <AppNotice tone="error">Ha caducado o ya se usó.</AppNotice>
    <p>
      Si ya confirmaste tu cuenta,
      <RouterLink class="link" :to="{ name: 'login' }">inicia sesión</RouterLink>. Si no, vuelve a
      <RouterLink class="link" :to="{ name: 'register' }">registrarte</RouterLink> para recibir otro
      enlace.
    </p>
  </AuthScreen>

  <AuthScreen v-else title="Inicia sesión para continuar">
    <p>Si acabas de confirmar tu correo en otro navegador, entra con tu contraseña.</p>
    <RouterLink class="btn" :to="{ name: 'login' }">Iniciar sesión</RouterLink>
  </AuthScreen>
</template>
