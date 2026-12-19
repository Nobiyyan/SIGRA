import { createRouter, createWebHistory } from 'vue-router'
import LandingPage from '../pages/LandingPage.vue'
import PetaKalimantanPage from '../pages/PetaKalimantanPage.vue'
import { useAuthStore } from '../stores/auth'

function dashboardForRole(peran) {
  if (peran === 'petugas_gudang') return '/gudang'
  if (peran === 'petugas_posko') return '/posko'
  return '/dashboard'
}

const routes = [
  {
    path: '/',
    name: 'landing',
    component: LandingPage,
  },
  {
    path: '/peta',
    name: 'peta',
    component: PetaKalimantanPage,
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('../pages/LoginPage.vue'),
    meta: { guestOnly: true },
  },
  {
    path: '/daftar',
    name: 'daftar',
    component: () => import('../pages/RegisterPage.vue'),
    meta: { guestOnly: true },
  },
  {
    path: '/dashboard',
    name: 'dashboard',
    component: () => import('../pages/DashboardPage.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/gudang',
    name: 'gudang',
    component: () => import('../pages/GudangPage.vue'),
    meta: { requiresAuth: true, role: 'petugas_gudang' },
  },
  {
    path: '/posko',
    name: 'posko',
    component: () => import('../pages/PoskoPage.vue'),
    meta: { requiresAuth: true, role: 'petugas_posko' },
  },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 }
  },
})

router.beforeEach((to) => {
  const auth = useAuthStore()
  if (to.meta.requiresAuth && !auth.isLoggedIn) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (to.meta.guestOnly && auth.isLoggedIn) {
    return dashboardForRole(auth.user?.peran)
  }
  // Redirect petugas_gudang & petugas_posko from generic /dashboard to their dedicated dashboard
  if (to.path === '/dashboard' && auth.isLoggedIn) {
    const target = dashboardForRole(auth.user?.peran)
    if (target !== '/dashboard') return target
  }
  // Role guard for /gudang and /posko
  if (to.meta.role && auth.isLoggedIn && auth.user?.peran !== to.meta.role) {
    return dashboardForRole(auth.user?.peran)
  }
})
