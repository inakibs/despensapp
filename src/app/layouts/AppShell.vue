<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import ContextBadge from '@/core/households/components/ContextBadge.vue'
import { useSpaces } from '@/core/households/useHouseholds'
import NavLink from '../components/NavLink.vue'
import { sideGroups, tabItems } from '../navigation'

const route = useRoute()
const { data, load } = useSpaces()
const active = computed(() => data.value?.active)

// El espacio activo o el nombre del hogar pueden cambiar entre pantallas.
watch(() => route.path, load)
</script>

<template>
  <div class="min-h-dvh lg:grid lg:grid-cols-[14rem_1fr]">
    <nav
      class="hidden content-start gap-0.5 border-r border-border p-3 lg:grid"
      aria-label="Principal"
    >
      <strong class="px-2 pb-2">Despensapp</strong>
      <template v-for="group in sideGroups(!!active)" :key="group.title ?? 'main'">
        <p v-if="group.title" class="px-2 pt-3 text-xs font-semibold text-muted uppercase">
          {{ group.title }}
        </p>
        <NavLink
          v-for="item in group.items"
          :key="item.label"
          class="side-item"
          :item="item"
          :household-id="active?.id"
        />
      </template>
    </nav>
    <div class="min-w-0 pb-20 lg:pb-0">
      <header class="flex items-center justify-between gap-2 border-b border-border px-5 py-3">
        <strong class="lg:invisible">Despensapp</strong>
        <ContextBadge v-if="data" :name="active?.name" />
      </header>
      <slot />
    </div>
    <nav
      class="fixed inset-x-0 bottom-0 flex border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      aria-label="Principal"
    >
      <NavLink
        v-for="item in tabItems(!!active)"
        :key="item.label"
        class="tab"
        :item="item"
        :household-id="active?.id"
      />
    </nav>
  </div>
</template>
