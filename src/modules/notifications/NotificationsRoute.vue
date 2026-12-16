<script setup lang="ts">
import HouseholdGate from '@/shared/components/HouseholdGate.vue'
import NotificationsView from './NotificationsView.vue'
</script>

<template>
  <HouseholdGate v-slot="{ householdId }" title="Avisos">
    <NotificationsView :key="householdId" :household-id="householdId" />
  </HouseholdGate>
</template>
