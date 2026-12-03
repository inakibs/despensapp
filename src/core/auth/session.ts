import { readonly, ref } from 'vue'
import { authService } from './authService'

const userId = ref<string | null>(null)
let ready: Promise<void> | undefined

export const sessionUserId = readonly(userId)

export function loadSession(): Promise<void> {
  ready ??= (async () => {
    try {
      userId.value = await authService.currentUserId()
      authService.onChange((id) => (userId.value = id))
    } catch {
      // Sin configuración o sin sesión recuperable: se trata como no autenticado.
      userId.value = null
      ready = undefined
    }
  })()
  return ready
}
