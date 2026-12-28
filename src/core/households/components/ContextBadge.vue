<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

const props = defineProps<{ name?: string | undefined }>()
const label = computed(() => (props.name ? `Hogar · ${props.name}` : 'Personal · solo tú'))
</script>

<template>
  <RouterLink
    class="context"
    :class="{ 'context-home': name }"
    :to="{ name: 'spaces' }"
    :aria-label="`${label}. Cambiar de espacio`"
  >
    {{ label }} <span aria-hidden="true">▾</span>
  </RouterLink>
</template>
