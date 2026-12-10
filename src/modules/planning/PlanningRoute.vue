<script setup lang="ts">
import HouseholdGate from '@/shared/components/HouseholdGate.vue'
import PlanningView from './PlanningView.vue'
</script>

<template>
  <HouseholdGate v-slot="{ householdId, readonly }" title="Menú">
    <PlanningView :key="householdId" :household-id="householdId" :readonly="readonly" />
  </HouseholdGate>
</template>
