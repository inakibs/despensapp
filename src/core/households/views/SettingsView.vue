<script setup lang="ts">
import { ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AuthScreen from '@/app/layouts/AuthScreen.vue'
import AppNotice from '@/shared/components/AppNotice.vue'
import ConfirmStep from '@/shared/components/ConfirmStep.vue'
import FormField from '@/shared/components/FormField.vue'
import LoadState from '@/shared/components/LoadState.vue'
import OfflineNotice from '@/shared/components/OfflineNotice.vue'
import { useAction } from '@/shared/composables/useAction'
import { useOnline } from '@/shared/composables/useOnline'
import { canManage } from '../households'
import { useHousehold } from '../useHouseholds'

const id = String(useRoute().params.id)
const router = useRouter()
const { data, loading, failed, load, rename, setStatus, leave } = useHousehold(id)
const { busy, error, run } = useAction()
const online = useOnline()
const name = ref('')
const saved = ref(false)
const step = ref<'form' | 'leave' | 'archive'>('form')

watch(data, (value) => (name.value = value?.household.name ?? ''))

async function save() {
  saved.value = false
  saved.value = await run(() => rename(name.value.trim()), 'No se pudo guardar el nombre.')
  if (saved.value) await load()
}

async function confirmLeave() {
  if (await run(leave, 'No se pudo salir del hogar.')) await router.replace({ name: 'home' })
}

async function changeStatus(status: 'active' | 'archived') {
  if (await run(() => setStatus(status), 'No se pudo cambiar el estado del hogar.')) {
    step.value = 'form'
    await load()
  }
}
</script>

<template>
  <AuthScreen title="Ajustes del hogar">
    <p><RouterLink class="link" :to="{ name: 'home' }">← Inicio</RouterLink></p>
    <OfflineNotice v-if="!online" />
    <AppNotice v-if="error" tone="error">{{ error }}</AppNotice>
    <AppNotice v-if="saved" tone="info">Nombre guardado.</AppNotice>
    <LoadState :loading="loading" :failed="failed" @retry="load">
      <template v-if="data">
        <p class="context justify-self-start context-home">Hogar · {{ data.household.name }}</p>

        <template v-if="step === 'leave' && data.soleOwner">
          <AppNotice tone="error">Eres la única persona propietaria.</AppNotice>
          <p>Nombra a otra persona propietaria antes de salir, o archiva el hogar.</p>
          <RouterLink class="btn" :to="{ name: 'household-members', params: { id } }">
            Elegir propietario
          </RouterLink>
          <button class="btn-ghost" type="button" @click="step = 'form'">Cancelar</button>
        </template>
        <ConfirmStep
          v-else-if="step === 'leave'"
          :title="`¿Salir de ${data.household.name}?`"
          action="Salir del hogar"
          :busy="busy || !online"
          @confirm="confirmLeave"
          @cancel="step = 'form'"
        >
          Perderás el acceso. Tu espacio personal no cambia.
        </ConfirmStep>
        <ConfirmStep
          v-else-if="step === 'archive'"
          :title="`¿Archivar ${data.household.name}?`"
          action="Archivar hogar"
          :busy="busy || !online"
          @confirm="changeStatus('archived')"
          @cancel="step = 'form'"
        >
          Quedará en solo lectura para todos. Un propietario podrá reactivarlo.
        </ConfirmStep>

        <template v-else>
          <form v-if="canManage(data.household)" class="grid gap-4" @submit.prevent="save">
            <FormField v-model="name" label="Nombre del hogar" />
            <button class="btn" :disabled="busy || !online">Guardar nombre</button>
          </form>
          <button class="btn-ghost" type="button" @click="step = 'leave'">Salir del hogar</button>
          <template v-if="data.household.role === 'owner'">
            <button
              v-if="data.household.status === 'active'"
              class="btn-ghost"
              type="button"
              @click="step = 'archive'"
            >
              Archivar hogar
            </button>
            <button
              v-else
              class="btn-ghost"
              type="button"
              :disabled="busy || !online"
              @click="changeStatus('active')"
            >
              Reactivar hogar
            </button>
          </template>
        </template>
      </template>
    </LoadState>
  </AuthScreen>
</template>
