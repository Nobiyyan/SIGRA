import axios from 'axios'

export const TOKEN_STORAGE_KEY = 'sigra_jwt_token'
export const USER_STORAGE_KEY = 'sigra_auth_user'

export const httpClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api',
  timeout: 12000,
})

httpClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export function extractApiError(err, fallback = 'Terjadi kesalahan pada server') {
  return err?.response?.data?.message || err?.message || fallback
}
