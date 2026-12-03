import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '@/app/App.vue'
import { routes } from '@/app/router'

async function renderAt(path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(path)
  const wrapper = mount(App, { global: { plugins: [router] } })
  await flushPromises()
  return { router, wrapper }
}

describe('rutas', () => {
  it('muestra la portada', async () => {
    const { wrapper } = await renderAt('/')
    expect(wrapper.get('h1').text()).toBe('Despensapp')
  })

  it.each(['/expenses', '/health', '/no-existe'])(
    '%s no existe y vuelve a inicio',
    async (path) => {
      const { router } = await renderAt(path)
      expect(router.currentRoute.value.name).toBe('home')
    },
  )
})
