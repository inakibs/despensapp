import { onMounted, ref, shallowRef } from 'vue'
import { describe } from './useAction'

/** Carga de datos de una vista, con estados de carga y error. */
export function useLoad<T>(loader: () => Promise<T>) {
  const data = shallowRef<T>()
  const loading = ref(true)
  const failed = ref(false)

  async function load() {
    loading.value = true
    failed.value = false
    try {
      data.value = await loader()
    } catch (cause) {
      if (import.meta.env.DEV) console.warn('Carga fallida', describe(cause))
      failed.value = true
    } finally {
      loading.value = false
    }
  }

  onMounted(load)
  return { data, loading, failed, load }
}
