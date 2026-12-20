import { defineStore } from 'pinia'
import { AUTH_STORAGE_KEY, loginApi, registerApi, fetchMeApi, updateProfileApi } from '../api/sigraApi'

export const ROLE_LABELS = {
  admin: 'Admin / Koordinator BPBD',
  petugas_gudang: 'Petugas Gudang',
  petugas_posko: 'Petugas Posko',
  warga_donatur: 'Warga / Donatur',
}

/** Halaman utama tiap peran setelah masuk. */
export function dashboardPathForRole(peran) {
  if (peran === 'admin') return '/admin'
  if (peran === 'petugas_gudang') return '/gudang'
  if (peran === 'petugas_posko') return '/posko'
  return '/dashboard'
}

function readStored() {
  try {
    const raw = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || 'null')
    if (raw?.token && raw?.user) return raw
  } catch {
    /* abaikan */
  }
  return { token: null, user: null }
}

export const useAuthStore = defineStore('auth', {
  state: () => readStored(),
  getters: {
    isLoggedIn: (s) => Boolean(s.token),
    roleLabel: (s) => ROLE_LABELS[s.user?.peran] || '',
    firstName: (s) => (s.user?.namaLengkap || '').replace(/^(Dr\.|Ir\.)\s*/i, '').split(' ')[0],
  },
  actions: {
    persist() {
      if (this.token) localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token: this.token, user: this.user }))
      else localStorage.removeItem(AUTH_STORAGE_KEY)
    },
    setSession({ token, user }) {
      this.token = token
      this.user = user
      this.persist()
    },
    async login(email, password) {
      this.setSession(await loginApi(email, password))
    },
    async register(payload) {
      this.setSession(await registerApi(payload))
    },
    async updateProfile(payload) {
      this.user = await updateProfileApi(payload)
      this.persist()
      return this.user
    },
    /** Sinkronkan profil dari server; sesi dihapus bila token tidak berlaku lagi. */
    async refresh() {
      if (!this.token) return
      try {
        this.user = await fetchMeApi()
        this.persist()
      } catch (err) {
        if (err?.response?.status === 401) this.logout()
      }
    },
    logout() {
      this.token = null
      this.user = null
      this.persist()
    },
  },
})
