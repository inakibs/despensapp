<script setup lang="ts">
import HouseholdGate from '@/shared/components/HouseholdGate.vue'
import TasksView from './TasksView.vue'
</script>

<template>
  <HouseholdGate v-slot="{ householdId, readonly }" title="Tareas">
    <TasksView :key="householdId" :household-id="householdId" :readonly="readonly" />
  </HouseholdGate>
</template>
