import { onMounted, ref } from 'vue'
import { sessionUserId } from '@/core/auth/session'
import type { Profile, ProfileChanges } from './profile'
import { profileRepository } from './profileRepository'
import { avatarRepository } from './avatarRepository'
import { toAvatar } from './avatarImage'

function requireUser(): string {
  if (!sessionUserId.value) throw new Error('Sin sesión')
  return sessionUserId.value
}

export function useProfile() {
  const profile = ref<Profile>()
  const loading = ref(true)
  const failed = ref(false)
  const avatarUrl = ref<string>()

  async function load() {
    loading.value = true
    failed.value = false
    try {
      profile.value = await profileRepository.get(requireUser())
      await showAvatar()
    } catch {
      failed.value = true
    } finally {
      loading.value = false
    }
  }

  async function showAvatar() {
    const path = profile.value?.avatar_path
    // Sin foto o si no se puede firmar la URL, se muestran las iniciales.
    avatarUrl.value = path ? (await avatarRepository.urls([path])).get(path) : undefined
  }

  /** file null = quitar la foto. */
  async function changeAvatar(file: File | null) {
    const userId = requireUser()
    const previous = profile.value?.avatar_path
    const path = file ? await avatarRepository.upload(userId, await toAvatar(file)) : null
    profile.value = await profileRepository.update(userId, { avatar_path: path })
    // Un fallo al borrar la anterior no deshace el cambio.
    if (previous) await avatarRepository.remove(previous).catch(() => {})
    await showAvatar()
  }

  async function save(changes: ProfileChanges) {
    profile.value = await profileRepository.update(requireUser(), changes)
  }

  onMounted(load)
  return { profile, avatarUrl, loading, failed, load, save, changeAvatar }
}
