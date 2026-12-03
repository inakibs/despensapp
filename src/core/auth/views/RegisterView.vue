<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AuthScreen from '@/app/layouts/AuthScreen.vue'
import AppNotice from '@/shared/components/AppNotice.vue'
import FormField from '@/shared/components/FormField.vue'
import OfflineNotice from '@/shared/components/OfflineNotice.vue'
import { useAction } from '@/shared/composables/useAction'
import { useOnline } from '@/shared/composables/useOnline'
import { authService } from '../authService'
import { PASSWORD_HINT, passwordError } from '../validation'

const name = ref('')
const email = ref('')
const password = ref('')
const fieldError = ref<string>()
const sent = ref(false)
const wait = ref(0)
const online = useOnline()
const { busy, error, run } = useAction()
let timer: number | undefined

function startCooldown() {
  wait.value = 60
  window.clearInterval(timer)
  timer = window.setInterval(() => {
    if (--wait.value <= 0) window.clearInterval(timer)
  }, 1000)
}
onBeforeUnmount(() => window.clearInterval(timer))

async function submit() {
  fieldError.value = passwordError(password.value)
  if (fieldError.value) return
  sent.value = await run(
    () => authService.signUp(name.value.trim(), email.value.trim(), password.value),
    'No hemos podido crear la cuenta. Inténtalo de nuevo en unos minutos.',
  )
  if (sent.value) {
    password.value = ''
    startCooldown()
  }
}

async function resend() {
  const ok = await run(
    () => authService.resendConfirmation(email.value.trim()),
    'No hemos podido reenviar el enlace. Inténtalo más tarde.',
  )
  if (ok) startCooldown()
}
</script>

<template>
  <AuthScreen v-if="sent" title="Revisa tu correo">
    <p>Si {{ email }} puede registrarse, recibirá un enlace para confirmar la cuenta.</p>
    <AppNotice v-if="error" tone="error">{{ error }}</AppNotice>
    <button class="btn" type="button" :disabled="busy || wait > 0 || !online" @click="resend">
      Reenviar enlace
    </button>
    <p v-if="wait > 0" class="text-muted">Podrás reenviarlo en {{ wait }} segundos.</p>
    <p><RouterLink class="link" :to="{ name: 'login' }">Ir a iniciar sesión</RouterLink></p>
  </AuthScreen>

  <AuthScreen v-else title="Crea tu cuenta">
    <OfflineNotice v-if="!online" />
    <AppNotice v-if="error" tone="error">{{ error }}</AppNotice>
    <form class="grid gap-4" @submit.prevent="submit">
      <FormField v-model="name" label="Nombre visible" autocomplete="name" />
      <FormField v-model="email" label="Correo" type="email" autocomplete="email" />
      <FormField
        v-model="password"
        label="Contraseña"
        type="password"
        autocomplete="new-password"
        :hint="PASSWORD_HINT"
        :error="fieldError"
      />
      <button class="btn" :disabled="busy || !online">
        {{ busy ? 'Creando cuenta…' : 'Crear cuenta' }}
      </button>
    </form>
    <p class="text-muted">
      ¿Ya tienes cuenta?
      <RouterLink class="link" :to="{ name: 'login' }">Inicia sesión</RouterLink>
    </p>
  </AuthScreen>
</template>
