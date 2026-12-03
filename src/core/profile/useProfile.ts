import { onMounted, ref } from 'vue'
import { sessionUserId } from '@/core/auth/session'
import type { Profile, ProfileChanges } from './profile'
import { profileRepository } from './profileRepository'

function requireUser(): string {
  if (!sessionUserId.value) throw new Error('Sin sesión')
  return sessionUserId.value
}

export function useProfile() {
  const profile = ref<Profile>()
  const loading = ref(true)
  const failed = ref(false)

  async function load() {
    loading.value = true
    failed.value = false
    try {
      profile.value = await profileRepository.get(requireUser())
    } catch {
      failed.value = true
    } finally {
      loading.value = false
    }
  }

  async function save(changes: ProfileChanges) {
    profile.value = await profileRepository.update(requireUser(), changes)
  }

  onMounted(load)
  return { profile, loading, failed, load, save }
}
