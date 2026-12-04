<script setup lang="ts">
import { RouterLink } from 'vue-router'

defineProps<{ name?: string | undefined }>()
</script>

<template>
  <RouterLink
    class="context"
    :class="{ 'context-home': name }"
    :to="{ name: 'spaces' }"
    aria-label="Cambiar de espacio"
  >
    {{ name ? `Hogar · ${name}` : 'Personal · solo tú' }} ▾
  </RouterLink>
</template>
