<script setup lang="ts">
import { initials } from '@/shared/initials'

defineProps<{ name: string | null; url?: string | undefined }>()
</script>

<template>
  <img v-if="url" class="avatar object-cover" :src="url" :alt="`Foto de ${name ?? 'perfil'}`" />
  <div v-else class="avatar shrink-0" aria-hidden="true">{{ initials(name) }}</div>
</template>
