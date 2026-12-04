<script setup lang="ts">
import { ref, useId } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import AuthScreen from '@/app/layouts/AuthScreen.vue'
import AppNotice from '@/shared/components/AppNotice.vue'
import FormField from '@/shared/components/FormField.vue'
import LoadState from '@/shared/components/LoadState.vue'
import OfflineNotice from '@/shared/components/OfflineNotice.vue'
import { useAction } from '@/shared/composables/useAction'
import { useOnline } from '@/shared/composables/useOnline'
import {
  assignableRoles,
  canManage,
  invitationLink,
  ROLE_LABELS,
  type InviteRole,
} from '../households'
import { useHousehold } from '../useHouseholds'

const id = String(useRoute().params.id)
const { data, loading, failed, load, invite } = useHousehold(id)
const { busy, error, run } = useAction()
const online = useOnline()
const email = ref('')
const role = ref<InviteRole>('member')
const link = ref('')
const copied = ref('')
const roleId = useId()

const invitable = () =>
  assignableRoles(data.value?.household.role ?? 'viewer').filter((r) => r !== 'owner')

async function submit() {
  await run(async () => {
    const token = await invite(email.value, role.value)
    link.value = invitationLink(window.location.origin, token)
  }, 'No se pudo crear la invitación. Si has creado muchas, prueba más tarde.')
}

async function copy() {
  try {
    await navigator.clipboard.writeText(link.value)
    copied.value = 'Enlace copiado.'
  } catch {
    copied.value = 'No se pudo copiar. Selecciónalo y cópialo a mano.'
  }
}
</script>

<template>
  <AuthScreen :title="link ? 'Copia el enlace' : 'Invitar'">
    <p>
      <RouterLink class="link" :to="{ name: 'household-members', params: { id } }">
        ← Miembros
      </RouterLink>
    </p>
    <OfflineNotice v-if="!online" />
    <AppNotice v-if="error" tone="error">{{ error }}</AppNotice>
    <LoadState :loading="loading" :failed="failed" @retry="load">
      <template v-if="link">
        <p
          class="rounded-control border border-dashed border-border p-3 font-mono text-xs break-all"
        >
          {{ link }}
        </p>
        <button class="btn" type="button" @click="copy">Copiar enlace</button>
        <p v-if="copied" role="status">{{ copied }}</p>
        <AppNotice tone="info">Solo se muestra ahora. Envíaselo tú a {{ email }}.</AppNotice>
      </template>
      <form
        v-else-if="data && canManage(data.household)"
        class="grid gap-4"
        @submit.prevent="submit"
      >
        <FormField v-model="email" label="Correo de la persona" type="email" />
        <div class="grid gap-1">
          <label :for="roleId" class="text-sm font-medium">Rol</label>
          <select :id="roleId" v-model="role" class="input">
            <option v-for="option in invitable()" :key="option" :value="option">
              {{ ROLE_LABELS[option] }}
            </option>
          </select>
        </div>
        <button class="btn" :disabled="busy || !online">
          {{ busy ? 'Creando…' : 'Crear enlace' }}
        </button>
      </form>
      <AppNotice v-else tone="info">No puedes invitar en este hogar.</AppNotice>
    </LoadState>
  </AuthScreen>
</template>
