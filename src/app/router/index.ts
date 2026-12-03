import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { loadSession, sessionUserId } from '@/core/auth/session'
import { authGuard } from './guard'

const guest = { guestOnly: true }
const auth = { requiresAuth: true }

export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', meta: auth, component: () => import('@/app/HomeView.vue') },
  {
    path: '/registro',
    name: 'register',
    meta: guest,
    component: () => import('@/core/auth/views/RegisterView.vue'),
  },
  {
    path: '/entrar',
    name: 'login',
    meta: guest,
    component: () => import('@/core/auth/views/LoginView.vue'),
  },
  {
    path: '/recuperar',
    name: 'recover',
    meta: guest,
    component: () => import('@/core/auth/views/RecoverView.vue'),
  },
  // Sin guard: se llega desde un correo y la vista explica si el enlace no sirve.
  {
    path: '/nueva-contrasena',
    name: 'new-password',
    component: () => import('@/core/auth/views/NewPasswordView.vue'),
  },
  {
    path: '/bienvenida',
    name: 'welcome',
    component: () => import('@/core/auth/views/WelcomeView.vue'),
  },
  {
    path: '/perfil',
    name: 'profile',
    meta: auth,
    component: () => import('@/core/profile/views/ProfileView.vue'),
  },
  {
    path: '/salir',
    name: 'logout',
    meta: auth,
    component: () => import('@/core/auth/views/LogoutView.vue'),
  },
  { path: '/:pathMatch(.*)*', redirect: { name: 'home' } },
]

export const router = createRouter({ history: createWebHistory(), routes })

router.beforeEach(async (to) => {
  await loadSession()
  return authGuard(to, sessionUserId.value)
})
