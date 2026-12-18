import { httpClient } from './httpClient.js'

export async function fetchPoskoDashboardApi() {
  const { data } = await httpClient.get('/posko/dashboard')
  return data.data
}

export async function createPoskoRequestApi(payload) {
  const { data } = await httpClient.post('/posko/requests', payload)
  return data.data
}

export async function updatePoskoRequestApi(idPermintaan, payload) {
  const { data } = await httpClient.put(`/posko/requests/${encodeURIComponent(idPermintaan)}`, payload)
  return data.data
}

export async function cancelPoskoRequestApi(idPermintaan) {
  const { data } = await httpClient.post(`/posko/requests/${encodeURIComponent(idPermintaan)}/cancel`)
  return data.data
}

export async function confirmPoskoDeliveryApi(noSuratJalan, payload) {
  const { data } = await httpClient.post(
    `/posko/distributions/${encodeURIComponent(noSuratJalan)}/confirm`,
    payload
  )
  return data.data
}

export async function recordRefugeeUpdateApi(payload) {
  const { data } = await httpClient.post('/posko/refugees', payload)
  return data.data
}
