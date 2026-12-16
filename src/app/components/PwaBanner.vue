<script setup lang="ts">
import { applyUpdate, offline, updateReady } from '@/core/pwa/pwa'
</script>

<template>
  <div v-if="updateReady || offline" class="grid gap-2 border-b border-border p-3 text-sm">
    <p v-if="offline" role="status" class="rounded-control bg-danger-surface px-3 py-2 text-danger">
      <span aria-hidden="true">⚠ </span>Sin conexión. Puedes ver lo ya cargado, pero para guardar
      cambios necesitas conexión.
    </p>
    <div
      v-if="updateReady"
      role="status"
      class="flex flex-wrap items-center justify-between gap-2 rounded-control bg-notice-surface px-3 py-2"
    >
      <span><span aria-hidden="true">ℹ </span>Hay una versión nueva de la app.</span>
      <button class="btn w-auto" type="button" @click="applyUpdate">Actualizar ahora</button>
    </div>
  </div>
</template>
