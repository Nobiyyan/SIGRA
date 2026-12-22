<script setup>
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  AlertTriangle,
  ArrowLeftRight,
  Boxes,
  CheckCircle2,
  Clock,
  FileText,
  LayoutDashboard,
  PackagePlus,
  Printer,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Truck,
  X,
} from 'lucide-vue-next'
import {
  confirmIncomingTransferApi,
  createDistributionApi,
  createTransferRequestApi,
  fetchTransferRequestsApi,
  fetchFefoPreviewApi,
  fetchGudangApprovedRequestsApi,
  fetchGudangDashboardApi,
  fetchGudangDistributionsApi,
  recordIncomingBatchApi,
  recordStockAdjustmentApi,
} from '../api/gudangApi.js'
import AppShell from '../components/ui/AppShell.vue'
import DashboardMapHighlight from '../components/DashboardMapHighlight.vue'
import { fetchSigraOverview, apiErrorMessage } from '../api/sigraApi.js'
import { useAuthStore } from '../stores/auth'

const router = useRouter()
const auth = useAuthStore()
const isGudang = computed(() => auth.user?.peran === 'petugas_gudang')
const isPosko = computed(() => auth.user?.peran === 'petugas_posko')

const activeTab = ref('dashboard') // 'dashboard' | 'incoming' | 'distribution' | 'shipments' | 'disposal'
const submitting = ref(false)
const toast = ref({ type: 'ok', text: '' })
const mapLocations = ref([])
const mapRoutes = ref([])

