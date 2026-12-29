import { ref } from 'vue'

/** Solo identificadores del error: el mensaje podría incluir datos del usuario. */
export function describe(cause: unknown) {
  const { name, code, status } = (cause ?? {}) as Record<string, unknown>
  return { name, code, status }
}

/** Estado de una acción asíncrona. El error se muestra siempre con un texto propio. */
export function useAction() {
  const busy = ref(false)
  const error = ref('')

  async function run(
    action: () => Promise<void>,
    message: string | ((cause: unknown) => string),
  ): Promise<boolean> {
    if (busy.value) return false
    busy.value = true
    error.value = ''
    try {
      await action()
      return true
    } catch (cause) {
      if (import.meta.env.DEV) console.warn('Acción fallida', describe(cause))
      error.value = typeof message === 'function' ? message(cause) : message
      return false
    } finally {
      busy.value = false
    }
  }

  return { busy, error, run }
}
