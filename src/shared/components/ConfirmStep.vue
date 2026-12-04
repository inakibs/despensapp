<script setup lang="ts">
defineProps<{ title: string; action: string; busy: boolean }>()
defineEmits<{ confirm: []; cancel: [] }>()
</script>

<template>
  <section class="grid gap-4" :aria-label="title">
    <h2 class="text-xl font-semibold">{{ title }}</h2>
    <p><slot /></p>
    <button class="btn-danger" type="button" :disabled="busy" @click="$emit('confirm')">
      {{ action }}
    </button>
    <button class="btn-ghost" type="button" @click="$emit('cancel')">Cancelar</button>
  </section>
</template>