// Klik peringatan menyaring tabel batch ke barang tersebut.
const tabelBatch = ref(null)
function sorotBatch(status, cari) {
  batchStatus.value = status
  batchSearch.value = cari
  batchCategory.value = 'semua'
  tabelBatch.value?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

// Live warehouse state
const dashboard = ref(null)
const approvedRequests = ref([])
const distributions = ref({ outgoing: [], incomingTransfers: [] })

// Search / filter / sort for batches
const batchSearch = ref('')
const batchCategory = ref('semua')
const batchStatus = ref('semua')
const batchSortBy = ref('fefo')
const batchSortDir = ref('asc')

// Tab 2: Incoming Stock Form
const todayStr = new Date().toISOString().slice(0, 10)
const incomingForm = ref({
  asal_stok: 'pengadaan',
  kode_donasi: '',
  id_komoditas: '',
  jumlah: 100,
  tgl_masuk: todayStr,
  tgl_kedaluwarsa: '',
})

// Tab 3: Distribution Modal (FEFO/FIFO + Manual Override)
const distModal = ref({
  open: false,
  mode: 'permintaan_posko', // 'permintaan_posko' | 'transfer_gudang'
  req: null,
  pengajuan: null,
  id_gudang_tujuan: '',
  id_komoditas: '',
  jumlah: 1,
  maxAllowed: 999999,
  fefoLoading: false,
  fefoData: null,
  manualOverride: false,
  manualMap: {},
  alasan_override: '',
})

// Pengajuan transfer antar gudang (menunggu persetujuan admin)
const transferRequests = ref([])
const ajuanModal = ref({ open: false, id_gudang_tujuan: '', id_komoditas: '', jumlah: 50, alasan: '' })
const ajuanKomoditas = computed(() =>
  (dashboard.value?.commoditySummary || []).find((c) => c.id_komoditas === ajuanModal.value.id_komoditas) || null
)
const STATUS_TRANSFER = {
  menunggu: ['Menunggu admin', 'bg-[#fef3c7] text-[#92400e]'],
  disetujui: ['Disetujui, siap kirim', 'bg-[#c6f35c] text-[#10291a]'],
  ditolak: ['Ditolak', 'bg-[#fbe9e6] text-[#b3261a]'],
  dikirim: ['Sudah dikirim', 'bg-[#e7ebe8] text-[#2c4434]'],
}

// Tab 4: Printable Surat Jalan Modal & Transfer Confirm Modal
const suratJalanModal = ref(null)
const transferConfirmModal = ref({
  open: false,
  shipment: null,
  jumlah_baik: 0,
  jumlah_rusak: 0,
  catatan_kondisi: '',
})

// Tab 5: Disposal / Koreksi Form
const adjustForm = ref({
  id_batch: '',
  jenis_penyesuaian: 'disposal',
  jumlah: 1,
  alasan: '',
})

const selectedIncomingCommodity = computed(() =>
  (dashboard.value?.commodities || []).find((c) => c.id_komoditas === incomingForm.value.id_komoditas) || null
)

const categoriesList = computed(() => {
  const set = new Set((dashboard.value?.commodities || []).map((c) => c.nama_kategori))
  return ['semua', ...Array.from(set)]
})

const filteredBatches = computed(() => {
  let list = dashboard.value?.batches || []
  if (batchSearch.value.trim()) {
    const q = batchSearch.value.trim().toLowerCase()
    list = list.filter(
      (b) =>
        b.id_batch.toLowerCase().includes(q) ||
        b.nama_komoditas.toLowerCase().includes(q) ||
        b.nama_kategori.toLowerCase().includes(q) ||
        String(b.kode_donasi || '').toLowerCase().includes(q)
    )
  }
  if (batchCategory.value !== 'semua') {
    list = list.filter((b) => b.nama_kategori === batchCategory.value)
  }
  if (batchStatus.value !== 'semua') {
    if (batchStatus.value === 'hampir_kedaluwarsa') list = list.filter((b) => b.is_near_expiry)
    else if (batchStatus.value === 'menipis') list = list.filter((b) => b.is_low_stock)
    else list = list.filter((b) => b.status === batchStatus.value)
  }

  const dir = batchSortDir.value === 'desc' ? -1 : 1
  if (batchSortBy.value === 'stok') {
    return [...list].sort((a, b) => (a.jumlah_sisa - b.jumlah_sisa) * dir)
  }
  if (batchSortBy.value === 'nama') {
    return [...list].sort((a, b) => a.nama_komoditas.localeCompare(b.nama_komoditas) * dir)
  }
  if (batchSortBy.value === 'tgl_masuk') {
    return [...list].sort((a, b) => a.tgl_masuk.localeCompare(b.tgl_masuk) * dir)
  }
  return list
})

const disposableBatches = computed(() =>
  (dashboard.value?.batches || []).filter((b) => b.jumlah_sisa > 0)
)

const selectedAdjustBatch = computed(() =>
  disposableBatches.value.find((b) => b.id_batch === adjustForm.value.id_batch) || null
)

const manualAllocTotal = computed(() =>
  Object.values(distModal.value.manualMap).reduce((s, v) => s + (Number(v) || 0), 0)
)

function notifyToast(text, type = 'ok') {
  toast.value = { type, text }
  setTimeout(() => {
    if (toast.value.text === text) toast.value = { type: 'ok', text: '' }
  }, 4200)
}

async function loadAll() {
  if (!isGudang.value) return
  try {
    const [dash, reqs, dists, overview, transfers] = await Promise.all([
      fetchGudangDashboardApi(),
      fetchGudangApprovedRequestsApi(),
      fetchGudangDistributionsApi(),
      fetchSigraOverview().catch(() => ({ locations: [], routes: [] })),
      fetchTransferRequestsApi().catch(() => []),
    ])
    dashboard.value = dash
    approvedRequests.value = reqs
    distributions.value = dists
    transferRequests.value = transfers
    mapLocations.value = overview.locations || []
    mapRoutes.value = overview.routes || []

    if (!incomingForm.value.id_komoditas && dash.commodities?.length > 0) {
      incomingForm.value.id_komoditas = dash.commodities[0].id_komoditas
    }
    if (!adjustForm.value.id_batch && dash.alerts?.expiredPendingDisposal?.length > 0) {
      const firstExp = dash.alerts.expiredPendingDisposal[0]
      adjustForm.value.id_batch = firstExp.id_batch
      adjustForm.value.jumlah = firstExp.jumlah_sisa
      adjustForm.value.jenis_penyesuaian = 'disposal'
    }
  } catch (err) {
    notifyToast(apiErrorMessage(err, 'Gagal memuat data gudang'), 'err')
  }
}

// Segarkan data setiap pindah menu, karena peran lain bekerja bersamaan.
watch(activeTab, loadAll)

// Auto-fill incoming form when selecting a verified donation
watch(
  () => incomingForm.value.kode_donasi,
  (code) => {
    if (incomingForm.value.asal_stok !== 'donasi' || !code) return
    const don = (dashboard.value?.verifiedDonations || []).find((d) => d.kode_donasi === code)
    if (don) {
      incomingForm.value.id_komoditas = don.id_komoditas
      incomingForm.value.jumlah = Number(don.jumlah)
      incomingForm.value.tgl_kedaluwarsa = don.perkiraan_kedaluwarsa || ''
    }
  }
)

watch(
  () => incomingForm.value.asal_stok,
  (src) => {
    if (src === 'pengadaan') incomingForm.value.kode_donasi = ''
  }
)

async function submitIncomingBatch() {
  const comm = selectedIncomingCommodity.value
  const sisaCap = dashboard.value?.gudang?.kapasitas_tersisa ?? 0
  if (Number(incomingForm.value.jumlah) > sisaCap) {
    notifyToast(`Jumlah melebihi sisa kapasitas gudang (${sisaCap} unit).`, 'err')
    return
  }
  if (comm && Number(comm.punya_kedaluwarsa) === 1) {
    if (!incomingForm.value.tgl_kedaluwarsa) {
      notifyToast(`Tanggal kedaluwarsa wajib diisi untuk ${comm.nama_komoditas}.`, 'err')
      return
    }
    if (incomingForm.value.tgl_kedaluwarsa < incomingForm.value.tgl_masuk) {
      notifyToast('Tanggal kedaluwarsa tidak boleh lebih awal dari tanggal masuk.', 'err')
      return
    }
    if (incomingForm.value.tgl_kedaluwarsa < todayStr) {
      notifyToast('Barang yang sudah kedaluwarsa tidak boleh dicatat masuk.', 'err')
      return
    }
  }

  submitting.value = true
  try {
    const res = await recordIncomingBatchApi({
      id_komoditas: incomingForm.value.id_komoditas,
      jumlah: Number(incomingForm.value.jumlah),
      tgl_masuk: incomingForm.value.tgl_masuk,
      tgl_kedaluwarsa:
        comm && Number(comm.punya_kedaluwarsa) === 1 ? incomingForm.value.tgl_kedaluwarsa : null,
      asal_stok: incomingForm.value.asal_stok,
      kode_donasi: incomingForm.value.asal_stok === 'donasi' ? incomingForm.value.kode_donasi : null,
    })
    notifyToast(
      `Batch ${res.id_batch} berhasil dicatat masuk${res.kode_donasi ? ` (donasi ${res.kode_donasi} -> masuk gudang)` : ''} · Audit ${res.audit_id}`
    )
    incomingForm.value.kode_donasi = ''
    incomingForm.value.jumlah = 100
    incomingForm.value.tgl_kedaluwarsa = ''
    await loadAll()
    activeTab.value = 'dashboard'
  } catch (err) {
    notifyToast(apiErrorMessage(err, 'Gagal mencatat stok masuk'), 'err')
  } finally {
    submitting.value = false
  }
}

async function refreshFefoPreview() {
  const idKom = distModal.value.id_komoditas
  const qty = Number(distModal.value.jumlah)
  if (!idKom || !qty || qty <= 0) {
    distModal.value.fefoData = null
    return
  }
  distModal.value.fefoLoading = true
  try {
    const preview = await fetchFefoPreviewApi({ id_komoditas: idKom, jumlah: qty })
    distModal.value.fefoData = preview
    const nextMap = {}
    for (const b of preview.availableBatches) nextMap[b.id_batch] = 0
    for (const a of preview.allocations) nextMap[a.id_batch] = a.jumlah_dikirim
    distModal.value.manualMap = nextMap
  } catch (err) {
    distModal.value.fefoData = null
    notifyToast(apiErrorMessage(err, 'Gagal menghitung saran urutan stok'), 'err')
  } finally {
    distModal.value.fefoLoading = false
  }
}

async function openPoskoDistModal(req) {
  const maxSend = Math.min(req.sisa_diminta, req.stok_gudang_sendiri)
  distModal.value = {
    open: true,
    mode: 'permintaan_posko',
    req,
    pengajuan: null,
    id_gudang_tujuan: '',
    id_komoditas: req.id_komoditas,
    jumlah: Math.max(1, maxSend),
    maxAllowed: req.sisa_diminta,
    fefoLoading: false,
    fefoData: null,
    manualOverride: false,
    manualMap: {},
    alasan_override: '',
  }
  await refreshFefoPreview()
}

// Transfer antar gudang (BR-30): ajukan dulu ke admin, kirim setelah disetujui.
function openAjuanTransfer() {
  ajuanModal.value = {
    open: true,
    id_gudang_tujuan: dashboard.value?.otherWarehouses?.[0]?.id_gudang || '',
    id_komoditas: dashboard.value?.commoditySummary?.[0]?.id_komoditas || '',
    jumlah: 50,
    alasan: '',
  }
}

async function submitAjuanTransfer() {
  const m = ajuanModal.value
  if (!m.alasan || m.alasan.trim().length < 5) {
    notifyToast('Alasan transfer wajib diisi minimal 5 karakter.', 'err')
    return
  }
  submitting.value = true
  try {
    const res = await createTransferRequestApi({
      id_gudang_tujuan: m.id_gudang_tujuan,
      id_komoditas: m.id_komoditas,
      jumlah: Number(m.jumlah),
      alasan: m.alasan.trim(),
    })
    notifyToast(`Pengajuan ${res.id_pengajuan} terkirim. Barang bisa dikirim setelah disetujui admin.`)
    ajuanModal.value.open = false
    await loadAll()
  } catch (err) {
    notifyToast(apiErrorMessage(err, 'Gagal mengajukan transfer'), 'err')
  } finally {
    submitting.value = false
  }
}

async function openTransferModal(pengajuan) {
  distModal.value = {
    open: true,
    mode: 'transfer_gudang',
    req: null,
    pengajuan,
    id_gudang_tujuan: pengajuan.id_gudang_tujuan,
    id_komoditas: pengajuan.id_komoditas,
    jumlah: pengajuan.jumlah,
    maxAllowed: pengajuan.jumlah,
    fefoLoading: false,
    fefoData: null,
    manualOverride: false,
    manualMap: {},
    alasan_override: '',
  }
  await refreshFefoPreview()
}

async function submitDistribution() {
  const m = distModal.value
  const payload = {
    jenis_distribusi: m.mode,
    jumlah: Number(m.jumlah),
  }

  if (m.mode === 'permintaan_posko') {
    payload.id_permintaan = m.req.id_permintaan
  } else {
    payload.id_pengajuan = m.pengajuan.id_pengajuan
  }

  if (m.manualOverride) {
    const allocs = Object.entries(m.manualMap)
      .filter(([, q]) => Number(q) > 0)
      .map(([id_batch, jumlah_dikirim]) => ({ id_batch, jumlah_dikirim: Number(jumlah_dikirim) }))
    if (manualAllocTotal.value !== Number(m.jumlah)) {
      notifyToast(
        `Total alokasi batch manual (${manualAllocTotal.value}) harus sama dengan jumlah dikirim (${m.jumlah})`,
        'err'
      )
      return
    }
    if (!m.alasan_override || m.alasan_override.trim().length < 5) {
      notifyToast('Pemilihan stok manual wajib mencantumkan alasan minimal 5 karakter.', 'err')
      return
    }
    payload.allocations = allocs
    payload.alasan_override = m.alasan_override.trim()
  }

  submitting.value = true
  try {
    const res = await createDistributionApi(payload)
    notifyToast(`Surat Jalan ${res.no_surat_jalan} berhasil dibuat & stok dikurangi · Audit ${res.audit_id}`)
    distModal.value.open = false
    await loadAll()
    const created = distributions.value.outgoing.find((d) => d.no_surat_jalan === res.no_surat_jalan)
    if (created) suratJalanModal.value = created
  } catch (err) {
    notifyToast(apiErrorMessage(err, 'Gagal memproses distribusi'), 'err')
  } finally {
    submitting.value = false
  }
}

function openTransferConfirm(ship) {
  transferConfirmModal.value = {
    open: true,
    shipment: ship,
    jumlah_baik: ship.total_dikirim,
    jumlah_rusak: 0,
    catatan_kondisi: '',
  }
}

async function submitTransferConfirm() {
  const m = transferConfirmModal.value
  submitting.value = true
  try {
    const res = await confirmIncomingTransferApi(m.shipment.no_surat_jalan, {
      jumlah_baik: Number(m.jumlah_baik),
      jumlah_rusak: Number(m.jumlah_rusak),
      catatan_kondisi: m.catatan_kondisi,
    })
    notifyToast(
      `Transfer ${m.shipment.no_surat_jalan} dikonfirmasi (${res.status})${res.new_batch_id ? ` · Batch baru ${res.new_batch_id}` : ''}`
    )
    transferConfirmModal.value.open = false
    await loadAll()
  } catch (err) {
    notifyToast(apiErrorMessage(err, 'Gagal mengonfirmasi transfer'), 'err')
  } finally {
    submitting.value = false
  }
}

function prefillDisposal(batch) {
  adjustForm.value = {
    id_batch: batch.id_batch,
    jenis_penyesuaian: 'disposal',
    jumlah: batch.jumlah_sisa,
    alasan: batch.status === 'kedaluwarsa' ? `Disposal batch melewati kedaluwarsa (${batch.tgl_kedaluwarsa})` : '',
  }
  activeTab.value = 'disposal'
}

async function submitAdjustment() {
  submitting.value = true
  try {
    const res = await recordStockAdjustmentApi({
      id_batch: adjustForm.value.id_batch,
      jenis_penyesuaian: adjustForm.value.jenis_penyesuaian,
      jumlah: Number(adjustForm.value.jumlah),
      alasan: adjustForm.value.alasan,
    })
    notifyToast(
      `Penyesuaian ${res.id_penyesuaian} tersimpan (sisa ${res.id_batch}: ${res.sisa_baru}) · Audit ${res.audit_id}`
    )
    adjustForm.value.alasan = ''
    await loadAll()
  } catch (err) {
    notifyToast(apiErrorMessage(err, 'Gagal mencatat penyesuaian stok'), 'err')
  } finally {
    submitting.value = false
  }
}

function printSuratJalan() {
  window.print()
}

function handleMapAction(actionTab) {
  if (actionTab === 'distribution') activeTab.value = 'distribution'
  else if (actionTab === 'warehouse') activeTab.value = 'dashboard'
}

const menu = computed(() => [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'incoming', label: 'Catat Stok Masuk', icon: PackagePlus },
  {
    id: 'distribution', label: 'Penyaluran', icon: Truck,
    hitung: approvedRequests.value.length + transferRequests.value.filter((t) => t.status === 'disetujui').length,
  },
  {
    id: 'shipments', label: 'Surat Jalan & Transfer', icon: FileText,
    hitung: distributions.value.incomingTransfers.filter((t) => t.status === 'dikirim').length,
  },
  {
    id: 'disposal', label: 'Barang Rusak / Kedaluwarsa', icon: Trash2,
    hitung: dashboard.value?.alerts?.expiredPendingDisposal?.length,
  },
])
</script>

