<script setup lang="ts">
import { useId } from 'vue'

defineProps<{
  label: string
  type?: string
  autocomplete?: string
  hint?: string | undefined
  error?: string | undefined
}>()
const model = defineModel<string>({ required: true })
const id = useId()
</script>

<template>
  <div class="grid gap-1">
    <label :for="id" class="text-sm font-medium">{{ label }}</label>
    <input
      :id="id"
      v-model="model"
      class="input"
      :type="type ?? 'text'"
      :autocomplete="autocomplete"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="error || hint ? `${id}-help` : undefined"
      required
    />
    <p v-if="error" :id="`${id}-help`" class="text-sm font-medium text-danger">⚠ {{ error }}</p>
    <p v-else-if="hint" :id="`${id}-help`" class="text-sm text-muted">{{ hint }}</p>
  </div>
</template>
