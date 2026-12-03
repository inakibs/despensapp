<script setup lang="ts">
defineProps<{ title: string }>()
</script>

<template>
  <main class="screen">
    <h1 class="text-2xl font-semibold">{{ title }}</h1>
    <slot />
  </main>
</template>
