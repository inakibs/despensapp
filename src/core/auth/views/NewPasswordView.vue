<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import AuthScreen from '@/app/layouts/AuthScreen.vue'
import AppNotice from '@/shared/components/AppNotice.vue'
import FormField from '@/shared/components/FormField.vue'
import OfflineNotice from '@/shared/components/OfflineNotice.vue'
import { useAction } from '@/shared/composables/useAction'
import { useOnline } from '@/shared/composables/useOnline'
import { authService } from '../authService'
import { sessionUserId } from '../session'
import { PASSWORD_HINT, passwordError } from '../validation'

const password = ref('')
const repeat = ref('')
const fieldError = ref<string>()
const repeatError = ref<string>()
const online = useOnline()
const router = useRouter()
const { busy, error, run } = useAction()

async function submit() {
  fieldError.value = passwordError(password.value)
  repeatError.value = password.value === repeat.value ? undefined : 'Las contraseñas no coinciden.'
  if (fieldError.value || repeatError.value) return
  const ok = await run(
    () => authService.updatePassword(password.value),
    'No se ha guardado. Usa una contraseña distinta de la anterior o pide otro enlace.',
  )
  if (ok) await router.replace({ name: 'home' })
}
</script>

<template>
  <AuthScreen v-if="!sessionUserId" title="El enlace no sirve">
    <AppNotice tone="error">
      Ha caducado, ya se usó o se abrió en otro navegador distinto del que lo pidió.
    </AppNotice>
    <p><RouterLink class="link" :to="{ name: 'recover' }">Pedir un enlace nuevo</RouterLink></p>
  </AuthScreen>

  <AuthScreen v-else title="Elige una contraseña nueva">
    <OfflineNotice v-if="!online" />
    <AppNotice v-if="error" tone="error">{{ error }}</AppNotice>
    <form class="grid gap-4" @submit.prevent="submit">
      <FormField
        v-model="password"
        label="Contraseña nueva"
        type="password"
        autocomplete="new-password"
        :hint="PASSWORD_HINT"
        :error="fieldError"
      />
      <FormField
        v-model="repeat"
        label="Repítela"
        type="password"
        autocomplete="new-password"
        :error="repeatError"
      />
      <button class="btn" :disabled="busy || !online">
        {{ busy ? 'Guardando…' : 'Guardar contraseña' }}
      </button>
    </form>
  </AuthScreen>
</template>
