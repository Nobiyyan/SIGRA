import { httpClient } from './httpClient.js'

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

export async function createDonationApi(payload) {
  const { data } = await httpClient.post('/donations', payload)
  return data.data
}
