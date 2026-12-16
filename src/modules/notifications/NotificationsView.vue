<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import AppNotice from '@/shared/components/AppNotice.vue'
import LoadState from '@/shared/components/LoadState.vue'
import { useNotifications } from './useNotifications'
import { ago, categoryIcon, unreadCount } from './notifications'

const props = defineProps<{ householdId: string }>()
const s = useNotifications(props.householdId)
const list = computed(() => s.data.value ?? [])
const unread = computed(() => unreadCount(list.value))
const now = Date.now()
</script>

<template>
  <div class="flex items-center justify-between gap-2">
    <h1 class="text-2xl font-semibold">Avisos</h1>
    <span v-if="unread" class="badge badge-warn" role="status">🔔 {{ unread }} sin leer</span>
  </div>
  <LoadState :loading="s.loading.value" :failed="s.failed.value" @retry="s.load">
    <ul v-if="list.length" class="grid gap-2">
      <li v-for="n in list" :key="n.id">
        <button
          class="grid w-full grid-cols-[auto_1fr_auto] items-start gap-3 rounded-xl border border-border bg-surface-raised p-3 text-left"
          :class="n.read ? '' : 'border-l-4 border-l-accent'"
          type="button"
          :disabled="n.read || s.busy.value"
          @click="s.markRead(n.id)"
        >
          <span aria-hidden="true">{{ categoryIcon(n.category) }}</span>
          <span class="min-w-0 break-words">
            <strong :class="n.read ? 'font-normal' : ''">{{ n.title }}</strong>
            <small class="block text-muted">{{
              [n.body, ago(n.createdAt, now)].filter(Boolean).join(' · ')
            }}</small>
          </span>
          <span class="mt-1 text-xs text-muted">{{ n.read ? 'Leído' : 'Sin leer' }}</span>
        </button>
      </li>
    </ul>
    <div v-else class="grid gap-1 rounded-xl border border-dashed border-border p-5 text-center">
      <strong>Sin avisos</strong>
      <span class="text-muted">Cuando pase algo en tu hogar aparecerá aquí.</span>
    </div>
    <button
      v-if="unread"
      class="btn-ghost"
      type="button"
      :disabled="s.busy.value"
      @click="s.markAllRead"
    >
      Marcar todo como leído
    </button>
    <AppNotice v-if="s.error.value" tone="error">{{ s.error.value }}</AppNotice>
    <RouterLink class="btn-ghost text-center" :to="{ name: 'notification-prefs' }"
      >Preferencias de avisos</RouterLink
    >
    <p class="text-sm text-muted">Los textos son genéricos: no incluyen datos privados.</p>
  </LoadState>
</template>
