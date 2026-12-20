import { api } from './sigraApi.js'

const BASE = '/warga'

// ---------- Publik ----------
export const fetchBencanaAktif = (params = {}) =>
  api.get(`${BASE}/public/bencana-aktif`, { params }).then((r) => r.data.data)

export const fetchPoskoPublik = (params = {}) =>
  api.get(`${BASE}/public/posko`, { params }).then((r) => r.data.data)

export const fetchKebutuhanMendesak = (params = {}) =>
  api.get(`${BASE}/public/kebutuhan-mendesak`, { params }).then((r) => r.data.data)

export const trackDonationApi = (kode) =>
  api.get(`${BASE}/public/donations/track/${encodeURIComponent(kode)}`).then((r) => r.data.data)

export const fetchPublicBuktiDonasiApi = (kode) =>
  api.get(`${BASE}/public/donations/${encodeURIComponent(kode)}/bukti`).then((r) => r.data.data)

export const fetchTransparansiApi = (params = {}) =>
  api.get(`${BASE}/public/transparansi`, { params }).then((r) => r.data.data)

export async function downloadTransparansiCsv(params = {}) {
  const res = await api.get(`${BASE}/public/transparansi/export`, {
    params,
    responseType: 'blob',
  })
  const url = URL.createObjectURL(res.data)
  const a = document.createElement('a')
  a.href = url
  a.download = 'transparansi-logistik-sigra.csv'
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

// ---------- Privat (warga_donatur) ----------
export const fetchWargaDashboard = () =>
  api.get(`${BASE}/dashboard`).then((r) => r.data.data)

export const fetchMyDonationsApi = (params = {}) =>
  api.get(`${BASE}/donations`, { params }).then((r) => r.data.data)

export const submitWargaDonationApi = (payload) =>
  api.post(`${BASE}/donations`, payload).then((r) => r.data.data)

export const cancelMyDonationApi = (kode) =>
  api.post(`${BASE}/donations/${encodeURIComponent(kode)}/cancel`).then((r) => r.data.data)

export const fetchMyBuktiDonasiApi = (kode) =>
  api.get(`${BASE}/donations/${encodeURIComponent(kode)}/bukti`).then((r) => r.data.data)

export const fetchMyLaporanApi = (params = {}) =>
  api.get(`${BASE}/laporan`, { params }).then((r) => r.data.data)

export const createLaporanWargaApi = (payload) =>
  api.post(`${BASE}/laporan`, payload).then((r) => r.data.data)
