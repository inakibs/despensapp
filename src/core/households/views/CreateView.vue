<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import AuthScreen from '@/app/layouts/AuthScreen.vue'
import AppNotice from '@/shared/components/AppNotice.vue'
import FormField from '@/shared/components/FormField.vue'
import OfflineNotice from '@/shared/components/OfflineNotice.vue'
import { useAction } from '@/shared/composables/useAction'
import { useOnline } from '@/shared/composables/useOnline'
import { createHousehold } from '../useHouseholds'

const name = ref('')
const online = useOnline()
const router = useRouter()
const { busy, error, run } = useAction()

async function submit() {
  const ok = await run(async () => {
    const trimmed = name.value.trim()
    if (!trimmed || trimmed.length > 80) throw new Error('Nombre no válido')
    await createHousehold(trimmed)
  }, 'No se pudo crear. Usa un nombre de 1 a 80 caracteres e inténtalo de nuevo.')
  if (ok) await router.replace({ name: 'home' })
}
</script>

<template>
  <AuthScreen title="Crea un hogar">
    <OfflineNotice v-if="!online" />
    <AppNotice v-if="error" tone="error">{{ error }}</AppNotice>
    <form class="grid gap-4" @submit.prevent="submit">
      <FormField v-model="name" label="Nombre del hogar" />
      <p class="text-muted">Serás su propietario. Tus datos personales no se comparten.</p>
      <button class="btn" :disabled="busy || !online">
        {{ busy ? 'Creando…' : 'Crear hogar' }}
      </button>
    </form>
    <p><RouterLink class="link" :to="{ name: 'home' }">Cancelar</RouterLink></p>
  </AuthScreen>
</template>
