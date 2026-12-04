<script setup lang="ts">
import AppNotice from './AppNotice.vue'

defineProps<{ loading: boolean; failed: boolean }>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <p v-if="loading" role="status" class="text-muted">Cargando…</p>
  <template v-else-if="failed">
    <AppNotice tone="error">No se pudo cargar. Comprueba tu conexión.</AppNotice>
    <button class="btn-ghost" type="button" @click="$emit('retry')">Reintentar</button>
  </template>
  <slot v-else />
</template>
