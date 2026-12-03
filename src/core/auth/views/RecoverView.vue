<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import AuthScreen from '@/app/layouts/AuthScreen.vue'
import AppNotice from '@/shared/components/AppNotice.vue'
import FormField from '@/shared/components/FormField.vue'
import OfflineNotice from '@/shared/components/OfflineNotice.vue'
import { useAction } from '@/shared/composables/useAction'
import { useOnline } from '@/shared/composables/useOnline'
import { authService } from '../authService'

const email = ref('')
const sent = ref(false)
const online = useOnline()
const { busy, error, run } = useAction()

async function submit() {
  sent.value = await run(
    () => authService.requestPasswordReset(email.value.trim()),
    'No hemos podido enviar el enlace. Inténtalo de nuevo en unos minutos.',
  )
}
</script>

<template>
  <AuthScreen v-if="sent" title="Revisa tu correo">
    <p>Si hay una cuenta con {{ email }}, recibirá un enlace para cambiar la contraseña.</p>
    <p class="text-muted">Ábrelo en este mismo navegador.</p>
    <p><RouterLink class="link" :to="{ name: 'login' }">Volver</RouterLink></p>
  </AuthScreen>

  <AuthScreen v-else title="Recupera tu contraseña">
    <OfflineNotice v-if="!online" />
    <AppNotice v-if="error" tone="error">{{ error }}</AppNotice>
    <p class="text-muted">Te enviaremos un enlace para elegir otra.</p>
    <form class="grid gap-4" @submit.prevent="submit">
      <FormField v-model="email" label="Correo" type="email" autocomplete="email" />
      <button class="btn" :disabled="busy || !online">
        {{ busy ? 'Enviando…' : 'Enviar enlace' }}
      </button>
    </form>
    <p><RouterLink class="link" :to="{ name: 'login' }">Volver</RouterLink></p>
  </AuthScreen>
</template>
