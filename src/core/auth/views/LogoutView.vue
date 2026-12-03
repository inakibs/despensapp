<script setup lang="ts">
import { RouterLink, useRouter } from 'vue-router'
import AuthScreen from '@/app/layouts/AuthScreen.vue'
import AppNotice from '@/shared/components/AppNotice.vue'
import { useAction } from '@/shared/composables/useAction'
import { authService } from '../authService'

const router = useRouter()
const { busy, error, run } = useAction()

async function signOut() {
  const ok = await run(() => authService.signOut(), 'No se ha podido cerrar la sesión.')
  if (ok) await router.replace({ name: 'login' })
}
</script>

<template>
  <AuthScreen title="¿Cerrar sesión?">
    <p>Tendrás que volver a entrar con tu correo y contraseña.</p>
    <AppNotice v-if="error" tone="error">{{ error }}</AppNotice>
    <button class="btn" type="button" :disabled="busy" @click="signOut">Cerrar sesión</button>
    <RouterLink class="btn-ghost" :to="{ name: 'profile' }">Cancelar</RouterLink>
  </AuthScreen>
</template>
