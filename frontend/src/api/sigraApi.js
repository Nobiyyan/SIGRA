import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api',
  timeout: 10000,
})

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
