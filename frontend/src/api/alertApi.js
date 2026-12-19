import { api } from './sigraApi.js'

export async function fetchGudangAlertsApi(params = {}) {
  const { data } = await api.get('/gudang/alerts', { params })
  return data.data
}

export async function fetchAdminStockAlertsApi(params = {}) {
  const { data } = await api.get('/admin/stock-alerts', { params })
  return data.data
}

export async function updateCommodityThresholdApi(idKomoditas, ambangMenipis) {
  const { data } = await api.patch(`/admin/commodities/${encodeURIComponent(idKomoditas)}/threshold`, {
    ambang_menipis: Number(ambangMenipis),
  })
  return data.data
}

export async function updateNearExpirySettingApi(days) {
  const { data } = await api.patch('/admin/settings/near-expiry', {
    ambang_hampir_kedaluwarsa_hari: Number(days),
  })
  return data.data
}

export async function fetchMyNotificationsApi(params = {}) {
  const { data } = await api.get('/notifications', { params })
  return data.data
}

export async function markNotificationReadApi(idNotifikasi) {
  const { data } = await api.patch(`/notifications/${encodeURIComponent(idNotifikasi)}/read`)
  return data.data
}

export async function markAllNotificationsReadApi(jenis = null) {
  const { data } = await api.patch('/notifications/read-all', jenis ? { jenis } : {})
  return data.data
}
