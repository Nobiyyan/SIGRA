import { api } from './sigraApi.js'

export async function fetchGudangDashboardApi(params = {}) {
  const { data } = await api.get('/gudang/dashboard', { params })
  return data.data
}

export async function recordIncomingBatchApi(payload) {
  const { data } = await api.post('/gudang/batches', payload)
  return data.data
}

export async function fetchGudangApprovedRequestsApi() {
  const { data } = await api.get('/gudang/requests')
  return data.data
}

export async function fetchFefoPreviewApi(payload) {
  const { data } = await api.post('/gudang/fefo-preview', payload)
  return data.data
}

export async function createDistributionApi(payload) {
  const { data } = await api.post('/gudang/distributions', payload)
  return data.data
}

export async function fetchGudangDistributionsApi() {
  const { data } = await api.get('/gudang/distributions')
  return data.data
}

export async function fetchSuratJalanDetailApi(noSuratJalan) {
  const { data } = await api.get(`/gudang/distributions/${encodeURIComponent(noSuratJalan)}`)
  return data.data
}

export async function confirmIncomingTransferApi(noSuratJalan, payload) {
  const { data } = await api.post(
    `/gudang/transfers/${encodeURIComponent(noSuratJalan)}/confirm`,
    payload
  )
  return data.data
}

export async function recordStockAdjustmentApi(payload) {
  const { data } = await api.post('/gudang/adjustments', payload)
  return data.data
}

export async function fetchTransferRequestsApi() {
  const { data } = await api.get('/gudang/transfer-requests')
  return data.data
}

export async function createTransferRequestApi(payload) {
  const { data } = await api.post('/gudang/transfer-requests', payload)
  return data.data
}
