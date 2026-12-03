<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AuthScreen from '@/app/layouts/AuthScreen.vue'
import AppNotice from '@/shared/components/AppNotice.vue'
import FormField from '@/shared/components/FormField.vue'
import OfflineNotice from '@/shared/components/OfflineNotice.vue'
import { useAction } from '@/shared/composables/useAction'
import { useOnline } from '@/shared/composables/useOnline'
import { authService } from '../authService'
import { safeRedirect } from '../validation'

const email = ref('')
const password = ref('')
const online = useOnline()
const route = useRoute()
const router = useRouter()
const { busy, error, run } = useAction()

async function submit() {
  const ok = await run(
    () => authService.signIn(email.value.trim(), password.value),
    'No hemos podido entrar. Revisa el correo y la contraseña, o confirma tu cuenta.',
  )
  if (ok) await router.replace(safeRedirect(route.query.redirect))
}
</script>

<template>
  <AuthScreen title="Inicia sesión">
    <OfflineNotice v-if="!online" />
    <AppNotice v-if="error" tone="error">{{ error }}</AppNotice>
    <form class="grid gap-4" @submit.prevent="submit">
      <FormField v-model="email" label="Correo" type="email" autocomplete="email" />
      <FormField
        v-model="password"
        label="Contraseña"
        type="password"
        autocomplete="current-password"
      />
      <p>
        <RouterLink class="link" :to="{ name: 'recover' }">He olvidado mi contraseña</RouterLink>
      </p>
      <button class="btn" :disabled="busy || !online">
        {{ busy ? 'Entrando…' : 'Iniciar sesión' }}
      </button>
    </form>
    <p class="text-muted">
      ¿Sin cuenta? <RouterLink class="link" :to="{ name: 'register' }">Créala</RouterLink>
    </p>
  </AuthScreen>
</template>
