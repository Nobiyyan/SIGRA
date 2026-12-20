import { createRouter, createWebHistory } from 'vue-router'
import LandingPage from '../pages/LandingPage.vue'
import PetaKalimantanPage from '../pages/PetaKalimantanPage.vue'
import { dashboardPathForRole, useAuthStore } from '../stores/auth'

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
  if (to.meta.requiresAuth && !auth.isLoggedIn) {
    return { name: 'login', query: { redirect: to.fullPath } }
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
})
