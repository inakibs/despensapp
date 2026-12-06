<script setup lang="ts">
import { ref, useId, watch } from 'vue'
import { RouterLink } from 'vue-router'
import AppNotice from '@/shared/components/AppNotice.vue'
import FormField from '@/shared/components/FormField.vue'
import OfflineNotice from '@/shared/components/OfflineNotice.vue'
import { useAction } from '@/shared/composables/useAction'
import { useOnline } from '@/shared/composables/useOnline'
import UserAvatar from '@/shared/components/UserAvatar.vue'
import { imageProblem } from '../avatarImage'
import { useProfile } from '../useProfile'

const { profile, avatarUrl, loading, failed, load, save, changeAvatar } = useProfile()
const photo = useAction()
const fileId = useId()
const rejected = ref<string | null>(null)
const { busy, error, run } = useAction()
const online = useOnline()
const name = ref('')
const timezone = ref('')
const saved = ref(false)
const timezoneId = useId()
const zones = Intl.supportedValuesOf('timeZone')

async function pick(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  rejected.value = imageProblem(file)
  if (!rejected.value) await upload(file)
}

const upload = (file: File | null) =>
  photo.run(() => changeAvatar(file), 'No se pudo guardar la foto. Inténtalo de nuevo.')

// Cambiar la foto no debe pisar lo que se esté editando en el formulario.
const stop = watch(profile, (value) => {
  if (!value) return
  stop()
  name.value = value.display_name ?? ''
  timezone.value = value.timezone
})

async function submit() {
  saved.value = false
  saved.value = await run(async () => {
    const trimmed = name.value.trim()
    if (!trimmed) throw new Error('Nombre vacío')
    await save({ display_name: trimmed, timezone: timezone.value })
  }, 'No se han guardado los cambios. Revisa el nombre e inténtalo de nuevo.')
}
</script>

<template>
  <main class="screen">
    <h1 class="text-2xl font-semibold">Perfil</h1>
    <OfflineNotice v-if="!online" />
    <p v-if="loading" role="status" class="text-muted">Cargando tu perfil…</p>
    <template v-else-if="failed">
      <AppNotice tone="error">No se pudo cargar tu perfil.</AppNotice>
      <button class="btn-ghost" type="button" @click="load">Reintentar</button>
    </template>
    <template v-else>
      <AppNotice v-if="saved" tone="info">Cambios guardados.</AppNotice>
      <AppNotice v-if="error" tone="error">{{ error }}</AppNotice>
      <UserAvatar :name="profile?.display_name ?? null" :url="avatarUrl" />
      <AppNotice v-if="rejected || photo.error.value" tone="error">
        {{ rejected || photo.error.value }}
      </AppNotice>
      <div class="grid gap-1">
        <label :for="fileId" class="text-sm font-medium">
          {{ photo.busy.value ? 'Subiendo…' : 'Elegir foto' }}
        </label>
        <input
          :id="fileId"
          class="input"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          :disabled="photo.busy.value || !online"
          @change="pick"
        />
        <p class="text-sm text-muted">La ven las personas con las que compartes un hogar.</p>
      </div>
      <button
        v-if="profile?.avatar_path"
        class="btn-ghost"
        type="button"
        :disabled="photo.busy.value || !online"
        @click="upload(null)"
      >
        Quitar foto
      </button>
      <form class="grid gap-4" @submit.prevent="submit">
        <FormField v-model="name" label="Nombre visible" autocomplete="name" />
        <div class="grid gap-1">
          <label :for="timezoneId" class="text-sm font-medium">Zona horaria</label>
          <select :id="timezoneId" v-model="timezone" class="input">
            <option v-if="!zones.includes(timezone)" :value="timezone">{{ timezone }}</option>
            <option v-for="zone in zones" :key="zone" :value="zone">{{ zone }}</option>
          </select>
        </div>
        <button class="btn" :disabled="busy || !online">
          {{ busy ? 'Guardando…' : 'Guardar cambios' }}
        </button>
      </form>
    </template>
    <RouterLink class="btn-ghost" :to="{ name: 'new-password' }">Cambiar contraseña</RouterLink>
    <RouterLink class="btn-ghost" :to="{ name: 'logout' }">Cerrar sesión</RouterLink>
  </main>
</template>
