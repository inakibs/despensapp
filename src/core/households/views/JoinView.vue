<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import AuthScreen from '@/app/layouts/AuthScreen.vue'
import FormField from '@/shared/components/FormField.vue'
import { parseInvitationToken } from '../households'

const link = ref('')
const error = ref('')
const router = useRouter()

async function submit() {
  const token = parseInvitationToken(link.value)
  if (!token) error.value = 'Ese enlace no tiene el formato esperado.'
  else await router.push({ name: 'invitation', hash: `#${token}` })
}
</script>

<template>
  <AuthScreen title="Únete a un hogar">
    <form class="grid gap-4" @submit.prevent="submit">
      <FormField v-model="link" label="Enlace de invitación" :error="error" />
      <button class="btn">Continuar</button>
    </form>
    <p><RouterLink class="link" :to="{ name: 'start' }">Volver</RouterLink></p>
  </AuthScreen>
</template>
