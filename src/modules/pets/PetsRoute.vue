<script setup lang="ts">
import HouseholdGate from '@/shared/components/HouseholdGate.vue'
import PetsView from './PetsView.vue'
</script>

<template>
  <HouseholdGate v-slot="{ householdId, readonly }" title="Mascotas">
    <PetsView :key="householdId" :household-id="householdId" :readonly="readonly" />
  </HouseholdGate>
</template>
