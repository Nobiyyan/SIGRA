import { createRouter, createWebHistory } from 'vue-router'
import LandingPage from '../pages/LandingPage.vue'
import PetaKalimantanPage from '../pages/PetaKalimantanPage.vue'
import LoginPage from '../pages/LoginPage.vue'
import AdminDashboardPage from '../pages/AdminDashboardPage.vue'
import GudangPage from '../pages/GudangPage.vue'
import PoskoPage from '../pages/PoskoPage.vue'
import WargaDashboardPage from '../pages/WargaDashboardPage.vue'
import { useAuthStore } from '../stores/authStore.js'

const routes = [
  {
    path: '/',
    name: 'landing',
    component: LandingPage,
    meta: { guestOnly: true },
  },
  {
    path: '/peta',
    name: 'peta',
    component: PetaKalimantanPage,
  },
  {
    path: '/login',
    name: 'login',
    component: LoginPage,
    meta: { guestOnly: true },
  },
  {
    path: '/daftar',
    redirect: { path: '/login', query: { mode: 'register' } },
  },
  {
    path: '/dashboard',
    name: 'dashboard-redirect',
    redirect: () => {
      const auth = useAuthStore()
      return auth.isAuthenticated.value ? auth.defaultHomeForUser() : '/login'
    },
  },
  {
    path: '/admin',
    name: 'admin',
    component: AdminDashboardPage,
    meta: { requiresAuth: true, role: 'admin' },
  },
  {
    path: '/gudang',
    name: 'gudang',
    component: GudangPage,
    meta: { requiresAuth: true, role: 'petugas_gudang' },
  },
  {
    path: '/posko',
    name: 'posko',
    component: PoskoPage,
    meta: { requiresAuth: true, role: 'petugas_posko' },
  },
  {
    path: '/warga',
    name: 'warga',
    component: WargaDashboardPage,
    meta: { requiresAuth: true, role: 'warga_donatur' },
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
  const loggedIn = auth.isAuthenticated.value

  // Guest-only routes (Landing Page '/' and '/login'): authenticated users go straight to their Dashboard
  if (to.meta.guestOnly && loggedIn) {
    return auth.defaultHomeForUser()
  }

  // Protected role dashboards: unauthenticated users must sign in first
  if (to.meta.requiresAuth && !loggedIn) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }

  // Role isolation: if logged in as a different role, redirect to their own Dashboard
  if (to.meta.role && loggedIn && auth.user.value?.peran !== to.meta.role) {
    return auth.defaultHomeForUser()
  }

  return true
})
