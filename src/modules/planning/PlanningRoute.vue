<script setup lang="ts">
import { useRoute } from 'vue-router'
import HouseholdGate from '@/shared/components/HouseholdGate.vue'
import BatchView from './BatchView.vue'
import PlanningView from './PlanningView.vue'

const route = useRoute()
</script>

<template>
  <HouseholdGate v-slot="{ householdId, readonly }" title="Menú">
    <BatchView
      v-if="route.name === 'batch'"
      :key="householdId"
      :household-id="householdId"
      :readonly="readonly"
    />
    <PlanningView
      v-else
      :key="`plan-${householdId}`"
      :household-id="householdId"
      :readonly="readonly"
    />
  </HouseholdGate>
</template>
