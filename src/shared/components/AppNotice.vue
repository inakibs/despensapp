<script setup lang="ts">
defineProps<{ tone: 'error' | 'info' }>()
</script>

<template>
  <p
    class="rounded-control px-3 py-2.5 text-sm"
    :class="tone === 'error' ? 'bg-danger-surface text-danger' : 'bg-notice-surface'"
    :role="tone === 'error' ? 'alert' : 'status'"
  >
    <span aria-hidden="true">{{ tone === 'error' ? '⚠' : 'ℹ' }} </span><slot />
  </p>
</template>
