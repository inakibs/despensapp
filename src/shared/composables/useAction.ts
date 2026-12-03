import { ref } from 'vue'

/** Estado de una acción asíncrona. El error se muestra siempre con un texto propio. */
export function useAction() {
  const busy = ref(false)
  const error = ref('')

  async function run(action: () => Promise<void>, message: string): Promise<boolean> {
    if (busy.value) return false
    busy.value = true
    error.value = ''
    try {
      await action()
      return true
    } catch {
      error.value = message
      return false
    } finally {
      busy.value = false
    }
  }

  return { busy, error, run }
}
