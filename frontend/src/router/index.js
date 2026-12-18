import { createRouter, createWebHistory } from 'vue-router'
import LandingPage from '../pages/LandingPage.vue'
import PetaKalimantanPage from '../pages/PetaKalimantanPage.vue'
import LoginPage from '../pages/LoginPage.vue'
import GudangPage from '../pages/GudangPage.vue'
import PoskoPage from '../pages/PoskoPage.vue'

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
    component: LoginPage,
  },
  {
    path: '/daftar',
    redirect: { path: '/login', query: { mode: 'register' } },
  },
  {
    path: '/gudang',
    name: 'gudang',
    component: GudangPage,
  },
  {
    path: '/posko',
    name: 'posko',
    component: PoskoPage,
  },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 }
  },
})