<template>
  <div class="min-h-screen bg-[#e7ebe8] text-[#10291a]">
    <!-- ==================== RBAC ACCESS GUARD ==================== -->
    <div v-if="!isGudang" class="min-h-screen flex items-center justify-center p-6">
      <div class="max-w-md w-full rounded-[22px] bg-white border border-[#10291a]/12 p-7 text-center shadow-xl space-y-4">
        <div class="w-12 h-12 rounded-2xl bg-[#10291a] text-[#c6f35c] flex items-center justify-center mx-auto">
          <ShieldAlert class="w-6 h-6" />
        </div>
        <span class="chip">Khusus Petugas Gudang</span>
        <h1 class="font-display text-2xl font-medium text-[#10291a]">Akses Portal Gudang Terbatas</h1>
        <p class="text-sm text-[#2c4434]/80">
          <template v-if="auth.isLoggedIn">
            Anda saat ini masuk sebagai <strong>{{ auth.user?.namaLengkap }}</strong> ({{ auth.user?.peran }}).
            Halaman ini hanya dapat diakses oleh <strong>Petugas Gudang</strong>.
          </template>
          <template v-else>
            Silakan masuk menggunakan akun <strong>Petugas Gudang</strong> untuk mengelola stok masuk, pengiriman bantuan, Surat Jalan, dan pencatatan barang rusak/kedaluwarsa.
          </template>
        </p>
        <div class="flex flex-wrap justify-center gap-2 pt-2">
          <button
            type="button"
            @click="router.push('/login?role=gudang&redirect=/gudang')"
            class="px-5 py-2.5 rounded-lg bg-[#10291a] text-white font-mono-num uppercase tracking-wider text-xs font-medium hover:bg-[#2c4434]"
          >
            Login Petugas Gudang
          </button>
          <button
            v-if="isPosko"
            type="button"
            @click="router.push('/posko')"
            class="px-5 py-2.5 rounded-lg bg-[#c6f35c] text-[#10291a] font-mono-num uppercase tracking-wider text-xs font-semibold"
          >
            Ke Portal Posko Saya
          </button>
        </div>
      </div>
    </div>

    <!-- ==================== PETUGAS GUDANG WORKSPACE ==================== -->
    <template v-else>
      <AppShell
        v-model:aktif="activeTab"
        class="print:hidden"
        :peran="dashboard?.gudang?.nama_gudang || 'Petugas Gudang'"
        :menu="menu"
        :notifikasi="dashboard?.notifications"
        :muat="loadAll"
      >
        <!-- Toast Alert -->
        <div
          v-if="toast.text"
          class="rounded-xl px-4 py-3 text-xs font-medium flex items-center justify-between border"
          :class="
            toast.type === 'err'
              ? 'bg-[#d93829]/10 border-[#d93829]/30 text-[#d93829]'
              : 'bg-[#10291a] border-[#10291a] text-white'
          "
        >
          <span class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full" :class="toast.type === 'err' ? 'bg-[#d93829]' : 'bg-[#c6f35c]'" />
            {{ toast.text }}
          </span>
          <button type="button" @click="toast.text = ''"><X class="w-4 h-4" /></button>
        </div>

        <!-- ==================== TAB 1: DASHBOARD & STOK BATCH ==================== -->
        <template v-if="activeTab === 'dashboard' && dashboard">
          <!-- Map Highlight (Primary Visual Centerpiece) -->
          <DashboardMapHighlight
            :badge="`Peta Cakupan Gudang · ${dashboard.gudang.id_gudang}`"
            :title="`Peta 3D Penyaluran — ${dashboard.gudang.nama_gudang}`"
            subtitle="Pantau posisi gudang Anda, titik posko penerima bantuan, serta jalur pengiriman aktif secara langsung."
            :locations="mapLocations"
            :routes="mapRoutes"
            :focus-id="dashboard.gudang.id_gudang"
            role-id="gudang"
            default-mode="3d"
            @open-action="handleMapAction"
          />

          <!-- KPI Grid -->
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div class="rounded-2xl bg-white border border-[#10291a]/10 p-5">
              <div class="font-mono-num text-[10.5px] uppercase tracking-wider text-[#2c4434]/70">Stok Tersedia Gudang</div>
              <div class="font-mono-num text-3xl font-semibold text-[#10291a] mt-2">
                {{ dashboard.gudang.total_stok_tersedia.toLocaleString('id-ID') }}
              </div>
              <div class="text-xs text-[#2c4434]/70 mt-1">Dari {{ dashboard.commoditySummary.length }} jenis komoditas aktif</div>
            </div>

            <div class="rounded-2xl bg-white border border-[#10291a]/10 p-5">
              <div class="flex items-center justify-between font-mono-num text-[10.5px] uppercase tracking-wider text-[#2c4434]/70">
                <span>Sisa Kapasitas Gudang</span>
                <span class="text-[#10291a] font-semibold">{{ dashboard.gudang.kapasitas_persen }}%</span>
              </div>
              <div class="font-mono-num text-3xl font-semibold text-[#10291a] mt-2">
                {{ dashboard.gudang.kapasitas_tersisa.toLocaleString('id-ID') }}
              </div>
              <div class="mt-2 h-1.5 rounded-full bg-[#10291a]/10 overflow-hidden">
                <div
                  class="h-full rounded-full transition-all"
                  :style="{ width: `${dashboard.gudang.kapasitas_persen}%` }"
                  :class="dashboard.gudang.kapasitas_persen >= 90 ? 'bg-[#d93829]' : 'bg-[#4f8a12]'"
                />
              </div>
              <div class="text-[11px] text-[#2c4434]/65 mt-1">
                Maks. {{ dashboard.gudang.kapasitas_unit.toLocaleString('id-ID') }} unit
              </div>
            </div>

            <div class="rounded-2xl bg-white border border-[#10291a]/10 p-5">
              <div class="flex items-center justify-between font-mono-num text-[10.5px] uppercase tracking-wider text-[#2c4434]/70">
                <span>Hampir Kedaluwarsa (&le;{{ dashboard.settings.ambang_hampir_kedaluwarsa_hari }}h)</span>
                <Clock class="w-4 h-4 text-[#d97706]" />
              </div>
              <div class="font-mono-num text-3xl font-semibold text-[#d97706] mt-2">
                {{ dashboard.alerts.nearExpiry.length }}
              </div>
              <div class="text-xs text-[#2c4434]/70 mt-1">Diprioritaskan dikirim lebih dulu</div>
            </div>

            <div class="rounded-2xl bg-[#10291a] text-white p-5">
              <div class="flex items-center justify-between font-mono-num text-[10.5px] uppercase tracking-wider text-white/70">
                <span>Stok Menipis / Exp</span>
                <AlertTriangle class="w-4 h-4 text-[#c6f35c]" />
              </div>
              <div class="font-mono-num text-3xl font-semibold text-[#c6f35c] mt-2">
                {{ dashboard.alerts.lowStock.length }} / {{ dashboard.alerts.expiredPendingDisposal.length }}
              </div>
              <div class="text-xs text-white/70 mt-1">Stok menipis / perlu dikeluarkan</div>
            </div>
          </div>

          <!-- Active Warnings Strip (Low Stock + Near Expiry + Expired) -->
          <div
            v-if="
              dashboard.alerts.lowStock.length > 0 ||
              dashboard.alerts.nearExpiry.length > 0 ||
              dashboard.alerts.expiredPendingDisposal.length > 0
            "
            class="grid grid-cols-1 lg:grid-cols-3 gap-3.5"
          >
            <div v-if="dashboard.alerts.lowStock.length > 0" class="rounded-2xl bg-amber-50 border border-amber-300/80 p-4">
              <div class="font-mono-num text-[10.5px] uppercase tracking-wider font-semibold text-[#b45309] flex items-center gap-1.5">
                <AlertTriangle class="w-3.5 h-3.5" /> Peringatan Stok Menipis
              </div>
              <div class="mt-2 space-y-1 text-xs">
                <button v-for="ls in dashboard.alerts.lowStock" :key="ls.id_komoditas" type="button" class="w-full flex justify-between gap-2 text-left rounded hover:underline" @click="sorotBatch('menipis', ls.nama_komoditas)">
                  <span class="font-medium text-[#10291a]">{{ ls.nama_komoditas }}</span>
                  <span class="font-mono-num text-[#b45309] font-semibold">
                    {{ ls.total_stok_tersedia }} / ambang {{ ls.ambang_menipis }} {{ ls.nama_satuan }}
                  </span>
                </button>
              </div>
            </div>

            <div v-if="dashboard.alerts.nearExpiry.length > 0" class="rounded-2xl bg-white border border-[#d97706]/40 p-4">
              <div class="font-mono-num text-[10.5px] uppercase tracking-wider font-semibold text-[#d97706] flex items-center gap-1.5">
                <Clock class="w-3.5 h-3.5" /> Batch Hampir Kedaluwarsa (&le;{{ dashboard.settings.ambang_hampir_kedaluwarsa_hari }} hari)
              </div>
              <div class="mt-2 space-y-1 text-xs">
                <button v-for="ne in dashboard.alerts.nearExpiry.slice(0, 4)" :key="ne.id_batch" type="button" class="w-full flex justify-between gap-2 text-left rounded hover:underline" @click="sorotBatch('hampir_kedaluwarsa', ne.id_batch)">
                  <span class="font-medium text-[#10291a]">{{ ne.id_batch }} · {{ ne.nama_komoditas }}</span>
                  <span class="font-mono-num text-[#d93829] font-semibold">{{ ne.days_left }} hari lagi</span>
                </button>
              </div>
            </div>

            <div v-if="dashboard.alerts.expiredPendingDisposal.length > 0" class="rounded-2xl bg-[#d93829]/10 border border-[#d93829]/35 p-4">
              <div class="font-mono-num text-[10.5px] uppercase tracking-wider font-semibold text-[#d93829] flex items-center gap-1.5">
                <Trash2 class="w-3.5 h-3.5" /> Stok Kedaluwarsa — Perlu Dikeluarkan
              </div>
              <div class="mt-2 space-y-1.5 text-xs">
                <div
                  v-for="ex in dashboard.alerts.expiredPendingDisposal"
                  :key="ex.id_batch"
                  class="flex items-center justify-between gap-2"
                >
                  <span class="font-medium text-[#10291a]">{{ ex.id_batch }} · {{ ex.nama_komoditas }} ({{ ex.jumlah_sisa }})</span>
                  <button
                    type="button"
                    @click="prefillDisposal(ex)"
                    class="px-2 py-0.5 rounded bg-[#d93829] text-white font-mono-num text-[10px] uppercase"
                  >
                    Disposal
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Search, Filter, Sort & Own Warehouse Batch Table -->
          <section ref="tabelBatch" class="rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
            <div class="p-4 border-b border-[#10291a]/10 bg-[#f6f7f4]/70 flex flex-wrap items-center justify-between gap-3">
              <div class="relative flex-1 min-w-[220px]">
                <Search class="w-4 h-4 text-[#2c4434]/50 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  v-model="batchSearch"
                  type="text"
                  placeholder="Cari kode batch, komoditas, atau kode donasi..."
                  class="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-xs focus:outline-none focus:border-[#10291a]"
                />
              </div>

              <div class="flex flex-wrap items-center gap-2 text-xs">
                <select v-model="batchCategory" class="px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 capitalize">
                  <option v-for="c in categoriesList" :key="c" :value="c">
                    {{ c === 'semua' ? 'Semua Kategori' : c }}
                  </option>
                </select>
                <select v-model="batchStatus" class="px-3 py-2 rounded-xl bg-white border border-[#10291a]/15">
                  <option value="semua">Semua Status</option>
                  <option value="tersedia">Tersedia</option>
                  <option value="hampir_kedaluwarsa">Hampir Kedaluwarsa</option>
                  <option value="menipis">Komoditas Menipis</option>
                  <option value="kedaluwarsa">Kedaluwarsa</option>
                  <option value="habis">Habis</option>
                </select>
                <select v-model="batchSortBy" class="px-3 py-2 rounded-xl bg-white border border-[#10291a]/15">
                  <option value="fefo">Urutkan: Kedaluwarsa Terdekat</option>
                  <option value="stok">Urutkan: Sisa Stok</option>
                  <option value="nama">Urutkan: Nama Komoditas</option>
                  <option value="tgl_masuk">Urutkan: Tgl Masuk</option>
                </select>
                <button
                  type="button"
                  @click="batchSortDir = batchSortDir === 'asc' ? 'desc' : 'asc'"
                  class="px-3 py-2 rounded-xl bg-[#e7ebe8] font-mono-num text-[11px] uppercase"
                >
                  {{ batchSortDir }}
                </button>
              </div>
            </div>

            <div class="overflow-x-auto">
              <table class="w-full text-left border-collapse text-xs">
                <thead>
                  <tr class="border-b border-[#10291a]/10 bg-[#f6f7f4] text-[#2c4434]/70 font-mono-num uppercase tracking-wider text-[10px]">
                    <th class="py-3 px-4">Batch</th>
                    <th class="py-3 px-4">Komoditas</th>
                    <th class="py-3 px-4">Sisa / Awal</th>
                    <th class="py-3 px-4">Tgl Masuk</th>
                    <th class="py-3 px-4">Tanggal Kedaluwarsa</th>
                    <th class="py-3 px-4">Asal</th>
                    <th class="py-3 px-4">Status</th>
                    <th class="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#10291a]/10">
                  <tr v-for="b in filteredBatches" :key="b.id_batch" class="hover:bg-[#f6f7f4]/70">
                    <td class="py-3 px-4 font-mono-num font-semibold">{{ b.id_batch }}</td>
                    <td class="py-3 px-4">
                      <div class="font-semibold text-[#10291a]">{{ b.nama_komoditas }}</div>
                      <div class="text-[11px] text-[#2c4434]/65 capitalize">{{ b.nama_kategori }}</div>
                    </td>
                    <td class="py-3 px-4 font-mono-num">
                      <strong class="text-[#10291a]">{{ b.jumlah_sisa.toLocaleString('id-ID') }}</strong>
                      <span class="text-[#2c4434]/60"> / {{ b.jumlah_awal.toLocaleString('id-ID') }} {{ b.nama_satuan }}</span>
                    </td>
                    <td class="py-3 px-4 font-mono-num text-[#2c4434]">{{ b.tgl_masuk }}</td>
                    <td class="py-3 px-4 font-mono-num">
                      <template v-if="b.tgl_kedaluwarsa">
                        <div>{{ b.tgl_kedaluwarsa }}</div>
                        <div
                          class="text-[10px]"
                          :class="b.is_expired ? 'text-[#d93829] font-semibold' : b.is_near_expiry ? 'text-[#d97706] font-semibold' : 'text-[#2c4434]/60'"
                        >
                          {{ b.is_expired ? 'Sudah kedaluwarsa' : `Sisa ${b.days_left} hari` }}
                        </div>
                      </template>
                      <span v-else class="text-[#4f8a12]">Tanpa Kedaluwarsa</span>
                    </td>
                    <td class="py-3 px-4">
                      <span class="capitalize">{{ b.asal_stok }}</span>
                      <div v-if="b.kode_donasi" class="font-mono-num text-[10px] text-[#4f8a12]">{{ b.kode_donasi }}</div>
                    </td>
                    <td class="py-3 px-4">
                      <span
                        class="inline-flex px-2 py-0.5 rounded font-mono-num text-[10px] uppercase font-semibold"
                        :class="{
                          'bg-[#d93829]/15 text-[#d93829]': b.status === 'kedaluwarsa',
                          'bg-amber-100 text-[#b45309]': b.is_near_expiry && b.status === 'tersedia',
                          'bg-[#c6f35c]/75 text-[#10291a]': b.status === 'tersedia' && !b.is_near_expiry,
                          'bg-[#e7ebe8] text-[#2c4434]/60': b.status === 'habis',
                        }"
                      >
                        {{ b.is_near_expiry && b.status === 'tersedia' ? 'hampir exp' : b.status }}
                      </span>
                    </td>
                    <td class="py-3 px-4 text-right">
                      <button
                        v-if="b.jumlah_sisa > 0"
                        type="button"
                        @click="prefillDisposal(b)"
                        class="px-2.5 py-1 rounded bg-[#e7ebe8] hover:bg-[#10291a] hover:text-white font-mono-num text-[10px] uppercase transition-colors"
                      >
                        Keluarkan / Koreksi
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </template>

        <!-- ==================== TAB 2: CATAT STOK MASUK PER BATCH ==================== -->
        <template v-else-if="activeTab === 'incoming' && dashboard">
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section class="lg:col-span-7 rounded-2xl bg-white border border-[#10291a]/10 p-6">
              <span class="chip">Pencatatan Stok Masuk</span>
              <h2 class="font-display text-xl font-semibold mt-3">Catat Barang Masuk per Batch</h2>
              <p class="text-xs text-[#2c4434]/75 mt-1">
                Stok hanya berubah lewat transaksi (tidak bisa diedit langsung). Sisa kapasitas gudang Anda saat ini:
                <strong class="font-mono-num text-[#10291a]">{{ dashboard.gudang.kapasitas_tersisa.toLocaleString('id-ID') }} unit</strong>.
              </p>

              <form class="mt-5 space-y-4 text-xs" @submit.prevent="submitIncomingBatch">
                <div>
                  <label class="block font-mono-num uppercase tracking-wider text-[10.5px] text-[#2c4434]/75 mb-1.5">
                    Sumber Barang
                  </label>
                  <div class="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      @click="incomingForm.asal_stok = 'pengadaan'"
                      class="py-2.5 px-3 rounded-xl border font-semibold transition-colors"
                      :class="incomingForm.asal_stok === 'pengadaan' ? 'bg-[#10291a] text-[#c6f35c] border-[#10291a]' : 'bg-[#f6f7f4] text-[#2c4434] border-[#10291a]/15'"
                    >
                      Pengadaan Pemerintah
                    </button>
                    <button
                      type="button"
                      @click="incomingForm.asal_stok = 'donasi'"
                      class="py-2.5 px-3 rounded-xl border font-semibold transition-colors"
                      :class="incomingForm.asal_stok === 'donasi' ? 'bg-[#10291a] text-[#c6f35c] border-[#10291a]' : 'bg-[#f6f7f4] text-[#2c4434] border-[#10291a]/15'"
                    >
                      Donasi Terverifikasi ({{ dashboard.verifiedDonations.length }})
                    </button>
                  </div>
                </div>

                <div v-if="incomingForm.asal_stok === 'donasi'">
                  <label class="block font-mono-num uppercase tracking-wider text-[10.5px] text-[#2c4434]/75 mb-1.5">
                    Pilih Donasi Terverifikasi (otomatis ubah status → masuk gudang)
                  </label>
                  <select
                    v-model="incomingForm.kode_donasi"
                    required
                    class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 text-[#10291a]"
                  >
                    <option value="">-- Pilih Kode Donasi Diverifikasi --</option>
                    <option v-for="d in dashboard.verifiedDonations" :key="d.kode_donasi" :value="d.kode_donasi">
                      {{ d.kode_donasi }} · {{ d.nama_komoditas }} ({{ d.jumlah }} {{ d.nama_satuan }}) · {{ d.nama_donatur }}
                    </option>
                  </select>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label class="block font-mono-num uppercase tracking-wider text-[10.5px] text-[#2c4434]/75 mb-1.5">
                      Komoditas
                    </label>
                    <select
                      v-model="incomingForm.id_komoditas"
                      :disabled="incomingForm.asal_stok === 'donasi' && Boolean(incomingForm.kode_donasi)"
                      required
                      class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 text-[#10291a] disabled:opacity-65"
                    >
                      <option v-for="c in dashboard.commodities" :key="c.id_komoditas" :value="c.id_komoditas">
                        {{ c.nama_komoditas }} ({{ c.nama_satuan }}){{ Number(c.punya_kedaluwarsa) === 1 ? ' · Exp' : ' · Non-Exp' }}
                      </option>
                    </select>
                  </div>

                  <div>
                    <label class="block font-mono-num uppercase tracking-wider text-[10.5px] text-[#2c4434]/75 mb-1.5">
                      Jumlah Masuk ({{ selectedIncomingCommodity?.nama_satuan || 'unit' }})
                    </label>
                    <input
                      v-model.number="incomingForm.jumlah"
                      type="number"
                      min="1"
                      :max="dashboard.gudang.kapasitas_tersisa"
                      required
                      class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num"
                    />
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label class="block font-mono-num uppercase tracking-wider text-[10.5px] text-[#2c4434]/75 mb-1.5">
                      Tanggal Masuk
                    </label>
                    <input
                      v-model="incomingForm.tgl_masuk"
                      type="date"
                      required
                      class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num"
                    />
                  </div>

                  <div>
                    <label class="block font-mono-num uppercase tracking-wider text-[10.5px] text-[#2c4434]/75 mb-1.5">
                      Tanggal Kedaluwarsa
                      <span v-if="selectedIncomingCommodity && Number(selectedIncomingCommodity.punya_kedaluwarsa) === 1" class="text-[#d93829]">*Wajib</span>
                      <span v-else class="text-[#4f8a12]">(Tanpa Kedaluwarsa)</span>
                    </label>
                    <input
                      v-model="incomingForm.tgl_kedaluwarsa"
                      type="date"
                      :min="incomingForm.tgl_masuk > todayStr ? incomingForm.tgl_masuk : todayStr"
                      :disabled="selectedIncomingCommodity && Number(selectedIncomingCommodity.punya_kedaluwarsa) === 0"
                      :required="selectedIncomingCommodity && Number(selectedIncomingCommodity.punya_kedaluwarsa) === 1"
                      class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num disabled:opacity-45"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  :disabled="submitting"
                  class="w-full py-3 rounded-lg bg-[#10291a] hover:bg-[#2c4434] disabled:opacity-50 text-white font-mono-num uppercase tracking-wider text-xs font-medium inline-flex items-center justify-center gap-2"
                >
                  <PackagePlus class="w-4 h-4 text-[#c6f35c]" />
                  {{ submitting ? 'Menyimpan Batch...' : 'Simpan Batch Stok Masuk' }}
                </button>
              </form>
            </section>

            <!-- Verified Donations Queue -->
            <section class="lg:col-span-5 rounded-2xl bg-white border border-[#10291a]/10 p-6 space-y-3">
              <div class="flex items-center justify-between">
                <h3 class="font-display font-semibold text-base">Donasi Siap Masuk Gudang</h3>
                <span class="chip">{{ dashboard.verifiedDonations.length }} diverifikasi</span>
              </div>
              <p class="text-xs text-[#2c4434]/70">Klik donasi untuk mengisi form penerimaan barang masuk secara otomatis.</p>
              <div class="space-y-2 max-h-96 overflow-y-auto moss-scroll">
                <button
                  v-for="d in dashboard.verifiedDonations"
                  :key="d.kode_donasi"
                  type="button"
                  @click="incomingForm.asal_stok = 'donasi'; incomingForm.kode_donasi = d.kode_donasi"
                  class="w-full text-left p-3.5 rounded-xl bg-[#f6f7f4] hover:bg-[#10291a] hover:text-white border border-[#10291a]/10 transition-colors"
                >
                  <div class="flex items-center justify-between">
                    <span class="font-mono-num text-xs font-semibold">{{ d.kode_donasi }}</span>
                    <span class="font-mono-num text-[11px] opacity-70">Jadwal: {{ d.jadwal_antar }}</span>
                  </div>
                  <div class="text-sm font-semibold mt-1">
                    {{ d.nama_komoditas }} · {{ d.jumlah }} {{ d.nama_satuan }}
                  </div>
                  <div class="text-[11px] opacity-70 mt-0.5">
                    {{ d.nama_donatur }} · {{ d.nama_bencana }}
                  </div>
                </button>
                <p v-if="dashboard.verifiedDonations.length === 0" class="text-xs text-[#2c4434]/60 py-8 text-center">
                  Tidak ada donasi berstatus diverifikasi saat ini.
                </p>
              </div>
            </section>
          </div>
        </template>

        <!-- ==================== TAB 3: PERMINTAAN DISETUJUI & DISTRIBUSI FEFO ==================== -->
        <template v-else-if="activeTab === 'distribution' && dashboard">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="font-display text-xl font-semibold">Permintaan Posko Disetujui (Urutan Prioritas Admin)</h2>
              <p class="text-xs text-[#2c4434]/75 mt-0.5">
                Sistem otomatis memilih stok dengan tanggal kedaluwarsa terdekat dari gudang Anda. Pengiriman sebagian tetap diperbolehkan.
              </p>
            </div>
            <button
              type="button"
              @click="openAjuanTransfer"
              class="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#10291a] hover:bg-[#2c4434] text-white font-mono-num uppercase tracking-wider text-xs font-medium"
            >
              <ArrowLeftRight class="w-4 h-4 text-[#c6f35c]" />
              Ajukan Transfer Antar Gudang
            </button>
          </div>

          <!-- Pengajuan transfer antar gudang: dikirim setelah disetujui admin (BR-30) -->
          <section v-if="transferRequests.length" class="rounded-2xl bg-white border border-[#10291a]/10 p-5 space-y-3">
            <div class="flex items-center gap-2">
              <ArrowLeftRight class="w-4 h-4 text-[#2c4434]" />
              <h2 class="font-display text-base font-semibold">Pengajuan Transfer Antar Gudang</h2>
            </div>
            <div class="space-y-2">
              <div
                v-for="t in transferRequests"
                :key="t.id_pengajuan"
                class="rounded-xl bg-[#f6f7f4] border border-[#10291a]/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div class="space-y-1 text-xs">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="font-mono-num font-semibold text-[#2c4434]/75">{{ t.id_pengajuan }}</span>
                    <span class="px-2 py-0.5 rounded font-mono-num text-[10px] uppercase font-semibold" :class="STATUS_TRANSFER[t.status][1]">
                      {{ STATUS_TRANSFER[t.status][0] }}
                    </span>
                  </div>
                  <div class="text-sm font-semibold text-[#10291a]">
                    {{ t.jumlah }} {{ t.nama_satuan }} {{ t.nama_komoditas }} → {{ t.nama_gudang_tujuan }}
                  </div>
                  <div class="text-[#2c4434]/75">
                    Alasan: {{ t.alasan }}
                    <template v-if="t.status === 'ditolak'"> · <span class="text-[#b3261a]">Ditolak {{ t.nama_admin }}: {{ t.alasan_tolak }}</span></template>
                    <template v-else-if="t.nama_admin"> · Diputuskan {{ t.nama_admin }}</template>
                    <template v-if="t.no_surat_jalan"> · {{ t.no_surat_jalan }}</template>
                  </div>
                </div>
                <button
                  v-if="t.status === 'disetujui'"
                  type="button"
                  @click="openTransferModal(t)"
                  class="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#c6f35c] hover:bg-[#a9dd3a] text-[#10291a] font-mono-num uppercase tracking-wider text-xs font-semibold transition-colors"
                >
                  <Send class="w-3.5 h-3.5" />
                  Kirim Barang
                </button>
              </div>
            </div>
          </section>

          <div class="space-y-3">
            <div
              v-for="req in approvedRequests"
              :key="req.id_permintaan"
              class="rounded-2xl bg-white border border-[#10291a]/10 p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div class="space-y-1.5 max-w-2xl">
                <div class="flex flex-wrap items-center gap-2">
                  <span
                    class="px-2.5 py-0.5 rounded font-mono-num text-[10.5px] font-bold"
                    :class="req.urutan_prioritas_admin === 1 ? 'bg-[#d93829] text-white' : 'bg-[#10291a] text-[#c6f35c]'"
                  >
                    {{ req.urutan_prioritas_admin ? `Prioritas Admin #${req.urutan_prioritas_admin}` : 'Urutan Standar' }}
                  </span>
                  <span class="font-mono-num text-xs font-semibold text-[#2c4434]/75">{{ req.id_permintaan }}</span>
                  <span class="px-2 py-0.5 rounded bg-[#e7ebe8] font-mono-num text-[10px] uppercase">{{ req.status }}</span>
                </div>
                <div class="text-base font-semibold text-[#10291a]">
                  {{ req.nama_posko }} — {{ req.nama_komoditas }}
                </div>
                <div class="text-xs text-[#2c4434]/75 flex flex-wrap gap-3">
                  <span>Bencana: <strong>{{ req.nama_bencana }}</strong></span>
                  <span>Diminta: <strong class="font-mono-num text-[#10291a]">{{ req.jumlah_diminta }} {{ req.nama_satuan }}</strong></span>
                  <span>Sudah dikirim: <strong class="font-mono-num text-[#4f8a12]">{{ req.total_dikirim }}</strong></span>
                  <span>Sisa: <strong class="font-mono-num text-[#d93829]">{{ req.sisa_diminta }} {{ req.nama_satuan }}</strong></span>
                </div>
                <div class="text-[11px] flex flex-wrap items-center gap-2 pt-0.5">
                  <span class="inline-flex items-center gap-1 text-[#4f8a12] font-semibold">
                    <Sparkles class="w-3.5 h-3.5" /> Stok Gudang Anda: {{ req.stok_gudang_sendiri }} {{ req.nama_satuan }}
                  </span>
                  <span v-if="req.fefo_preview.length > 0" class="font-mono-num text-[#2c4434]/80">
                    · Saran stok otomatis:
                    {{ req.fefo_preview.map((a) => `${a.id_batch}(${a.jumlah_dikirim})`).join(' + ') }}
                  </span>
                  <span v-else class="text-[#d93829]">· Stok komoditas ini di gudang Anda kosong</span>
                </div>
              </div>

              <button
                type="button"
                :disabled="req.sisa_diminta <= 0 || req.stok_gudang_sendiri <= 0"
                @click="openPoskoDistModal(req)"
                class="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#c6f35c] hover:bg-[#a9dd3a] disabled:opacity-40 text-[#10291a] font-mono-num uppercase tracking-wider text-xs font-semibold transition-colors"
              >
                <Send class="w-3.5 h-3.5" />
                Proses Pengiriman Bantuan
              </button>
            </div>
            <div v-if="approvedRequests.length === 0" class="rounded-2xl bg-white border border-[#10291a]/10 p-10 text-center text-xs text-[#2c4434]/65">
              Tidak ada permintaan posko yang menunggu distribusi saat ini.
            </div>
          </div>
        </template>

        <!-- ==================== TAB 4: SURAT JALAN & TRANSFER MASUK ==================== -->
        <template v-else-if="activeTab === 'shipments'">
          <!-- Incoming Warehouse Transfers requiring receipt confirmation -->
          <section v-if="distributions.incomingTransfers.length > 0" class="rounded-2xl bg-white border border-[#10291a]/10 p-5 space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="font-display text-base font-semibold">Transfer Masuk Menuju Gudang Anda</h2>
              <span class="chip">Konfirmasi Gudang Tujuan</span>
            </div>
            <div class="space-y-2.5">
              <div
                v-for="tr in distributions.incomingTransfers"
                :key="tr.no_surat_jalan"
                class="rounded-xl bg-[#f6f7f4] border border-[#10291a]/10 p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div class="text-xs space-y-0.5">
                  <div class="flex items-center gap-2">
                    <span class="font-mono-num font-bold text-[#10291a]">{{ tr.no_surat_jalan }}</span>
                    <span class="px-2 py-0.5 rounded font-mono-num text-[10px] uppercase bg-white border border-[#10291a]/15">{{ tr.status }}</span>
                  </div>
                  <div class="text-sm font-semibold">
                    {{ tr.komoditas_nama }} · {{ tr.total_dikirim }} {{ tr.satuan_nama }}
                  </div>
                  <div class="text-[#2c4434]/75">Dari: {{ tr.nama_gudang_asal }} · Dikirim: {{ tr.tgl_kirim }}</div>
                </div>
                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    @click="suratJalanModal = tr"
                    class="px-3 py-1.5 rounded-lg bg-white border border-[#10291a]/15 font-mono-num text-[11px] uppercase"
                  >
                    Surat Jalan
                  </button>
                  <button
                    v-if="tr.status === 'dikirim'"
                    type="button"
                    @click="openTransferConfirm(tr)"
                    class="px-3.5 py-1.5 rounded-lg bg-[#10291a] text-[#c6f35c] font-mono-num text-[11px] uppercase font-semibold"
                  >
                    Konfirmasi Terima
                  </button>
                </div>
              </div>
            </div>
          </section>

          <!-- Outgoing Shipments & Printable Surat Jalan -->
          <section class="rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
            <div class="px-5 py-4 border-b border-[#10291a]/10 bg-[#f6f7f4]/70 flex items-center justify-between">
              <h2 class="font-display text-base font-semibold">Riwayat Pengiriman Keluar &amp; Surat Jalan</h2>
              <span class="font-mono-num text-[11px] text-[#2c4434]/70">{{ distributions.outgoing.length }} surat jalan</span>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left border-collapse text-xs">
                <thead>
                  <tr class="border-b border-[#10291a]/10 bg-[#f6f7f4] text-[#2c4434]/70 font-mono-num uppercase tracking-wider text-[10px]">
                    <th class="py-3 px-4">No. Surat Jalan</th>
                    <th class="py-3 px-4">Jenis &amp; Tujuan</th>
                    <th class="py-3 px-4">Komoditas &amp; Batch</th>
                    <th class="py-3 px-4">Tgl Kirim</th>
                    <th class="py-3 px-4">Status</th>
                    <th class="py-3 px-4 text-right">Dokumen</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#10291a]/10">
                  <tr v-for="s in distributions.outgoing" :key="s.no_surat_jalan" class="hover:bg-[#f6f7f4]/60">
                    <td class="py-3 px-4 font-mono-num font-semibold text-[#10291a]">{{ s.no_surat_jalan }}</td>
                    <td class="py-3 px-4">
                      <div class="font-semibold">{{ s.tujuan_nama }}</div>
                      <div class="text-[10.5px] font-mono-num text-[#2c4434]/60">
                        {{ s.jenis_distribusi === 'transfer_gudang' ? 'Transfer Antar Gudang' : `Permintaan ${s.id_permintaan}` }}
                      </div>
                    </td>
                    <td class="py-3 px-4">
                      <div class="font-medium">{{ s.komoditas_nama }} · <strong class="font-mono-num">{{ s.total_dikirim }} {{ s.satuan_nama }}</strong></div>
                      <div class="font-mono-num text-[10px] text-[#2c4434]/65">
                        {{ s.items.map((i) => `${i.id_batch}:${i.jumlah_dikirim}`).join(', ') }}
                      </div>
                    </td>
                    <td class="py-3 px-4 font-mono-num text-[#2c4434]">{{ s.tgl_kirim }}</td>
                    <td class="py-3 px-4">
                      <span
                        class="inline-flex px-2 py-0.5 rounded font-mono-num text-[10px] uppercase font-semibold"
                        :class="{
                          'bg-[#c6f35c]/75 text-[#10291a]': s.status === 'diterima',
                          'bg-amber-100 text-[#b45309]': s.status === 'dikirim',
                          'bg-[#d93829]/15 text-[#d93829]': s.status === 'selisih',
                        }"
                      >
                        {{ s.status }}
                      </span>
                      <div v-if="s.id_konfirmasi" class="text-[10px] text-[#2c4434]/65 mt-0.5 font-mono-num">
                        Baik: {{ s.jumlah_baik }} · Rusak: {{ s.jumlah_rusak }}
                      </div>
                    </td>
                    <td class="py-3 px-4 text-right">
                      <button
                        type="button"
                        @click="suratJalanModal = s"
                        class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#10291a] text-white hover:bg-[#2c4434] font-mono-num text-[10.5px] uppercase"
                      >
                        <Printer class="w-3 h-3 text-[#c6f35c]" />
                        Surat Jalan
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </template>

        <!-- ==================== TAB 5: DISPOSAL & KOREKSI ==================== -->
        <template v-else-if="activeTab === 'disposal' && dashboard">
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section class="lg:col-span-5 rounded-2xl bg-white border border-[#10291a]/10 p-6">
              <span class="chip">Penyesuaian Stok · Wajib Alasan</span>
              <h2 class="font-display text-xl font-semibold mt-3">Catat Barang Rusak, Kedaluwarsa, atau Koreksi</h2>
              <p class="text-xs text-[#2c4434]/75 mt-1">
                Keluarkan stok yang rusak, hilang, atau sudah melewati masa simpan dari gudang Anda. Seluruh perubahan otomatis tersimpan dalam riwayat aktivitas.
              </p>

              <form class="mt-5 space-y-4 text-xs" @submit.prevent="submitAdjustment">
                <div>
                  <label class="block font-mono-num uppercase tracking-wider text-[10.5px] text-[#2c4434]/75 mb-1.5">
                    Pilih Batch Gudang Anda
                  </label>
                  <select
                    v-model="adjustForm.id_batch"
                    required
                    class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15"
                  >
                    <option value="">-- Pilih Batch --</option>
                    <option v-for="b in disposableBatches" :key="b.id_batch" :value="b.id_batch">
                      {{ b.id_batch }} · {{ b.nama_komoditas }} (sisa {{ b.jumlah_sisa }} {{ b.nama_satuan }}) [{{ b.status }}]
                    </option>
                  </select>
                </div>

                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label class="block font-mono-num uppercase tracking-wider text-[10.5px] text-[#2c4434]/75 mb-1.5">
                      Jenis Penyesuaian
                    </label>
                    <select
                      v-model="adjustForm.jenis_penyesuaian"
                      class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15"
                    >
                      <option value="disposal">Keluarkan Barang Rusak / Kedaluwarsa</option>
                      <option value="koreksi">Koreksi (Susut / Hilang)</option>
                    </select>
                  </div>

                  <div>
                    <label class="block font-mono-num uppercase tracking-wider text-[10.5px] text-[#2c4434]/75 mb-1.5">
                      Jumlah Keluar (maks {{ selectedAdjustBatch?.jumlah_sisa || 0 }})
                    </label>
                    <input
                      v-model.number="adjustForm.jumlah"
                      type="number"
                      min="1"
                      :max="selectedAdjustBatch?.jumlah_sisa || 1"
                      required
                      class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num"
                    />
                  </div>
                </div>

                <div>
                  <label class="block font-mono-num uppercase tracking-wider text-[10.5px] text-[#2c4434]/75 mb-1.5">
                    Alasan Wajib (Min. 5 Karakter)
                  </label>
                  <textarea
                    v-model="adjustForm.alasan"
                    rows="3"
                    required
                    minlength="5"
                    placeholder="Contoh: Kemasan rusak akibat rembesan hujan / melewati tanggal kedaluwarsa..."
                    class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 focus:outline-none focus:border-[#10291a]"
                  />
                </div>

                <button
                  type="submit"
                  :disabled="submitting"
                  class="w-full py-3 rounded-lg bg-[#d93829] hover:bg-[#b91c1c] disabled:opacity-50 text-white font-mono-num uppercase tracking-wider text-xs font-semibold inline-flex items-center justify-center gap-2"
                >
                  <Trash2 class="w-4 h-4" />
                  {{ submitting ? 'Memproses...' : 'Simpan Perubahan Stok' }}
                </button>
              </form>
            </section>

            <section class="lg:col-span-7 rounded-2xl bg-white border border-[#10291a]/10 p-6 space-y-3">
              <h3 class="font-display font-semibold text-base">Riwayat Penyesuaian &amp; Pengeluaran Stok</h3>
              <div class="space-y-2.5 max-h-[420px] overflow-y-auto moss-scroll">
                <div
                  v-for="adj in dashboard.adjustments"
                  :key="adj.id_penyesuaian"
                  class="rounded-xl bg-[#f6f7f4] border border-[#10291a]/10 p-3.5 text-xs"
                >
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2">
                      <span class="font-mono-num font-bold text-[#10291a]">{{ adj.id_penyesuaian }}</span>
                      <span class="px-2 py-0.5 rounded font-mono-num text-[10px] uppercase bg-[#d93829]/15 text-[#d93829] font-semibold">
                        {{ adj.jenis_penyesuaian }}
                      </span>
                      <span class="font-mono-num text-[#2c4434]/70">{{ adj.id_batch }}</span>
                    </div>
                    <span class="font-mono-num text-[10.5px] text-[#2c4434]/60">{{ adj.tgl_penyesuaian }}</span>
                  </div>
                  <div class="font-semibold text-[#10291a] mt-1">
                    {{ adj.nama_komoditas }} · -{{ adj.jumlah }} {{ adj.nama_satuan }}
                  </div>
                  <p class="text-[#2c4434]/80 mt-1">Alasan: {{ adj.alasan }}</p>
                </div>
                <p v-if="dashboard.adjustments.length === 0" class="text-xs text-[#2c4434]/60 py-8 text-center">
                  Belum ada catatan pengeluaran barang rusak atau koreksi di gudang ini.
                </p>
              </div>
            </section>
          </div>
        </template>
      </AppShell>

      <!-- ==================== MODAL: AJUKAN TRANSFER ANTAR GUDANG ==================== -->
      <div
        v-if="ajuanModal.open"
        class="print:hidden fixed inset-0 z-50 bg-[#10291a]/45 backdrop-blur-sm flex items-center justify-center p-4"
        @click.self="ajuanModal.open = false"
      >
        <form
          class="w-full max-w-lg max-h-[90vh] overflow-y-auto moss-scroll rounded-[22px] bg-white border border-[#10291a]/15 p-6 shadow-2xl space-y-4 text-xs"
          @submit.prevent="submitAjuanTransfer"
        >
          <div class="flex items-start justify-between gap-3 pb-3 border-b border-[#10291a]/10">
            <div>
              <span class="chip">Transfer Antar Gudang</span>
              <h3 class="font-display text-lg font-semibold mt-2">Ajukan Transfer Stok</h3>
              <p class="text-[#2c4434]/75 mt-1">Admin akan memeriksa pengajuan ini. Barang baru bisa dikirim setelah disetujui.</p>
            </div>
            <button type="button" @click="ajuanModal.open = false" class="p-1.5 rounded-full hover:bg-[#e7ebe8]" aria-label="Tutup">
              <X class="w-4 h-4" />
            </button>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="sm:col-span-2">
              <label for="ajuan-tujuan" class="block font-mono-num uppercase text-[10px] text-[#2c4434]/75 mb-1">Gudang Tujuan</label>
              <select id="ajuan-tujuan" v-model="ajuanModal.id_gudang_tujuan" class="w-full px-3 py-2 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15">
                <option v-for="g in dashboard?.otherWarehouses || []" :key="g.id_gudang" :value="g.id_gudang">
                  {{ g.nama_gudang }} ({{ g.id_gudang }})
                </option>
              </select>
            </div>
            <div>
              <label for="ajuan-komoditas" class="block font-mono-num uppercase text-[10px] text-[#2c4434]/75 mb-1">Komoditas</label>
              <select id="ajuan-komoditas" v-model="ajuanModal.id_komoditas" class="w-full px-3 py-2 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15">
                <option v-for="c in dashboard?.commoditySummary || []" :key="c.id_komoditas" :value="c.id_komoditas">
                  {{ c.nama_komoditas }} (tersedia {{ c.total_stok_tersedia }} {{ c.nama_satuan }})
                </option>
              </select>
            </div>
            <div>
              <label for="ajuan-jumlah" class="block font-mono-num uppercase text-[10px] text-[#2c4434]/75 mb-1">
                Jumlah<span v-if="ajuanKomoditas"> ({{ ajuanKomoditas.nama_satuan }})</span>
              </label>
              <input
                id="ajuan-jumlah"
                v-model.number="ajuanModal.jumlah"
                type="number"
                min="1"
                :max="ajuanKomoditas?.total_stok_tersedia"
                class="w-full px-3 py-2 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num"
              />
            </div>
            <div class="sm:col-span-2">
              <label for="ajuan-alasan" class="block font-mono-num uppercase text-[10px] text-[#2c4434]/75 mb-1">Alasan Transfer</label>
              <textarea
                id="ajuan-alasan"
                v-model="ajuanModal.alasan"
                rows="2"
                maxlength="500"
                placeholder="Contoh: stok beras di gudang tujuan menipis, permintaan posko sekitar tinggi"
                class="w-full px-3 py-2 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15"
              />
            </div>
          </div>
          <div class="flex justify-end gap-2 pt-2 border-t border-[#10291a]/10">
            <button type="button" @click="ajuanModal.open = false" class="px-4 py-2 rounded-lg bg-[#e7ebe8] font-mono-num uppercase text-[11px]">Batal</button>
            <button type="submit" :disabled="submitting" class="px-4 py-2 rounded-lg bg-[#10291a] text-[#c6f35c] font-mono-num uppercase text-[11px] font-semibold disabled:opacity-50">
              {{ submitting ? 'Mengirim…' : 'Kirim Pengajuan' }}
            </button>
          </div>
        </form>
      </div>

      <!-- ==================== MODAL: DISTRIBUSI FEFO / TRANSFER ANTAR GUDANG ==================== -->
      <div
        v-if="distModal.open"
        class="print:hidden fixed inset-0 z-50 bg-[#10291a]/45 backdrop-blur-sm flex items-center justify-center p-4"
        @click.self="distModal.open = false"
      >
        <div class="w-full max-w-2xl max-h-[90vh] overflow-y-auto moss-scroll rounded-[22px] bg-white border border-[#10291a]/15 p-6 shadow-2xl space-y-4 text-xs">
          <div class="flex items-start justify-between gap-3 pb-3 border-b border-[#10291a]/10">
            <div>
              <span class="chip">{{ distModal.mode === 'transfer_gudang' ? `Transfer · ${distModal.pengajuan?.id_pengajuan}` : `Pengiriman Bantuan · ${distModal.req?.id_permintaan}` }}</span>
              <h3 class="font-display text-lg font-semibold mt-2">
                {{ distModal.mode === 'transfer_gudang' ? 'Proses Transfer Stok Antar Gudang' : `Kirim ke ${distModal.req?.nama_posko}` }}
              </h3>
            </div>
            <button type="button" @click="distModal.open = false" class="p-1.5 rounded-full hover:bg-[#e7ebe8]">
              <X class="w-4 h-4" />
            </button>
          </div>

          <!-- Transfer: data diambil dari pengajuan yang sudah disetujui admin, jadi tidak bisa diubah di sini -->
          <div v-if="distModal.mode === 'transfer_gudang'" class="rounded-xl bg-[#f6f7f4] border border-[#10291a]/10 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div class="font-mono-num uppercase text-[10px] text-[#2c4434]/75">Gudang Tujuan</div>
              <div class="font-semibold text-[#10291a] mt-0.5">{{ distModal.pengajuan?.nama_gudang_tujuan }}</div>
            </div>
            <div>
              <div class="font-mono-num uppercase text-[10px] text-[#2c4434]/75">Disetujui</div>
              <div class="font-semibold text-[#10291a] mt-0.5">{{ distModal.pengajuan?.nama_admin }}</div>
            </div>
            <div>
              <div class="font-mono-num uppercase text-[10px] text-[#2c4434]/75">Komoditas</div>
              <div class="font-semibold text-[#10291a] mt-0.5">{{ distModal.pengajuan?.nama_komoditas }}</div>
            </div>
            <div>
              <div class="font-mono-num uppercase text-[10px] text-[#2c4434]/75">Jumlah Disetujui</div>
              <div class="font-semibold font-mono-num text-[#10291a] mt-0.5">{{ distModal.jumlah }} {{ distModal.pengajuan?.nama_satuan }}</div>
            </div>
          </div>

          <!-- Quantity input -->
          <div v-if="distModal.mode === 'permintaan_posko'" class="grid grid-cols-2 gap-3 items-end">
            <div>
              <label class="block font-mono-num uppercase text-[10px] text-[#2c4434]/75 mb-1">
                Jumlah Dikirim
                <span>(maks sisa {{ distModal.maxAllowed }})</span>
              </label>
              <input
                v-model.number="distModal.jumlah"
                type="number"
                min="1"
                :max="distModal.maxAllowed"
                @change="refreshFefoPreview"
                class="w-full px-3 py-2 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num"
              />
            </div>
            <button
              type="button"
              @click="refreshFefoPreview"
              class="py-2 px-3 rounded-xl bg-[#e7ebe8] hover:bg-[#dce3de] font-mono-num uppercase text-[11px] font-semibold"
            >
              Hitung Ulang Stok
            </button>
          </div>

          <!-- Auto FEFO Allocation Breakdown -->
          <div v-if="distModal.fefoData" class="rounded-xl bg-[#f6f7f4] border border-[#10291a]/10 p-4 space-y-2.5">
            <div class="flex items-center justify-between">
              <span class="font-mono-num text-[10.5px] uppercase font-semibold text-[#4f8a12]">
                Pilihan Stok Otomatis — Kedaluwarsa Terdekat (Tersedia: {{ distModal.fefoData.totalAvailable }})
              </span>
              <label class="inline-flex items-center gap-1.5 cursor-pointer text-[#10291a] font-medium">
                <input v-model="distModal.manualOverride" type="checkbox" class="accent-[#10291a]" />
                <span>Pilih Stok Secara Manual</span>
              </label>
            </div>

            <div v-if="!distModal.manualOverride" class="space-y-1.5">
              <div
                v-for="a in distModal.fefoData.allocations"
                :key="a.id_batch"
                class="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-[#10291a]/10"
              >
                <div>
                  <span class="font-mono-num font-semibold">{{ a.id_batch }}</span>
                  <span class="text-[#2c4434]/70 ml-2">
                    {{ a.tgl_kedaluwarsa ? `Exp ${a.tgl_kedaluwarsa}` : `Masuk ${a.tgl_masuk}` }}
                  </span>
                </div>
                <span class="font-mono-num font-bold text-[#10291a]">{{ a.jumlah_dikirim }} / sisa {{ a.jumlah_sisa_batch }}</span>
              </div>
              <p v-if="distModal.fefoData.shortfall > 0" class="text-[#d93829] font-medium">
                Stok gudang kurang {{ distModal.fefoData.shortfall }} unit — turunkan jumlah kirim untuk pengiriman sebagian.
              </p>
            </div>

            <!-- Manual Batch Override Editor (BR-32) -->
            <div v-else class="space-y-2">
              <div
                v-for="b in distModal.fefoData.availableBatches"
                :key="b.id_batch"
                class="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg border border-[#10291a]/10"
              >
                <div>
                  <span class="font-mono-num font-semibold">{{ b.id_batch }}</span>
                  <span class="text-[#2c4434]/70 ml-2">
                    {{ b.tgl_kedaluwarsa ? `Exp ${b.tgl_kedaluwarsa}` : `Masuk ${b.tgl_masuk}` }} · sisa {{ b.jumlah_sisa }}
                  </span>
                </div>
                <input
                  v-model.number="distModal.manualMap[b.id_batch]"
                  type="number"
                  min="0"
                  :max="b.jumlah_sisa"
                  class="w-24 px-2 py-1 rounded-lg bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num text-right"
                />
              </div>
              <div class="flex justify-between font-mono-num text-[11px]">
                <span>Total Alokasi Manual:</span>
                <strong :class="manualAllocTotal === Number(distModal.jumlah) ? 'text-[#4f8a12]' : 'text-[#d93829]'">
                  {{ manualAllocTotal }} / {{ distModal.jumlah }}
                </strong>
              </div>
              <div>
                <label class="block font-mono-num uppercase text-[10px] text-[#d93829] font-semibold mb-1">
                  Alasan Pemilihan Manual (Wajib Diisi untuk Catatan Riwayat)
                </label>
                <input
                  v-model="distModal.alasan_override"
                  type="text"
                  placeholder="Contoh: Palet batch di jalur muat depan untuk evakuasi mendesak..."
                  class="w-full px-3 py-2 rounded-xl bg-white border border-[#d93829]/40"
                />
              </div>
            </div>
          </div>

          <div class="flex justify-end gap-2 pt-2">
            <button type="button" @click="distModal.open = false" class="px-4 py-2 rounded-lg bg-[#e7ebe8] font-mono-num uppercase text-[11px]">
              Batal
            </button>
            <button
              type="button"
              :disabled="submitting || !distModal.fefoData || distModal.fefoData.shortfall > 0"
              @click="submitDistribution"
              class="px-5 py-2 rounded-lg bg-[#10291a] hover:bg-[#2c4434] disabled:opacity-45 text-white font-mono-num uppercase text-[11px] font-semibold inline-flex items-center gap-1.5"
            >
              <CheckCircle2 class="w-3.5 h-3.5 text-[#c6f35c]" />
              {{ submitting ? 'Memproses...' : 'Kirim & Terbitkan Surat Jalan' }}
            </button>
          </div>
        </div>
      </div>

      <!-- ==================== MODAL: KONFIRMASI TRANSFER MASUK ==================== -->
      <div
        v-if="transferConfirmModal.open"
        class="print:hidden fixed inset-0 z-50 bg-[#10291a]/45 backdrop-blur-sm flex items-center justify-center p-4"
        @click.self="transferConfirmModal.open = false"
      >
        <div class="w-full max-w-md rounded-[22px] bg-white border border-[#10291a]/15 p-6 shadow-2xl space-y-4 text-xs">
          <div class="flex items-center justify-between pb-2 border-b border-[#10291a]/10">
            <h3 class="font-display text-base font-semibold">Konfirmasi Transfer {{ transferConfirmModal.shipment?.no_surat_jalan }}</h3>
            <button type="button" @click="transferConfirmModal.open = false"><X class="w-4 h-4" /></button>
          </div>
          <p class="text-[#2c4434]/80">
            Jumlah dikirim: <strong class="font-mono-num text-[#10291a]">{{ transferConfirmModal.shipment?.total_dikirim }} {{ transferConfirmModal.shipment?.satuan_nama }}</strong>.
            Sekali disimpan, konfirmasi bersifat permanen.
          </p>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-mono-num uppercase text-[10px] mb-1">Jumlah Baik</label>
              <input v-model.number="transferConfirmModal.jumlah_baik" type="number" min="0" class="w-full px-3 py-2 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num" />
            </div>
            <div>
              <label class="block font-mono-num uppercase text-[10px] mb-1">Jumlah Rusak</label>
              <input v-model.number="transferConfirmModal.jumlah_rusak" type="number" min="0" class="w-full px-3 py-2 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num" />
            </div>
          </div>
          <div>
            <label class="block font-mono-num uppercase text-[10px] mb-1">Catatan Kondisi</label>
            <textarea v-model="transferConfirmModal.catatan_kondisi" rows="2" class="w-full px-3 py-2 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15" />
          </div>
          <div class="flex justify-end gap-2">
            <button type="button" @click="transferConfirmModal.open = false" class="px-4 py-2 rounded-lg bg-[#e7ebe8] font-mono-num uppercase text-[11px]">Batal</button>
            <button type="button" :disabled="submitting" @click="submitTransferConfirm" class="px-4 py-2 rounded-lg bg-[#10291a] text-[#c6f35c] font-mono-num uppercase text-[11px] font-semibold">
              Simpan Konfirmasi
            </button>
          </div>
        </div>
      </div>

      <!-- ==================== PRINTABLE SURAT JALAN MODAL (BR-34) ==================== -->
      <div
        v-if="suratJalanModal"
        class="fixed inset-0 z-50 bg-[#10291a]/50 backdrop-blur-sm flex items-center justify-center p-4 print:static print:bg-white print:p-0"
        @click.self="suratJalanModal = null"
      >
        <div class="w-full max-w-2xl rounded-[22px] bg-white border border-[#10291a]/15 p-7 shadow-2xl space-y-5 print:shadow-none print:border-none print:rounded-none">
          <div class="flex items-start justify-between border-b-2 border-[#10291a] pb-4">
            <div>
              <div class="font-mono-num text-[11px] uppercase tracking-[0.16em] text-[#4f8a12] font-semibold">
                SIGRA · SURAT JALAN DISTRIBUSI LOGISTIK BENCANA
              </div>
              <h2 class="font-display text-2xl font-bold text-[#10291a] mt-1 font-mono-num">
                {{ suratJalanModal.no_surat_jalan }}
              </h2>
              <div class="text-xs text-[#2c4434] mt-0.5">Tanggal Kirim: {{ suratJalanModal.tgl_kirim }}</div>
            </div>
            <div class="flex items-center gap-2 print:hidden">
              <button
                type="button"
                @click="printSuratJalan"
                class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#10291a] text-[#c6f35c] font-mono-num uppercase text-[11px] font-semibold"
              >
                <Printer class="w-3.5 h-3.5" /> Cetak
              </button>
              <button type="button" @click="suratJalanModal = null" class="p-2 rounded-lg hover:bg-[#e7ebe8]">
                <X class="w-4 h-4" />
              </button>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-4 text-xs">
            <div class="p-3.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/10">
              <div class="font-mono-num text-[10px] uppercase text-[#2c4434]/60">Gudang Asal</div>
              <div class="font-semibold text-sm text-[#10291a] mt-0.5">{{ suratJalanModal.nama_gudang_asal }}</div>
              <div class="text-[#2c4434]/80 mt-0.5">{{ suratJalanModal.alamat_gudang_asal }}</div>
              <div class="text-[11px] text-[#2c4434]/70 mt-1">Petugas: {{ suratJalanModal.nama_petugas_gudang }}</div>
            </div>
            <div class="p-3.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/10">
              <div class="font-mono-num text-[10px] uppercase text-[#2c4434]/60">
                {{ suratJalanModal.jenis_distribusi === 'transfer_gudang' ? 'Gudang Tujuan' : 'Posko Tujuan' }}
              </div>
              <div class="font-semibold text-sm text-[#10291a] mt-0.5">{{ suratJalanModal.tujuan_nama }}</div>
              <div class="text-[#2c4434]/80 mt-0.5">{{ suratJalanModal.tujuan_alamat }}</div>
              <div class="text-[11px] text-[#2c4434]/70 mt-1">
                Status: <strong class="uppercase font-mono-num">{{ suratJalanModal.status }}</strong>
              </div>
            </div>
          </div>

          <table class="w-full text-left border-collapse text-xs border border-[#10291a]/15">
            <thead>
              <tr class="bg-[#f6f7f4] font-mono-num uppercase text-[10px] text-[#2c4434] border-b border-[#10291a]/15">
                <th class="py-2.5 px-3">Kode Batch</th>
                <th class="py-2.5 px-3">Komoditas</th>
                <th class="py-2.5 px-3">Kedaluwarsa</th>
                <th class="py-2.5 px-3 text-right">Jumlah</th>
                <th class="py-2.5 px-3">Metode Pemilihan</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#10291a]/10">
              <tr v-for="item in suratJalanModal.items" :key="item.id_batch">
                <td class="py-2.5 px-3 font-mono-num font-semibold">{{ item.id_batch }}</td>
                <td class="py-2.5 px-3">{{ item.nama_komoditas }}</td>
                <td class="py-2.5 px-3 font-mono-num">{{ item.tgl_kedaluwarsa || 'Tanpa Kedaluwarsa' }}</td>
                <td class="py-2.5 px-3 text-right font-mono-num font-semibold">{{ item.jumlah_dikirim }} {{ item.nama_satuan }}</td>
                <td class="py-2.5 px-3 text-[11px]">
                  <span v-if="item.is_override_fefo" class="text-[#d97706] font-medium">Manual: {{ item.alasan_override }}</span>
                  <span v-else class="text-[#4f8a12]">Otomatis (Kedaluwarsa Terdekat)</span>
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr class="bg-[#f6f7f4] font-semibold border-t border-[#10291a]/15">
                <td colspan="3" class="py-2.5 px-3 text-right">Total Dikirim</td>
                <td class="py-2.5 px-3 text-right font-mono-num">{{ suratJalanModal.total_dikirim }} {{ suratJalanModal.satuan_nama }}</td>
                <td />
              </tr>
            </tfoot>
          </table>

          <div class="grid grid-cols-2 gap-8 pt-6 text-center text-xs text-[#2c4434]">
            <div>
              <div>Petugas Gudang Pengirim</div>
              <div class="h-14" />
              <div class="border-t border-[#10291a]/30 pt-1 font-semibold text-[#10291a]">{{ suratJalanModal.nama_petugas_gudang }}</div>
            </div>
            <div>
              <div>Penerima ({{ suratJalanModal.tujuan_nama }})</div>
              <div class="h-14" />
              <div class="border-t border-[#10291a]/30 pt-1 font-semibold text-[#10291a]">Tanda Tangan &amp; Stempel</div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
