<script setup lang="ts">
import { watch } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import { sessionUserId } from '@/core/auth/session'
import AppNotice from '@/shared/components/AppNotice.vue'
import { configError } from './configError'

const misconfigured = configError()
const route = useRoute()
const router = useRouter()

// Si la sesión termina (caducidad u otra pestaña), se abandona la zona privada.
watch(sessionUserId, (id) => {
  if (!id && route.meta.requiresAuth) void router.replace({ name: 'login' })
})
</script>

<template>
  <main v-if="misconfigured" class="screen">
    <AppNotice tone="error">{{ misconfigured }}. Revisa .env.local y reinicia.</AppNotice>
  </main>
  <RouterView v-else />
</template>
