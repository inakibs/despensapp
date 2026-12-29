<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import HouseholdGate from '@/shared/components/HouseholdGate.vue'
import RecipeDetail from './RecipeDetail.vue'
import ModerationView from './ModerationView.vue'
import RecipeImport from './RecipeImport.vue'
import RecipeForm from './RecipeForm.vue'
import RecipesView from './RecipesView.vue'

const route = useRoute()
const id = computed(() => String(route.params.id ?? ''))
</script>

<template>
  <HouseholdGate v-slot="{ householdId, readonly }" title="Recetas">
    <RecipesView
      v-if="route.name === 'recipes'"
      :key="householdId"
      :household-id="householdId"
      :readonly="readonly"
    />
    <RecipeDetail
      v-else-if="route.name === 'recipe'"
      :id="id"
      :key="householdId + id"
      :household-id="householdId"
      :readonly="readonly"
    />
    <ModerationView v-else-if="route.name === 'recipe-moderation'" />
    <RecipeImport v-else-if="route.name === 'recipe-import'" :readonly="readonly" />
    <RecipeForm
      v-else
      :id="route.name === 'recipe-edit' ? id : null"
      :key="householdId + id"
      :household-id="householdId"
      :readonly="readonly"
    />
  </HouseholdGate>
</template>
