<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AuthScreen from '@/app/layouts/AuthScreen.vue'
import AppNotice from '@/shared/components/AppNotice.vue'
import ConfirmStep from '@/shared/components/ConfirmStep.vue'
import LoadState from '@/shared/components/LoadState.vue'
import OfflineNotice from '@/shared/components/OfflineNotice.vue'
import { useAction } from '@/shared/composables/useAction'
import { useOnline } from '@/shared/composables/useOnline'
import { assignableRoles, canManage, canManageMember, ROLE_LABELS, type Role } from '../households'
import { useHousehold } from '../useHouseholds'

const route = useRoute()
const router = useRouter()
const id = String(route.params.id)
const { data, loading, failed, load, setMember } = useHousehold(id)
const { busy, error, run } = useAction()
const online = useOnline()
const roleId = useId()
const role = ref<Role>('member')
const confirming = ref(false)
const member = computed(() => data.value?.members.find((m) => m.userId === route.params.userId))
const allowed = computed(
  () =>
    data.value !== undefined &&
    member.value !== undefined &&
    canManage(data.value.household) &&
    canManageMember(data.value.household.role, member.value.role),
)

watch(member, (value) => value && (role.value = value.role))

async function apply(next: Role | null) {
  const target = member.value
  if (!target) return
  const ok = await run(() => setMember(target.userId, next), 'No se pudo hacer el cambio.')
  if (ok) await router.replace({ name: 'household-members', params: { id } })
}
</script>

<template>
  <AuthScreen :title="member?.name ?? 'Miembro'">
    <p>
      <RouterLink class="link" :to="{ name: 'household-members', params: { id } }">
        ← Miembros
      </RouterLink>
    </p>
    <OfflineNotice v-if="!online" />
    <AppNotice v-if="error" tone="error">{{ error }}</AppNotice>
    <LoadState :loading="loading" :failed="failed" @retry="load">
      <AppNotice v-if="!allowed" tone="info">No puedes gestionar a esta persona.</AppNotice>
      <ConfirmStep
        v-else-if="confirming"
        :title="`¿Quitar a ${member?.name}?`"
        action="Quitar del hogar"
        :busy="busy || !online"
        @confirm="apply(null)"
        @cancel="confirming = false"
      >
        Dejará de ver el hogar. Su cuenta y sus datos personales no se borran.
      </ConfirmStep>
      <template v-else-if="data">
        <div class="grid gap-1">
          <label :for="roleId" class="text-sm font-medium">Rol</label>
          <select :id="roleId" v-model="role" class="input">
            <option
              v-for="option in assignableRoles(data.household.role)"
              :key="option"
              :value="option"
            >
              {{ ROLE_LABELS[option] }}
            </option>
          </select>
        </div>
        <button class="btn" type="button" :disabled="busy || !online" @click="apply(role)">
          Guardar rol
        </button>
        <button class="btn-ghost" type="button" @click="confirming = true">Quitar del hogar</button>
      </template>
    </LoadState>
  </AuthScreen>
</template>
