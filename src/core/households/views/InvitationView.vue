<script setup lang="ts">
import { ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AuthScreen from '@/app/layouts/AuthScreen.vue'
import { sessionUserId } from '@/core/auth/session'
import AppNotice from '@/shared/components/AppNotice.vue'
import OfflineNotice from '@/shared/components/OfflineNotice.vue'
import { useAction } from '@/shared/composables/useAction'
import { useOnline } from '@/shared/composables/useOnline'
import { parseInvitationToken } from '../households'
import { keepToken, pendingToken } from '../pendingInvitation'
import { acceptPendingInvitation } from '../useHouseholds'

const route = useRoute()
const router = useRouter()
const online = useOnline()
const { busy, error, run } = useAction()
const available = ref(pendingToken() !== null)

// Se guarda el token y se retira de la barra de direcciones.
watch(
  () => route.hash,
  (hash) => {
    if (!hash) return
    const token = parseInvitationToken(hash)
    if (token) keepToken(token)
    available.value = token !== null
    error.value = ''
    void router.replace({ name: 'invitation' })
  },
  { immediate: true },
)

async function accept() {
  const ok = await run(
    acceptPendingInvitation,
    'Puede haber caducado, haberse anulado o ser para otro correo. Pide un enlace nuevo.',
  )
  if (ok) await router.replace({ name: 'home' })
}
</script>

<template>
  <AuthScreen v-if="!available" title="No podemos usar esta invitación">
    <AppNotice tone="error">Abre de nuevo el enlace que te enviaron.</AppNotice>
    <RouterLink class="btn-ghost" :to="{ name: 'home' }">Ir a mi espacio</RouterLink>
  </AuthScreen>

  <AuthScreen v-else-if="!sessionUserId" title="Tienes una invitación">
    <p>Inicia sesión o crea una cuenta con el correo al que te invitaron.</p>
    <RouterLink class="btn" :to="{ name: 'login', query: { redirect: '/invitacion' } }">
      Iniciar sesión
    </RouterLink>
    <RouterLink class="btn-ghost" :to="{ name: 'register' }">Crear cuenta</RouterLink>
    <p class="text-muted">Si creas la cuenta, abre otra vez el enlace después de confirmarla.</p>
  </AuthScreen>

  <AuthScreen v-else title="Unirte a un hogar">
    <OfflineNotice v-if="!online" />
    <AppNotice v-if="error" tone="error">{{ error }}</AppNotice>
    <p>Las demás personas del hogar verán tu nombre y tu perfil. No verán tu espacio personal.</p>
    <button class="btn" type="button" :disabled="busy || !online" @click="accept">
      {{ busy ? 'Uniéndote…' : 'Aceptar invitación' }}
    </button>
    <RouterLink class="btn-ghost" :to="{ name: 'home' }">Ahora no</RouterLink>
  </AuthScreen>
</template>
