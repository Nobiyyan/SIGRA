import { createRouter, createWebHistory } from 'vue-router'
import LandingPage from '../pages/LandingPage.vue'
import PetaKalimantanPage from '../pages/PetaKalimantanPage.vue'
import { dashboardPathForRole, useAuthStore } from '../stores/auth'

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
  {
    path: '/admin',
    component: () => import('../pages/admin/AdminLayout.vue'),
    meta: { requiresAuth: true, role: 'admin' },
    children: [
      { path: '', name: 'admin', component: () => import('../pages/admin/RingkasanPage.vue') },
      { path: 'persetujuan', component: () => import('../pages/admin/PersetujuanPage.vue') },
      { path: 'peringatan', component: () => import('../pages/admin/PeringatanPage.vue') },
      { path: 'lokasi', component: () => import('../pages/admin/LokasiPage.vue') },
      { path: 'akun', component: () => import('../pages/admin/AkunPage.vue') },
      { path: 'bencana', component: () => import('../pages/admin/BencanaPage.vue') },
      { path: 'pengungsi', component: () => import('../pages/admin/PengungsiPage.vue') },
    ],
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
  const loggedIn = auth.isAuthenticated.value

  // Guest-only routes (Landing Page '/' and '/login'): authenticated users go straight to their Dashboard
  if (to.meta.guestOnly && loggedIn) {
    return auth.defaultHomeForUser()
  }
  if (to.meta.guestOnly && auth.isLoggedIn) {
    return dashboardPathForRole(auth.user?.peran)
  }
  // /dashboard hanya untuk warga; peran lain diarahkan ke halamannya sendiri
  if (to.path === '/dashboard' && auth.isLoggedIn) {
    const target = dashboardPathForRole(auth.user?.peran)
    if (target !== '/dashboard') return target
  }
  // Role guard for /admin, /gudang and /posko
  if (to.meta.role && auth.isLoggedIn && auth.user?.peran !== to.meta.role) {
    return dashboardPathForRole(auth.user?.peran)
  }

  // Role isolation: if logged in as a different role, redirect to their own Dashboard
  if (to.meta.role && loggedIn && auth.user.value?.peran !== to.meta.role) {
    return auth.defaultHomeForUser()
  }

  return true
})
