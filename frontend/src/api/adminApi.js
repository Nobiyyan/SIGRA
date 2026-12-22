import { api } from './sigraApi'

const id = encodeURIComponent
const data = (promise) => promise.then((res) => res.data.data)

export const fetchAdminDashboard = () => data(api.get('/admin/dashboard'))
export const fetchPengungsi = () => data(api.get('/admin/pengungsi'))
export const fetchAuditLogs = (params = {}) => data(api.get('/admin/audit-log', { params }))

export const fetchPersetujuan = () => data(api.get('/admin/persetujuan'))
export const fetchPrioritas = () => data(api.get('/admin/prioritas'))
export const simpanPrioritas = (payload) => data(api.post('/admin/prioritas', payload))
export const setujuiPermintaan = (idPermintaan) => data(api.post(`/admin/permintaan/${id(idPermintaan)}/setujui`))
export const tolakPermintaan = (idPermintaan, alasan) =>
  data(api.post(`/admin/permintaan/${id(idPermintaan)}/tolak`, { alasan }))
export const verifikasiDonasi = (kode, payload) => data(api.post(`/admin/donasi/${id(kode)}/verifikasi`, payload))
export const tolakDonasi = (kode, alasan) => data(api.post(`/admin/donasi/${id(kode)}/tolak`, { alasan }))

/** Operasi data master. `jenis`: 'bencana' | 'gudang' | 'posko' | 'akun' */
export const fetchMaster = (jenis) => data(api.get(`/admin/${jenis}`))
export const simpanMaster = (jenis, kode, payload) =>
  data(kode ? api.put(`/admin/${jenis}/${id(kode)}`, payload) : api.post(`/admin/${jenis}`, payload))
export const setStatusMaster = (jenis, kode, isAktif) =>
  data(api.patch(`/admin/${jenis}/${id(kode)}/status`, { is_aktif: isAktif }))

/** Komoditas beserta kategori & satuan. `jenis`: 'komoditas' | 'kategori' | 'satuan' */
export const fetchKomoditas = () => data(api.get('/admin/komoditas'))
export const simpanReferensi = (jenis, kode, payload) =>
  data(kode ? api.put(`/admin/${jenis}/${id(kode)}`, payload) : api.post(`/admin/${jenis}`, payload))
export const hapusReferensi = (jenis, kode) => data(api.delete(`/admin/${jenis}/${id(kode)}`))

export const fetchPengaturan = () => data(api.get('/admin/pengaturan'))
export const simpanPengaturan = (nilai) => data(api.patch('/admin/pengaturan', { nilai }))

export const fetchTransfer = () => data(api.get('/admin/transfer'))
export const setujuiTransfer = (idPengajuan) => data(api.post(`/admin/transfer/${id(idPengajuan)}/setujui`))
export const tolakTransfer = (idPengajuan, alasan) =>
  data(api.post(`/admin/transfer/${id(idPengajuan)}/tolak`, { alasan }))

export const fetchLaporanWarga = () => data(api.get('/admin/laporan-warga'))
export const tanggapiLaporan = (idLaporan, payload) => data(api.patch(`/admin/laporan-warga/${id(idLaporan)}`, payload))
export const fetchSelisih = () => data(api.get('/admin/selisih'))
export const tindakLanjutSelisih = (idKonfirmasi, catatan) =>
  data(api.post(`/admin/selisih/${id(idKonfirmasi)}/tindak-lanjut`, { catatan }))
