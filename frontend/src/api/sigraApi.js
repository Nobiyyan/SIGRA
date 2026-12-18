import { httpClient } from './httpClient.js'

/** Ambil pesan error dari respons API agar bisa ditampilkan ke pengguna. */
export function apiErrorMessage(err, fallback = 'Terjadi kesalahan. Coba lagi.') {
  if (err?.response?.data?.message) return err.response.data.message
  if (err?.code === 'ERR_NETWORK' || err?.code === 'ECONNABORTED') {
    return 'Tidak dapat terhubung ke server SIGRA. Pastikan backend sudah berjalan.'
  }
  return fallback
}

export async function loginApi(email, password) {
  const { data } = await httpClient.post('/auth/login', { email, password })
  return data.data
}

export async function registerApi(payload) {
  const { data } = await httpClient.post('/auth/register', payload)
  return data.data
}

export async function fetchMeApi() {
  const { data } = await httpClient.get('/auth/me')
  return data.data
}

export async function fetchHealth() {
  const { data } = await httpClient.get('/health')
  return data
}

export async function fetchSigraOverview() {
  const { data } = await httpClient.get('/overview')
  return data.data
}

export async function approveRequestApi(idPermintaan) {
  const { data } = await httpClient.post(`/requests/${encodeURIComponent(idPermintaan)}/approve`)
  return data.data
}

export async function dispatchFefoApi(idPermintaan) {
  const { data } = await httpClient.post(`/requests/${encodeURIComponent(idPermintaan)}/dispatch`)
  return data.data
}

export async function fetchMyDonationsApi() {
  const { data } = await httpClient.get('/donations/mine')
  return data.data
}

export async function createDonationApi(payload) {
  const { data } = await httpClient.post('/donations', payload)
  return data.data
}
