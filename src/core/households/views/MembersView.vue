<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router'
import AuthScreen from '@/app/layouts/AuthScreen.vue'
import AppNotice from '@/shared/components/AppNotice.vue'
import LoadState from '@/shared/components/LoadState.vue'
import OfflineNotice from '@/shared/components/OfflineNotice.vue'
import UserAvatar from '@/shared/components/UserAvatar.vue'
import { useAction } from '@/shared/composables/useAction'
import { useOnline } from '@/shared/composables/useOnline'
import { canManage, canManageMember, ROLE_LABELS } from '../households'
import { useHousehold } from '../useHouseholds'

const id = String(useRoute().params.id)
const { data, loading, failed, load, revoke } = useHousehold(id)
const { busy, error, run } = useAction()
const online = useOnline()

async function cancel(invitationId: string) {
  if (await run(() => revoke(invitationId), 'No se pudo anular la invitación.')) await load()
}
</script>

<template>
  <AuthScreen title="Miembros">
    <p><RouterLink class="link" :to="{ name: 'home' }">← Inicio</RouterLink></p>
    <OfflineNotice v-if="!online" />
    <AppNotice v-if="error" tone="error">{{ error }}</AppNotice>
    <LoadState :loading="loading" :failed="failed" @retry="load">
      <template v-if="data">
        <p class="context justify-self-start context-home">Hogar · {{ data.household.name }}</p>
        <ul>
          <li v-for="member in data.members" :key="member.userId" class="row">
            <UserAvatar :name="member.name" :url="data.avatars.get(member.avatarPath ?? '')" />
            <span class="min-w-0 flex-1 break-words">
              <strong>{{ member.name }}{{ member.userId === data.userId ? ' (tú)' : '' }}</strong>
              <span class="block text-sm text-muted">{{ ROLE_LABELS[member.role] }}</span>
            </span>
            <RouterLink
              v-if="
                canManage(data.household) &&
                member.userId !== data.userId &&
                canManageMember(data.household.role, member.role)
              "
              class="btn-small"
              :to="{ name: 'household-member', params: { id, userId: member.userId } }"
              :aria-label="`Gestionar a ${member.name}`"
            >
              Gestionar
            </RouterLink>
          </li>
        </ul>
        <template v-if="canManage(data.household)">
          <template v-if="data.invitations.length">
            <h2 class="text-muted">Invitaciones pendientes</h2>
            <ul>
              <li v-for="invitation in data.invitations" :key="invitation.id" class="row">
                <span class="min-w-0 break-all">
                  <strong>{{ invitation.email_normalized }}</strong>
                  <span class="block text-sm text-muted">
                    {{ ROLE_LABELS[invitation.role] }} · caduca el
                    {{ new Date(invitation.expires_at).toLocaleDateString('es-ES') }}
                  </span>
                </span>
                <button
                  class="btn-small"
                  type="button"
                  :disabled="busy || !online"
                  :aria-label="`Anular invitación a ${invitation.email_normalized}`"
                  @click="cancel(invitation.id)"
                >
                  Anular
                </button>
              </li>
            </ul>
          </template>
          <RouterLink class="btn" :to="{ name: 'household-invite', params: { id } }">
            Invitar a alguien
          </RouterLink>
        </template>
      </template>
    </LoadState>
  </AuthScreen>
</template>
