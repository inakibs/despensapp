import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { loadSession, sessionUserId } from '@/core/auth/session'
import { authGuard } from './guard'

const guest = { guestOnly: true }
const auth = { requiresAuth: true }
const shell = { requiresAuth: true, shell: true }

export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', meta: shell, component: () => import('@/app/HomeView.vue') },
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
    meta: shell,
    component: () => import('@/core/profile/views/ProfileView.vue'),
  },
  { path: '/compra', name: 'shopping', meta: shell, component: () => import('@/app/HomeView.vue') },
  {
    path: '/despensa',
    name: 'pantry',
    meta: shell,
    component: () => import('@/modules/pantry/PantryView.vue'),
  },
  {
    path: '/recetas',
    name: 'recipes',
    meta: shell,
    component: () => import('@/modules/recipes/RecipeRoute.vue'),
  },
  {
    path: '/recetas/nueva',
    name: 'recipe-new',
    meta: shell,
    component: () => import('@/modules/recipes/RecipeRoute.vue'),
  },
  {
    path: '/recetas/moderacion',
    name: 'recipe-moderation',
    meta: shell,
    component: () => import('@/modules/recipes/RecipeRoute.vue'),
  },
  {
    path: '/recetas/importar',
    name: 'recipe-import',
    meta: shell,
    component: () => import('@/modules/recipes/RecipeRoute.vue'),
  },
  {
    path: '/recetas/:id',
    name: 'recipe',
    meta: shell,
    component: () => import('@/modules/recipes/RecipeRoute.vue'),
  },
  {
    path: '/recetas/:id/editar',
    name: 'recipe-edit',
    meta: shell,
    component: () => import('@/modules/recipes/RecipeRoute.vue'),
  },
  {
    path: '/actividades',
    name: 'activities',
    meta: shell,
    component: () => import('@/modules/activities/ActivitiesRoute.vue'),
  },
  {
    path: '/mascotas',
    name: 'pets',
    meta: shell,
    component: () => import('@/modules/pets/PetsRoute.vue'),
  },
  {
    path: '/avisos',
    name: 'notifications',
    meta: shell,
    component: () => import('@/modules/notifications/NotificationsRoute.vue'),
  },
  {
    path: '/avisos/preferencias',
    name: 'notification-prefs',
    meta: shell,
    component: () => import('@/modules/notifications/PreferencesView.vue'),
  },
  {
    path: '/tareas',
    name: 'tasks',
    meta: shell,
    component: () => import('@/modules/tasks/TasksRoute.vue'),
  },
  {
    path: '/menu/preparacion',
    name: 'batch',
    meta: shell,
    component: () => import('@/modules/planning/PlanningRoute.vue'),
  },
  {
    path: '/menu',
    name: 'planning',
    meta: shell,
    component: () => import('@/modules/planning/PlanningRoute.vue'),
  },
  { path: '/mas', name: 'more', meta: shell, component: () => import('@/app/MoreView.vue') },
  {
    path: '/salir',
    name: 'logout',
    meta: auth,
    component: () => import('@/core/auth/views/LogoutView.vue'),
  },
  {
    path: '/empezar',
    name: 'start',
    meta: auth,
    component: () => import('@/core/households/views/StartView.vue'),
  },
  {
    path: '/espacios',
    name: 'spaces',
    meta: shell,
    component: () => import('@/core/households/views/SpacesView.vue'),
  },
  {
    path: '/hogares/nuevo',
    name: 'household-new',
    meta: auth,
    component: () => import('@/core/households/views/CreateView.vue'),
  },
  {
    path: '/hogares/unirse',
    name: 'household-join',
    meta: auth,
    component: () => import('@/core/households/views/JoinView.vue'),
  },
  {
    path: '/hogares/:id/miembros',
    name: 'household-members',
    meta: shell,
    component: () => import('@/core/households/views/MembersView.vue'),
  },
  {
    path: '/hogares/:id/miembros/:userId',
    name: 'household-member',
    meta: shell,
    component: () => import('@/core/households/views/MemberView.vue'),
  },
  {
    path: '/hogares/:id/invitar',
    name: 'household-invite',
    meta: shell,
    component: () => import('@/core/households/views/InviteView.vue'),
  },
  {
    path: '/hogares/:id/ajustes',
    name: 'household-settings',
    meta: shell,
    component: () => import('@/core/households/views/SettingsView.vue'),
  },
  // Sin guard: sin sesión la vista explica que hay que entrar.
  {
    path: '/invitacion',
    name: 'invitation',
    component: () => import('@/core/households/views/InvitationView.vue'),
  },
  { path: '/:pathMatch(.*)*', redirect: { name: 'home' } },
]

export const router = createRouter({ history: createWebHistory(), routes })

router.beforeEach(async (to) => {
  await loadSession()
  return authGuard(to, sessionUserId.value)
})
