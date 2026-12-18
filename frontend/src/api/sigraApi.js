import axios from 'axios'

export const AUTH_STORAGE_KEY = 'sigra.auth'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api',
  timeout: 10000,
})

api.interceptors.request.use((config) => {
  try {
    const token = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || 'null')?.token
    if (token) config.headers.Authorization = `Bearer ${token}`
  } catch {
    /* storage rusak: abaikan */
  }
  return config
})

/** Ambil pesan error dari respons API agar bisa ditampilkan ke pengguna. */
export function apiErrorMessage(err, fallback = 'Terjadi kesalahan. Coba lagi.') {
  if (err?.response?.data?.message) return err.response.data.message
  if (err?.code === 'ERR_NETWORK' || err?.code === 'ECONNABORTED') {
    return 'Tidak dapat terhubung ke server SIGRA. Pastikan backend sudah berjalan.'
  }
  return fallback
}

export async function loginApi(email, password) {
  const { data } = await api.post('/auth/login', { email, password })
  return data.data
}

export async function registerApi(payload) {
  const { data } = await api.post('/auth/register', payload)
  return data.data
}

export async function fetchMeApi() {
  const { data } = await api.get('/auth/me')
  return data.data
}

export async function fetchHealth() {
  const { data } = await api.get('/health')
  return data
}

export async function fetchSigraOverview() {
  const { data } = await api.get('/overview')
  return data.data
}

export async function approveRequestApi(idPermintaan, idAdmin = 'USR-01') {
  const { data } = await api.post(`/requests/${encodeURIComponent(idPermintaan)}/approve`, {
    idAdmin,
  })
  return data.data
}

export async function dispatchFefoApi(idPermintaan, idPetugasGudang = 'USR-04') {
  const { data } = await api.post(`/requests/${encodeURIComponent(idPermintaan)}/dispatch`, {
    idPetugasGudang,
  })
  return data.data
}

export async function createDonationApi(payload) {
  const { data } = await api.post('/donations', payload)
  return data.data
}
