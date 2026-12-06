<script setup lang="ts">
import { RouterLink } from 'vue-router'
import type { NavItem } from '../navigation'

defineProps<{ item: NavItem; householdId?: string | undefined }>()
</script>

<template>
  <RouterLink
    v-if="item.route"
    :to="{
      name: item.route,
      params: item.route.startsWith('household-') ? { id: householdId } : {},
    }"
  >
    <svg class="size-5 flex-none" viewBox="0 0 24 24" aria-hidden="true">
      <path :d="item.icon" class="fill-none stroke-current stroke-[1.7]" stroke-linecap="round" />
    </svg>
    <span>{{ item.label }}</span>
  </RouterLink>
  <span v-else class="soon" aria-disabled="true">
    <svg class="size-5 flex-none" viewBox="0 0 24 24" aria-hidden="true">
      <path :d="item.icon" class="fill-none stroke-current stroke-[1.7]" stroke-linecap="round" />
    </svg>
    <span class="item-label">{{ item.label }} <small>pronto</small></span>
  </span>
</template>
