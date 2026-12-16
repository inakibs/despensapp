import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { authGuard } from './guard'
import { routes } from '.'

async function visit(path: string, userId: string | null) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.beforeEach((to) => authGuard(to, userId))
  await router.push(path)
  return router.currentRoute.value
}

describe('rutas', () => {
  it.each([
    '/',
    '/perfil',
    '/salir',
    '/espacios',
    '/mas',
    '/compra',
    '/despensa',
    '/recetas',
    '/recetas/nueva',
    '/recetas/importar',
    '/recetas/x',
    '/recetas/x/editar',
    '/menu',
    '/tareas',
    '/avisos',
    '/avisos/preferencias',
    '/mascotas',
    '/actividades',
    '/menu/preparacion',
    '/empezar',
    '/hogares/x/miembros',
  ])('%s exige sesión', async (path) => {
    const route = await visit(path, null)
    expect(route.name).toBe('login')
    expect(route.query.redirect).toBe(path)
  })

  it.each(['/entrar', '/registro', '/recuperar'])('%s no se muestra con sesión', async (path) => {
    expect((await visit(path, 'u')).name).toBe('home')
  })

  it.each(['/expenses', '/health', '/no-existe'])('%s no existe', async (path) => {
    expect((await visit(path, 'u')).name).toBe('home')
  })
})
