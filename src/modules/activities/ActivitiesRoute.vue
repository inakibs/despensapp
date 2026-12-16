<script setup lang="ts">
import HouseholdGate from '@/shared/components/HouseholdGate.vue'
import ActivitiesView from './ActivitiesView.vue'
</script>

<template>
  <HouseholdGate v-slot="{ householdId, readonly }" title="Actividades">
    <ActivitiesView :key="householdId" :household-id="householdId" :readonly="readonly" />
  </HouseholdGate>
</template>
