import { httpClient } from './httpClient.js'

export async function fetchGudangDashboardApi(params = {}) {
  const { data } = await httpClient.get('/gudang/dashboard', { params })
  return data.data
}

export async function recordIncomingBatchApi(payload) {
  const { data } = await httpClient.post('/gudang/batches', payload)
  return data.data
}

export async function fetchGudangApprovedRequestsApi() {
  const { data } = await httpClient.get('/gudang/requests')
  return data.data
}

export async function fetchFefoPreviewApi(payload) {
  const { data } = await httpClient.post('/gudang/fefo-preview', payload)
  return data.data
}

export async function createDistributionApi(payload) {
  const { data } = await httpClient.post('/gudang/distributions', payload)
  return data.data
}

export async function fetchGudangDistributionsApi() {
  const { data } = await httpClient.get('/gudang/distributions')
  return data.data
}

export async function fetchSuratJalanDetailApi(noSuratJalan) {
  const { data } = await httpClient.get(`/gudang/distributions/${encodeURIComponent(noSuratJalan)}`)
  return data.data
}

export async function confirmIncomingTransferApi(noSuratJalan, payload) {
  const { data } = await httpClient.post(
    `/gudang/transfers/${encodeURIComponent(noSuratJalan)}/confirm`,
    payload
  )
  return data.data
}

export async function recordStockAdjustmentApi(payload) {
  const { data } = await httpClient.post('/gudang/adjustments', payload)
  return data.data
}
