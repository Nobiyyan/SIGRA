import { ref, computed } from 'vue'
import { demoLoginApi, fetchMeApi, loginApi, registerWargaApi } from '../api/authApi.js'
import { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../api/httpClient.js'

const token = ref(localStorage.getItem(TOKEN_STORAGE_KEY) || '')
const user = ref(loadStoredUser())

function loadStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function setSession(nextToken, nextUser) {
  token.value = nextToken || ''
  user.value = nextUser || null
  if (nextToken) localStorage.setItem(TOKEN_STORAGE_KEY, nextToken)
  else localStorage.removeItem(TOKEN_STORAGE_KEY)
  if (nextUser) localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser))
  else localStorage.removeItem(USER_STORAGE_KEY)
}

export function useAuthStore() {
  const isAuthenticated = computed(() => Boolean(token.value && user.value))
  const isGudang = computed(() => user.value?.peran === 'petugas_gudang')
  const isPosko = computed(() => user.value?.peran === 'petugas_posko')
  const isAdmin = computed(() => user.value?.peran === 'admin')
  const isWarga = computed(() => user.value?.peran === 'warga_donatur')

  async function login(email, password) {
    const res = await loginApi(email, password)
    setSession(res.token, res.user)
    return res.user
  }

  async function registerWarga(payload) {
    const res = await registerWargaApi(payload)
    setSession(res.token, res.user)
    return res.user
  }

  async function demoLogin(idAkun) {
    const res = await demoLoginApi(idAkun)
    setSession(res.token, res.user)
    return res.user
  }

  async function refreshSession() {
    if (!token.value) return null
    try {
      const me = await fetchMeApi()
      setSession(token.value, me)
      return me
    } catch {
      setSession('', null)
      return null
    }
  }

  function logout() {
    setSession('', null)
  }

  function defaultHomeForUser(u = user.value) {
    if (!u) return '/login'
    if (u.peran === 'admin') return '/admin'
    if (u.peran === 'petugas_gudang') return '/gudang'
    if (u.peran === 'petugas_posko') return '/posko'
    if (u.peran === 'warga_donatur') return '/warga'
    return '/peta'
  }

  return {
    token,
    user,
    isAuthenticated,
    isGudang,
    isPosko,
    isAdmin,
    isWarga,
    login,
    registerWarga,
    demoLogin,
    refreshSession,
    logout,
    defaultHomeForUser,
  }
}
