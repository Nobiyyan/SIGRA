<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Edit3,
  LayoutDashboard,
  Lock,
  LogOut,
  Map as MapIcon,
  Plus,
  RefreshCw,
  ShieldAlert,
  Tent,
  Truck,
  Users,
  X,
  XCircle,
} from 'lucide-vue-next'
import {
  cancelPoskoRequestApi,
  confirmPoskoDeliveryApi,
  createPoskoRequestApi,
  fetchPoskoDashboardApi,
  recordRefugeeUpdateApi,
  updatePoskoRequestApi,
} from '../api/poskoApi.js'
import DashboardMapHighlight from '../components/DashboardMapHighlight.vue'
import { fetchSigraOverview, apiErrorMessage } from '../api/sigraApi.js'
import { useAuthStore } from '../stores/auth'

const router = useRouter()
const auth = useAuthStore()
const isPosko = computed(() => auth.user?.peran === 'petugas_posko')
const isGudang = computed(() => auth.user?.peran === 'petugas_gudang')

const activeTab = ref('dashboard') // 'dashboard' | 'requests' | 'confirmations' | 'refugees'
const loading = ref(false)
const submitting = ref(false)
const showNotif = ref(false)
const toast = ref({ type: 'ok', text: '' })

const dashboard = ref(null)
const mapLocations = ref([])
const mapRoutes = ref([])

// Tab 2: Needs Request form & inline edit state
const reqForm = ref({
  id_komoditas: '',
  jumlah_diminta: 100,
})
const editModal = ref({
  open: false,
  req: null,
  id_komoditas: '',
  jumlah_diminta: 1,
})

// Tab 3: Immutable Receipt Confirmation Modal
const confirmModal = ref({
  open: false,
  shipment: null,
  jumlah_baik: 0,
  jumlah_rusak: 0,
  catatan_kondisi: '',
})

// Tab 4: Aggregate Refugee Update Form (BR-42: no NIK/identity)
const refugeeForm = ref({
  jumlah_dewasa: 0,
  jumlah_anak: 0,
  jumlah_bayi: 0,
  jumlah_lansia: 0,
})

const activeCommoditySet = computed(() => new Set(dashboard.value?.activeCommodityIds || []))

const refugeePreviewTotal = computed(
  () =>
    (Number(refugeeForm.value.jumlah_dewasa) || 0) +
    (Number(refugeeForm.value.jumlah_anak) || 0) +
    (Number(refugeeForm.value.jumlah_bayi) || 0) +
    (Number(refugeeForm.value.jumlah_lansia) || 0)
)

const refugeePreviewRentan = computed(
  () => (Number(refugeeForm.value.jumlah_bayi) || 0) + (Number(refugeeForm.value.jumlah_lansia) || 0)
)

const confirmWillHaveDiscrepancy = computed(() => {
  const s = confirmModal.value.shipment
  if (!s) return false
  const baik = Number(confirmModal.value.jumlah_baik) || 0
  const rusak = Number(confirmModal.value.jumlah_rusak) || 0
  return baik + rusak !== s.total_dikirim || rusak > 0
})

function notifyToast(text, type = 'ok') {
  toast.value = { type, text }
  setTimeout(() => {
    if (toast.value.text === text) toast.value = { type: 'ok', text: '' }
  }, 4200)
}

async function loadAll() {
  if (!isPosko.value) return
  loading.value = true
  try {
    const [data, overview] = await Promise.all([
      fetchPoskoDashboardApi(),
      fetchSigraOverview().catch(() => ({ locations: [], routes: [] })),
    ])
    dashboard.value = data
    mapLocations.value = overview.locations || []
    mapRoutes.value = overview.routes || []

    // Pre-select first commodity that does NOT already have an active request (BR-27)
    const activeSet = new Set(data.activeCommodityIds || [])
    const firstAvailable = (data.commodities || []).find((c) => !activeSet.has(c.id_komoditas))
    if (!reqForm.value.id_komoditas || activeSet.has(reqForm.value.id_komoditas)) {
      reqForm.value.id_komoditas = firstAvailable?.id_komoditas || ''
    }

    // Pre-fill refugee form from latest record
    if (data.refugees?.latest) {
      refugeeForm.value = {
        jumlah_dewasa: data.refugees.latest.jumlah_dewasa,
        jumlah_anak: data.refugees.latest.jumlah_anak,
        jumlah_bayi: data.refugees.latest.jumlah_bayi,
        jumlah_lansia: data.refugees.latest.jumlah_lansia,
      }
    }
  } catch (err) {
    notifyToast(apiErrorMessage(err, 'Gagal memuat data posko'), 'err')
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  await auth.refresh()
  if (isPosko.value) {
    await loadAll()
  }
})

async function submitCreateRequest() {
  if (!dashboard.value?.posko?.can_create_request) {
    notifyToast('Masa tanggap bencana sudah selesai, tidak dapat mengajukan permintaan baru.', 'err')
    return
  }
  if (!reqForm.value.id_komoditas) {
    notifyToast('Pilih jenis barang yang belum memiliki permintaan aktif.', 'err')
    return
  }
  submitting.value = true
  try {
    const res = await createPoskoRequestApi({
      id_komoditas: reqForm.value.id_komoditas,
      jumlah_diminta: Number(reqForm.value.jumlah_diminta),
    })
    notifyToast(`Permintaan ${res.id_permintaan} berhasil diajukan · Audit ${res.audit_id}`)
    reqForm.value.jumlah_diminta = 100
    await loadAll()
  } catch (err) {
    notifyToast(apiErrorMessage(err, 'Gagal mengajukan permintaan'), 'err')
  } finally {
    submitting.value = false
  }
}

function openEditModal(req) {
  editModal.value = {
    open: true,
    req,
    id_komoditas: req.id_komoditas,
    jumlah_diminta: req.jumlah_diminta,
  }
}

async function submitEditRequest() {
  submitting.value = true
  try {
    const res = await updatePoskoRequestApi(editModal.value.req.id_permintaan, {
      id_komoditas: editModal.value.id_komoditas,
      jumlah_diminta: Number(editModal.value.jumlah_diminta),
    })
    notifyToast(`Permintaan ${res.id_permintaan} diperbarui · Audit ${res.audit_id}`)
    editModal.value.open = false
    await loadAll()
  } catch (err) {
    notifyToast(apiErrorMessage(err, 'Gagal mengubah permintaan'), 'err')
  } finally {
    submitting.value = false
  }
}

async function handleCancelRequest(req) {
  submitting.value = true
  try {
    const res = await cancelPoskoRequestApi(req.id_permintaan)
    notifyToast(`Permintaan ${res.id_permintaan} dibatalkan · Audit ${res.audit_id}`)
    await loadAll()
  } catch (err) {
    notifyToast(apiErrorMessage(err, 'Gagal membatalkan permintaan'), 'err')
  } finally {
    submitting.value = false
  }
}

function openConfirmModal(ship) {
  confirmModal.value = {
    open: true,
    shipment: ship,
    jumlah_baik: ship.total_dikirim,
    jumlah_rusak: 0,
    catatan_kondisi: '',
  }
}

async function submitConfirmDelivery() {
  const m = confirmModal.value
  const total = (Number(m.jumlah_baik) || 0) + (Number(m.jumlah_rusak) || 0)
  if (total > m.shipment.total_dikirim) {
    notifyToast(`Total baik + rusak (${total}) tidak boleh melebihi jumlah dikirim (${m.shipment.total_dikirim})`, 'err')
    return
  }
  submitting.value = true
  try {
    const res = await confirmPoskoDeliveryApi(m.shipment.no_surat_jalan, {
      jumlah_baik: Number(m.jumlah_baik),
      jumlah_rusak: Number(m.jumlah_rusak),
      catatan_kondisi: m.catatan_kondisi,
    })
    notifyToast(
      `Konfirmasi ${res.id_konfirmasi} tersimpan (status: ${res.status})${res.has_discrepancy ? ' — Admin diberi notifikasi selisih' : ''} · Audit ${res.audit_id}`
    )
    confirmModal.value.open = false
    await loadAll()
  } catch (err) {
    notifyToast(apiErrorMessage(err, 'Gagal menyimpan konfirmasi penerimaan'), 'err')
  } finally {
    submitting.value = false
  }
}

async function submitRefugeeUpdate() {
  submitting.value = true
  try {
    const res = await recordRefugeeUpdateApi({
      jumlah_dewasa: Number(refugeeForm.value.jumlah_dewasa),
      jumlah_anak: Number(refugeeForm.value.jumlah_anak),
      jumlah_bayi: Number(refugeeForm.value.jumlah_bayi),
      jumlah_lansia: Number(refugeeForm.value.jumlah_lansia),
    })
    notifyToast(`Data pengungsi ${res.id_data_pengungsi} diperbarui (total ${res.total_pengungsi} jiwa) · Audit ${res.audit_id}`)
    await loadAll()
  } catch (err) {
    notifyToast(apiErrorMessage(err, 'Gagal memperbarui data pengungsi'), 'err')
  } finally {
    submitting.value = false
  }
}

function handleMapAction(actionTab) {
  if (actionTab === 'distribution' || actionTab === 'warehouse') {
    activeTab.value = 'requests'
  }
}

function handleLogout() {
  auth.logout()
  router.push('/')
}
</script>

<template>
  <div class="min-h-screen bg-[#e7ebe8] text-[#10291a]">
    <!-- ==================== RBAC ACCESS GUARD ==================== -->
    <div v-if="!isPosko" class="min-h-screen flex items-center justify-center p-6">
      <div class="max-w-md w-full rounded-[22px] bg-white border border-[#10291a]/12 p-7 text-center shadow-xl space-y-4">
        <div class="w-12 h-12 rounded-2xl bg-[#10291a] text-[#c6f35c] flex items-center justify-center mx-auto">
          <ShieldAlert class="w-6 h-6" />
        </div>
        <span class="chip">Khusus Petugas Posko</span>
        <h1 class="font-display text-2xl font-medium text-[#10291a]">Akses Portal Posko Terbatas</h1>
        <p class="text-sm text-[#2c4434]/80">
          <template v-if="auth.isLoggedIn">
            Anda saat ini masuk sebagai <strong>{{ auth.user?.namaLengkap }}</strong> ({{ auth.user?.peran }}).
            Halaman ini hanya dapat diakses oleh <strong>Petugas Posko</strong>.
          </template>
          <template v-else>
            Silakan login menggunakan akun <strong>Petugas Posko</strong> untuk mengajukan permintaan kebutuhan, konfirmasi penerimaan barang, dan memperbarui data pengungsi.
          </template>
        </p>
        <div class="flex flex-wrap justify-center gap-2 pt-2">
          <button
            type="button"
            @click="router.push('/login?role=posko&redirect=/posko')"
            class="px-5 py-2.5 rounded-lg bg-[#10291a] text-white font-mono-num uppercase tracking-wider text-xs font-medium hover:bg-[#2c4434]"
          >
            Login Petugas Posko
          </button>
          <button
            v-if="isGudang"
            type="button"
            @click="router.push('/gudang')"
            class="px-5 py-2.5 rounded-lg bg-[#c6f35c] text-[#10291a] font-mono-num uppercase tracking-wider text-xs font-semibold"
          >
            Ke Portal Gudang Saya
          </button>
        </div>
      </div>
    </div>

    <!-- ==================== PETUGAS POSKO WORKSPACE ==================== -->
    <template v-else>
      <header class="sticky top-0 z-40 bg-[#e7ebe8]/90 backdrop-blur-xl border-b border-[#10291a]/10">
        <div class="max-w-7xl mx-auto px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <button type="button" @click="activeTab = 'dashboard'" class="inline-flex items-center gap-2">
              <svg viewBox="0 0 32 32" width="24" height="24" class="text-[#10291a]">
                <path d="M16 2l12 7v14l-12 7-12-7V9z" fill="currentColor" />
                <path d="M16 8c-4 4-5 9-1 16 1-5 4-9 8-11-3 0-5 1-7 3 0-3 0-5 0-8z" fill="#c6f35c" />
              </svg>
              <span class="font-display text-lg font-semibold tracking-tight">SIGRA</span>
            </button>
            <span class="text-[#10291a]/20">/</span>
            <span class="chip">6.3 Petugas Posko</span>
            <span v-if="dashboard?.posko" class="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-[#10291a]">
              <Tent class="w-3.5 h-3.5 text-[#4f8a12]" />
              {{ dashboard.posko.nama_posko }}
              <span class="font-mono-num text-[11px] text-[#2c4434]/65">({{ dashboard.posko.id_posko }})</span>
            </span>
          </div>

          <div class="flex items-center gap-2 relative">
            <button
              type="button"
              @click="router.push('/peta')"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full moss-glass text-[11px] font-mono-num uppercase tracking-wider text-[#10291a] hover:bg-white"
            >
              <MapIcon class="w-3.5 h-3.5 text-[#4f8a12]" />
              Peta 2D/3D
            </button>

            <button
              type="button"
              @click="loadAll"
              class="w-9 h-9 rounded-full moss-glass flex items-center justify-center text-[#10291a] hover:bg-white"
            >
              <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': loading }" />
            </button>

            <button
              type="button"
              @click="showNotif = !showNotif"
              class="relative w-9 h-9 rounded-full moss-glass flex items-center justify-center text-[#10291a] hover:bg-white"
            >
              <Bell class="w-4 h-4" />
              <span
                v-if="(dashboard?.notifications || []).some((n) => Number(n.is_dibaca) === 0)"
                class="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-[#d93829]"
              />
            </button>

            <div class="hidden sm:flex items-center gap-2 pl-2 pr-3 py-1 rounded-full moss-glass text-xs">
              <span class="w-6 h-6 rounded-full bg-[#10291a] text-[#c6f35c] flex items-center justify-center font-mono-num text-[10px] font-bold">
                PP
              </span>
              <span class="font-medium">{{ auth.user?.namaLengkap }}</span>
            </div>

            <button
              type="button"
              @click="handleLogout"
              class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#10291a] text-white text-[11px] font-mono-num uppercase tracking-wider hover:bg-[#2c4434]"
            >
              <LogOut class="w-3.5 h-3.5 text-[#c6f35c]" />
              Keluar
            </button>

            <!-- Notifications Popover -->
            <div
              v-if="showNotif"
              class="absolute right-0 top-12 w-80 sm:w-96 rounded-2xl moss-glass-strong p-3 space-y-2 z-50"
            >
              <div class="flex items-center justify-between pb-1.5 border-b border-[#10291a]/10">
                <span class="text-xs font-semibold">Notifikasi Posko Anda</span>
                <button type="button" @click="showNotif = false"><X class="w-4 h-4" /></button>
              </div>
              <div class="max-h-72 overflow-y-auto moss-scroll space-y-1.5">
                <div
                  v-for="n in dashboard?.notifications || []"
                  :key="n.id_notifikasi"
                  class="p-2.5 rounded-xl bg-white border border-[#10291a]/10 text-xs"
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono-num text-[10px] uppercase text-[#4f8a12] font-semibold">{{ n.jenis_notifikasi }}</span>
                    <span class="font-mono-num text-[10px] text-[#2c4434]/55">{{ n.waktu_kirim }}</span>
                  </div>
                  <p class="text-[#2c4434] mt-1 leading-relaxed">{{ n.pesan }}</p>
                </div>
                <p v-if="(dashboard?.notifications || []).length === 0" class="text-xs text-center py-4 text-[#2c4434]/60">
                  Belum ada notifikasi.
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- Tabs -->
        <div class="max-w-7xl mx-auto px-5 pb-3 flex flex-wrap gap-1.5">
          <button
            v-for="tab in [
              { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { id: 'requests', label: `Permintaan Kebutuhan (${dashboard?.metrics?.active_requests_count || 0})`, icon: ClipboardList },
              { id: 'confirmations', label: `Konfirmasi Penerimaan (${dashboard?.metrics?.in_transit_count || 0})`, icon: ClipboardCheck },
              { id: 'refugees', label: 'Pendataan Pengungsi', icon: Users },
            ]"
            :key="tab.id"
            type="button"
            @click="activeTab = tab.id"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-mono-num uppercase tracking-wider transition-colors"
            :class="
              activeTab === tab.id
                ? 'bg-[#10291a] text-[#c6f35c] font-semibold'
                : 'bg-white/75 text-[#2c4434] border border-[#10291a]/10 hover:bg-white'
            "
          >
            <component :is="tab.icon" class="w-3.5 h-3.5" />
            {{ tab.label }}
          </button>
        </div>
      </header>

      <main class="max-w-7xl mx-auto px-5 py-6 space-y-6">
        <!-- Toast -->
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

        <!-- ==================== TAB 1: DASHBOARD POSKO ==================== -->
        <template v-if="activeTab === 'dashboard' && dashboard">
          <!-- Map Highlight (Primary Visual Centerpiece) -->
          <DashboardMapHighlight
            :badge="`Peta Lokasi Posko · ${dashboard.posko.id_posko}`"
            :title="`Peta 3D Posko — ${dashboard.posko.nama_posko}`"
            subtitle="Pantau posisi posko Anda, gudang penyuplai terdekat, dan status jalur pengiriman bantuan yang sedang menuju posko."
            :locations="mapLocations"
            :routes="mapRoutes"
            :focus-id="dashboard.posko.id_posko"
            role-id="posko"
            default-mode="3d"
            @open-action="handleMapAction"
          />

          <!-- Context Banner -->
          <div class="rounded-2xl bg-white border border-[#10291a]/10 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="chip">{{ dashboard.posko.nama_bencana }}</span>
                <span class="px-2.5 py-0.5 rounded bg-[#e7ebe8] font-mono-num text-[10.5px] uppercase font-semibold">
                  Status Bencana: {{ dashboard.posko.status_bencana }}
                </span>
              </div>
              <h1 class="font-display text-2xl font-semibold text-[#10291a] mt-2">{{ dashboard.posko.nama_posko }}</h1>
              <p class="text-xs text-[#2c4434]/75 mt-0.5">{{ dashboard.posko.alamat }} · Kapasitas {{ dashboard.posko.kapasitas_pengungsi }} jiwa</p>
            </div>
            <div v-if="dashboard.refugees.is_stale" class="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-[#b45309] flex items-center gap-2">
              <Clock class="w-4 h-4 shrink-0" />
              <span>Data pengungsi belum diperbarui lebih dari {{ dashboard.refugees.stale_limit_hours }} jam</span>
              <button type="button" @click="activeTab = 'refugees'" class="underline font-semibold ml-1">Perbarui</button>
            </div>
          </div>

          <!-- 4 KPI Cards -->
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div class="rounded-2xl bg-[#10291a] text-white p-5">
              <div class="flex items-center justify-between font-mono-num text-[10.5px] uppercase tracking-wider text-white/70">
                <span>Tingkat Pemenuhan Bantuan</span>
                <span
                  class="px-2 py-0.5 rounded text-[10px] font-bold"
                  :class="{
                    'bg-[#c6f35c] text-[#10291a]': dashboard.metrics.status_peta === 'aman',
                    'bg-amber-400 text-[#10291a]': dashboard.metrics.status_peta === 'menipis',
                    'bg-[#d93829] text-white': dashboard.metrics.status_peta === 'kritis',
                  }"
                >
                  {{ dashboard.metrics.status_peta }}
                </span>
              </div>
              <div class="font-mono-num text-3xl font-semibold text-[#c6f35c] mt-2">
                {{ dashboard.metrics.fulfillment_pct }}%
              </div>
              <div class="text-xs text-white/70 mt-1">
                {{ dashboard.metrics.active_received_good_sum }} baik / {{ dashboard.metrics.active_requested_sum }} diminta
              </div>
            </div>

            <div class="rounded-2xl bg-white border border-[#10291a]/10 p-5">
              <div class="font-mono-num text-[10.5px] uppercase tracking-wider text-[#2c4434]/70">Permintaan Aktif</div>
              <div class="font-mono-num text-3xl font-semibold text-[#10291a] mt-2">
                {{ dashboard.metrics.active_requests_count }}
              </div>
              <div class="text-xs text-[#2c4434]/70 mt-1">Diajukan / disetujui / parsial</div>
            </div>

            <div class="rounded-2xl bg-white border border-[#10291a]/10 p-5">
              <div class="flex items-center justify-between font-mono-num text-[10.5px] uppercase tracking-wider text-[#2c4434]/70">
                <span>Kiriman Menuju Posko</span>
                <Truck class="w-4 h-4 text-[#4f8a12]" />
              </div>
              <div class="font-mono-num text-3xl font-semibold text-[#10291a] mt-2">
                {{ dashboard.metrics.in_transit_count }}
              </div>
              <div class="text-xs text-[#2c4434]/70 mt-1">
                Menunggu konfirmasi · {{ dashboard.metrics.selisih_count }} selisih
              </div>
            </div>

            <div class="rounded-2xl bg-white border border-[#10291a]/10 p-5">
              <div class="flex items-center justify-between font-mono-num text-[10.5px] uppercase tracking-wider text-[#2c4434]/70">
                <span>Pengungsi Saat Ini</span>
                <Users class="w-4 h-4 text-[#4f8a12]" />
              </div>
              <div class="font-mono-num text-3xl font-semibold text-[#10291a] mt-2">
                {{ dashboard.refugees.latest?.total_pengungsi?.toLocaleString('id-ID') || 0 }}
              </div>
              <div class="text-xs text-[#2c4434]/70 mt-1">
                Rentan: {{ dashboard.refugees.latest?.total_rentan || 0 }} jiwa (bayi+lansia)
              </div>
            </div>
          </div>

          <!-- Quick Action Split: Pending Deliveries & Active Requests -->
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section class="rounded-2xl bg-white border border-[#10291a]/10 p-5 space-y-3">
              <div class="flex items-center justify-between">
                <h2 class="font-display text-base font-semibold">Kiriman Menunggu Konfirmasi</h2>
                <button type="button" @click="activeTab = 'confirmations'" class="text-xs font-mono-num uppercase text-[#4f8a12] font-semibold">
                  Semua →
                </button>
              </div>
              <div class="space-y-2">
                <div
                  v-for="s in dashboard.shipments.filter((x) => x.status === 'dikirim')"
                  :key="s.no_surat_jalan"
                  class="rounded-xl bg-[#f6f7f4] border border-[#10291a]/10 p-3.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div class="font-mono-num font-bold">{{ s.no_surat_jalan }}</div>
                    <div class="font-semibold text-[#10291a] mt-0.5">{{ s.komoditas_nama }} · {{ s.total_dikirim }} {{ s.satuan_nama }}</div>
                    <div class="text-[#2c4434]/70">Dari {{ s.nama_gudang_asal }}</div>
                  </div>
                  <button
                    type="button"
                    @click="openConfirmModal(s)"
                    class="px-3 py-1.5 rounded-lg bg-[#10291a] text-[#c6f35c] font-mono-num uppercase text-[10.5px] font-semibold"
                  >
                    Konfirmasi
                  </button>
                </div>
                <p v-if="dashboard.shipments.filter((x) => x.status === 'dikirim').length === 0" class="text-xs text-[#2c4434]/60 py-6 text-center">
                  Tidak ada kiriman dalam perjalanan saat ini.
                </p>
              </div>
            </section>

            <section class="rounded-2xl bg-white border border-[#10291a]/10 p-5 space-y-3">
              <div class="flex items-center justify-between">
                <h2 class="font-display text-base font-semibold">Ringkasan Permintaan Posko</h2>
                <button type="button" @click="activeTab = 'requests'" class="text-xs font-mono-num uppercase text-[#4f8a12] font-semibold">
                  Kelola →
                </button>
              </div>
              <div class="space-y-2">
                <div
                  v-for="r in dashboard.requests.slice(0, 5)"
                  :key="r.id_permintaan"
                  class="rounded-xl bg-[#f6f7f4] border border-[#10291a]/10 p-3 text-xs flex items-center justify-between gap-2"
                >
                  <div>
                    <div class="font-semibold text-[#10291a]">{{ r.nama_komoditas }} ({{ r.jumlah_diminta }} {{ r.nama_satuan }})</div>
                    <div class="font-mono-num text-[10.5px] text-[#2c4434]/70">
                      {{ r.id_permintaan }} · Diterima baik: {{ r.total_diterima_baik }} ({{ r.fulfillment_pct }}%)
                    </div>
                  </div>
                  <span class="px-2 py-0.5 rounded bg-white border border-[#10291a]/15 font-mono-num text-[10px] uppercase">
                    {{ r.status }}
                  </span>
                </div>
              </div>
            </section>
          </div>
        </template>

        <!-- ==================== TAB 2: PERMINTAAN KEBUTUHAN ==================== -->
        <template v-else-if="activeTab === 'requests' && dashboard">
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section class="lg:col-span-4 rounded-2xl bg-white border border-[#10291a]/10 p-6 h-fit">
              <span class="chip">Pengajuan Kebutuhan Posko</span>
              <h2 class="font-display text-lg font-semibold mt-3">Ajukan Permintaan Kebutuhan</h2>
              <p class="text-xs text-[#2c4434]/75 mt-1">
                Maksimal 1 permintaan aktif per komoditas per posko. Permintaan dapat diubah/dibatalkan selama status masih <strong>diajukan</strong>.
              </p>

              <div
                v-if="!dashboard.posko.can_create_request"
                class="mt-4 rounded-xl bg-[#d93829]/10 border border-[#d93829]/30 p-3 text-xs text-[#d93829] font-medium"
              >
                Status bencana sudah <strong>selesai</strong> — pengajuan permintaan baru dinonaktifkan.
              </div>

              <form v-else class="mt-5 space-y-4 text-xs" @submit.prevent="submitCreateRequest">
                <div>
                  <label class="block font-mono-num uppercase text-[10.5px] text-[#2c4434]/75 mb-1.5">Komoditas</label>
                  <select
                    v-model="reqForm.id_komoditas"
                    required
                    class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15"
                  >
                    <option value="">-- Pilih Komoditas --</option>
                    <option
                      v-for="c in dashboard.commodities"
                      :key="c.id_komoditas"
                      :value="c.id_komoditas"
                      :disabled="activeCommoditySet.has(c.id_komoditas)"
                    >
                      {{ c.nama_komoditas }} ({{ c.nama_satuan }}){{ activeCommoditySet.has(c.id_komoditas) ? ' — Sudah ada permintaan aktif' : '' }}
                    </option>
                  </select>
                </div>

                <div>
                  <label class="block font-mono-num uppercase text-[10.5px] text-[#2c4434]/75 mb-1.5">Jumlah Diminta (&gt; 0)</label>
                  <input
                    v-model.number="reqForm.jumlah_diminta"
                    type="number"
                    min="1"
                    required
                    class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num"
                  />
                </div>

                <button
                  type="submit"
                  :disabled="submitting"
                  class="w-full py-3 rounded-lg bg-[#10291a] hover:bg-[#2c4434] disabled:opacity-50 text-white font-mono-num uppercase tracking-wider text-xs font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <Plus class="w-4 h-4 text-[#c6f35c]" />
                  {{ submitting ? 'Mengajukan...' : 'Ajukan Permintaan' }}
                </button>
              </form>
            </section>

            <section class="lg:col-span-8 rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
              <div class="px-5 py-4 border-b border-[#10291a]/10 bg-[#f6f7f4]/70 flex items-center justify-between">
                <h3 class="font-display font-semibold text-base">Daftar Permintaan {{ dashboard.posko.nama_posko }}</h3>
                <span class="font-mono-num text-[11px] text-[#2c4434]/70">{{ dashboard.requests.length }} total</span>
              </div>

              <div class="divide-y divide-[#10291a]/10">
                <div
                  v-for="r in dashboard.requests"
                  :key="r.id_permintaan"
                  class="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-[#f6f7f4]/50"
                >
                  <div class="space-y-1 text-xs">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="font-mono-num font-bold text-[#10291a]">{{ r.id_permintaan }}</span>
                      <span
                        class="px-2 py-0.5 rounded font-mono-num text-[10px] uppercase font-semibold"
                        :class="{
                          'bg-amber-100 text-[#b45309]': r.status === 'diajukan',
                          'bg-[#c6f35c]/60 text-[#10291a]': r.status === 'disetujui' || r.status === 'dipenuhi',
                          'bg-sky-100 text-sky-800': r.status === 'dipenuhi sebagian',
                          'bg-[#d93829]/15 text-[#d93829]': r.status === 'ditolak',
                          'bg-[#e7ebe8] text-[#2c4434]/65': r.status === 'dibatalkan',
                        }"
                      >
                        {{ r.status }}
                      </span>
                      <span class="font-mono-num text-[10.5px] text-[#2c4434]/60">{{ r.tgl_pengajuan }}</span>
                    </div>
                    <div class="text-sm font-semibold text-[#10291a]">
                      {{ r.nama_komoditas }} · {{ r.jumlah_diminta }} {{ r.nama_satuan }}
                    </div>
                    <div class="text-[#2c4434]/75">
                      Dikirim: <strong class="font-mono-num">{{ r.total_dikirim }}</strong> ·
                      Diterima Baik: <strong class="font-mono-num text-[#4f8a12]">{{ r.total_diterima_baik }} ({{ r.fulfillment_pct }}%)</strong>
                    </div>
                    <div v-if="r.alasan_tolak" class="text-[#d93829]">Alasan tolak admin: {{ r.alasan_tolak }}</div>
                  </div>

                  <div class="flex items-center gap-2">
                    <template v-if="r.can_edit">
                      <button
                        type="button"
                        @click="openEditModal(r)"
                        class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#e7ebe8] hover:bg-[#10291a] hover:text-white font-mono-num uppercase text-[10.5px] transition-colors"
                      >
                        <Edit3 class="w-3 h-3" /> Ubah
                      </button>
                      <button
                        type="button"
                        :disabled="submitting"
                        @click="handleCancelRequest(r)"
                        class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#d93829]/10 hover:bg-[#d93829] text-[#d93829] hover:text-white font-mono-num uppercase text-[10.5px] transition-colors"
                      >
                        <XCircle class="w-3 h-3" /> Batalkan
                      </button>
                    </template>
                    <span v-else class="inline-flex items-center gap-1 text-[10.5px] font-mono-num text-[#2c4434]/50">
                      <Lock class="w-3 h-3" /> Sudah Diproses
                    </span>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </template>

        <!-- ==================== TAB 3: KONFIRMASI PENERIMAAN ==================== -->
        <template v-else-if="activeTab === 'confirmations' && dashboard">
          <section class="rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
            <div class="px-5 py-4 border-b border-[#10291a]/10 bg-[#f6f7f4]/70 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="font-display text-base font-semibold">Pengiriman Menuju {{ dashboard.posko.nama_posko }}</h2>
                <p class="text-xs text-[#2c4434]/75">
                  Konfirmasi penerimaan hanya dapat disimpan satu kali. Jika jumlah berbeda atau ada barang rusak, laporan otomatis diteruskan ke Koordinator BPBD.
                </p>
              </div>
              <span class="chip">{{ dashboard.shipments.length }} kiriman</span>
            </div>

            <div class="divide-y divide-[#10291a]/10">
              <div
                v-for="s in dashboard.shipments"
                :key="s.no_surat_jalan"
                class="p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-[#f6f7f4]/50"
              >
                <div class="space-y-1 text-xs max-w-2xl">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="font-mono-num font-bold text-sm text-[#10291a]">{{ s.no_surat_jalan }}</span>
                    <span
                      class="px-2.5 py-0.5 rounded font-mono-num text-[10px] uppercase font-semibold"
                      :class="{
                        'bg-amber-100 text-[#b45309]': s.status === 'dikirim',
                        'bg-[#c6f35c]/75 text-[#10291a]': s.status === 'diterima',
                        'bg-[#d93829]/15 text-[#d93829]': s.status === 'selisih',
                      }"
                    >
                      {{ s.status }}
                    </span>
                    <span class="font-mono-num text-[10.5px] text-[#2c4434]/60">Kirim: {{ s.tgl_kirim }}</span>
                  </div>
                  <div class="text-sm font-semibold text-[#10291a]">
                    {{ s.komoditas_nama }} · Dikirim {{ s.total_dikirim }} {{ s.satuan_nama }}
                  </div>
                  <div class="text-[#2c4434]/75">
                    Asal: <strong>{{ s.nama_gudang_asal }}</strong> · Batch:
                    <span class="font-mono-num">{{ s.items.map((i) => `${i.id_batch}(${i.jumlah_dikirim})`).join(', ') }}</span>
                  </div>
                  <div v-if="s.is_confirmed" class="rounded-lg bg-[#f6f7f4] border border-[#10291a]/10 px-3 py-2 mt-1.5">
                    <div class="font-mono-num text-[11px]">
                      Dikonfirmasi {{ s.tgl_terima }} ·
                      <strong class="text-[#4f8a12]">Baik: {{ s.jumlah_baik }}</strong> ·
                      <strong :class="s.jumlah_rusak > 0 ? 'text-[#d93829]' : ''">Rusak: {{ s.jumlah_rusak }}</strong>
                    </div>
                    <div v-if="s.catatan_kondisi" class="text-[#2c4434]/80 mt-0.5">Catatan: {{ s.catatan_kondisi }}</div>
                    <div v-if="s.catatan_tindak_lanjut" class="text-[#4f8a12] mt-0.5 font-medium">
                      Tindak lanjut Admin: {{ s.catatan_tindak_lanjut }}
                    </div>
                  </div>
                </div>

                <div>
                  <button
                    v-if="!s.is_confirmed && s.status === 'dikirim'"
                    type="button"
                    @click="openConfirmModal(s)"
                    class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#10291a] hover:bg-[#2c4434] text-[#c6f35c] font-mono-num uppercase tracking-wider text-xs font-semibold"
                  >
                    <CheckCircle2 class="w-4 h-4" />
                    Konfirmasi Terima
                  </button>
                  <span v-else class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#e7ebe8] font-mono-num text-[10.5px] uppercase text-[#2c4434]/75">
                    <Lock class="w-3.5 h-3.5" /> Terkunci ({{ s.id_konfirmasi }})
                  </span>
                </div>
              </div>
              <p v-if="dashboard.shipments.length === 0" class="text-xs text-[#2c4434]/60 py-10 text-center">
                Belum ada riwayat pengiriman menuju posko ini.
              </p>
            </div>
          </section>
        </template>

        <!-- ==================== TAB 4: PENDATAAN PENGUNGSI (BR-42) ==================== -->
        <template v-else-if="activeTab === 'refugees' && dashboard">
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section class="lg:col-span-5 rounded-2xl bg-white border border-[#10291a]/10 p-6 h-fit">
              <span class="chip">Privasi Terjaga · Tanpa NIK</span>
              <h2 class="font-display text-lg font-semibold mt-3">Perbarui Data Pengungsi Posko</h2>
              <p class="text-xs text-[#2c4434]/75 mt-1">
                Masukkan jumlah terbaru pengungsi per kategori usia. Setiap pembaruan otomatis tersimpan dalam riwayat harian.
              </p>

              <form class="mt-5 space-y-3.5 text-xs" @submit.prevent="submitRefugeeUpdate">
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label class="block font-mono-num uppercase text-[10.5px] text-[#2c4434]/75 mb-1">Dewasa</label>
                    <input v-model.number="refugeeForm.jumlah_dewasa" type="number" min="0" required class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num" />
                  </div>
                  <div>
                    <label class="block font-mono-num uppercase text-[10.5px] text-[#2c4434]/75 mb-1">Anak</label>
                    <input v-model.number="refugeeForm.jumlah_anak" type="number" min="0" required class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num" />
                  </div>
                  <div>
                    <label class="block font-mono-num uppercase text-[10.5px] text-[#2c4434]/75 mb-1">Bayi (Rentan)</label>
                    <input v-model.number="refugeeForm.jumlah_bayi" type="number" min="0" required class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num" />
                  </div>
                  <div>
                    <label class="block font-mono-num uppercase text-[10.5px] text-[#2c4434]/75 mb-1">Lansia (Rentan)</label>
                    <input v-model.number="refugeeForm.jumlah_lansia" type="number" min="0" required class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num" />
                  </div>
                </div>

                <div class="rounded-xl bg-[#f6f7f4] border border-[#10291a]/10 p-3.5 flex items-center justify-between">
                  <div>
                    <div class="font-mono-num text-[10px] uppercase text-[#2c4434]/65">Total Pengungsi</div>
                    <div class="font-mono-num text-xl font-bold text-[#10291a]">{{ refugeePreviewTotal }} jiwa</div>
                  </div>
                  <div class="text-right">
                    <div class="font-mono-num text-[10px] uppercase text-[#2c4434]/65">Proporsi Rentan</div>
                    <div class="font-mono-num text-sm font-semibold text-[#4f8a12]">
                      {{ refugeePreviewRentan }} jiwa ({{ refugeePreviewTotal > 0 ? Math.round((refugeePreviewRentan / refugeePreviewTotal) * 100) : 0 }}%)
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  :disabled="submitting"
                  class="w-full py-3 rounded-lg bg-[#10291a] hover:bg-[#2c4434] disabled:opacity-50 text-white font-mono-num uppercase tracking-wider text-xs font-medium inline-flex items-center justify-center gap-2"
                >
                  <Users class="w-4 h-4 text-[#c6f35c]" />
                  {{ submitting ? 'Menyimpan...' : 'Simpan Pembaruan Pengungsi' }}
                </button>
              </form>
            </section>

            <section class="lg:col-span-7 rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
              <div class="px-5 py-4 border-b border-[#10291a]/10 bg-[#f6f7f4]/70 flex items-center justify-between">
                <h3 class="font-display font-semibold text-base">Riwayat Pembaruan Data Pengungsi</h3>
                <span
                  v-if="dashboard.refugees.is_stale"
                  class="px-2.5 py-0.5 rounded bg-amber-100 text-[#b45309] font-mono-num text-[10px] uppercase font-semibold"
                >
                  &gt;24 jam belum update
                </span>
                <span v-else class="chip">Terkini</span>
              </div>
              <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr class="border-b border-[#10291a]/10 bg-[#f6f7f4] text-[#2c4434]/70 font-mono-num uppercase text-[10px]">
                      <th class="py-3 px-4">Waktu Catat</th>
                      <th class="py-3 px-4 text-right">Dewasa</th>
                      <th class="py-3 px-4 text-right">Anak</th>
                      <th class="py-3 px-4 text-right">Bayi</th>
                      <th class="py-3 px-4 text-right">Lansia</th>
                      <th class="py-3 px-4 text-right">Total</th>
                      <th class="py-3 px-4">Petugas</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-[#10291a]/10">
                    <tr v-for="(h, idx) in dashboard.refugees.history" :key="h.id_data_pengungsi" :class="idx === 0 ? 'bg-[#c6f35c]/15 font-semibold' : ''">
                      <td class="py-3 px-4 font-mono-num">
                        {{ h.tgl_catat }}
                        <span v-if="idx === 0" class="ml-1.5 px-1.5 py-0.5 rounded bg-[#10291a] text-[#c6f35c] text-[9px] uppercase">Aktif</span>
                      </td>
                      <td class="py-3 px-4 text-right font-mono-num">{{ h.jumlah_dewasa }}</td>
                      <td class="py-3 px-4 text-right font-mono-num">{{ h.jumlah_anak }}</td>
                      <td class="py-3 px-4 text-right font-mono-num">{{ h.jumlah_bayi }}</td>
                      <td class="py-3 px-4 text-right font-mono-num">{{ h.jumlah_lansia }}</td>
                      <td class="py-3 px-4 text-right font-mono-num font-bold">{{ h.total_pengungsi }}</td>
                      <td class="py-3 px-4 text-[#2c4434]">{{ h.nama_petugas }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </template>
      </main>

      <!-- ==================== MODAL: EDIT PERMINTAAN ==================== -->
      <div
        v-if="editModal.open"
        class="fixed inset-0 z-50 bg-[#10291a]/45 backdrop-blur-sm flex items-center justify-center p-4"
        @click.self="editModal.open = false"
      >
        <div class="w-full max-w-md rounded-[22px] bg-white border border-[#10291a]/15 p-6 shadow-2xl space-y-4 text-xs">
          <div class="flex items-center justify-between pb-2 border-b border-[#10291a]/10">
            <h3 class="font-display text-base font-semibold">Ubah Permintaan {{ editModal.req?.id_permintaan }}</h3>
            <button type="button" @click="editModal.open = false"><X class="w-4 h-4" /></button>
          </div>
          <div>
            <label class="block font-mono-num uppercase text-[10px] mb-1">Komoditas</label>
            <select v-model="editModal.id_komoditas" class="w-full px-3 py-2 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15">
              <option v-for="c in dashboard?.commodities || []" :key="c.id_komoditas" :value="c.id_komoditas">
                {{ c.nama_komoditas }} ({{ c.nama_satuan }})
              </option>
            </select>
          </div>
          <div>
            <label class="block font-mono-num uppercase text-[10px] mb-1">Jumlah Diminta</label>
            <input v-model.number="editModal.jumlah_diminta" type="number" min="1" class="w-full px-3 py-2 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num" />
          </div>
          <div class="flex justify-end gap-2">
            <button type="button" @click="editModal.open = false" class="px-4 py-2 rounded-lg bg-[#e7ebe8] font-mono-num uppercase text-[11px]">Batal</button>
            <button type="button" :disabled="submitting" @click="submitEditRequest" class="px-4 py-2 rounded-lg bg-[#10291a] text-[#c6f35c] font-mono-num uppercase text-[11px] font-semibold">
              Simpan Perubahan
            </button>
          </div>
        </div>
      </div>

      <!-- ==================== MODAL: KONFIRMASI PENERIMAAN BARANG ==================== -->
      <div
        v-if="confirmModal.open"
        class="fixed inset-0 z-50 bg-[#10291a]/45 backdrop-blur-sm flex items-center justify-center p-4"
        @click.self="confirmModal.open = false"
      >
        <div class="w-full max-w-lg rounded-[22px] bg-white border border-[#10291a]/15 p-6 shadow-2xl space-y-4 text-xs">
          <div class="flex items-start justify-between pb-3 border-b border-[#10291a]/10">
            <div>
              <span class="chip">Konfirmasi Penerimaan Bantuan</span>
              <h3 class="font-display text-lg font-semibold mt-2">{{ confirmModal.shipment?.no_surat_jalan }}</h3>
              <p class="text-[#2c4434]/75">
                {{ confirmModal.shipment?.komoditas_nama }} · Dikirim:
                <strong class="font-mono-num text-[#10291a]">{{ confirmModal.shipment?.total_dikirim }} {{ confirmModal.shipment?.satuan_nama }}</strong>
              </p>
            </div>
            <button type="button" @click="confirmModal.open = false"><X class="w-4 h-4" /></button>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-mono-num uppercase text-[10px] mb-1">Jumlah Diterima Baik</label>
              <input
                v-model.number="confirmModal.jumlah_baik"
                type="number"
                min="0"
                :max="confirmModal.shipment?.total_dikirim"
                class="w-full px-3 py-2 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num"
              />
            </div>
            <div>
              <label class="block font-mono-num uppercase text-[10px] mb-1">Jumlah Rusak</label>
              <input
                v-model.number="confirmModal.jumlah_rusak"
                type="number"
                min="0"
                :max="confirmModal.shipment?.total_dikirim"
                class="w-full px-3 py-2 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num"
              />
            </div>
          </div>

          <div
            v-if="confirmWillHaveDiscrepancy"
            class="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 text-[#b45309] flex items-start gap-2"
          >
            <AlertTriangle class="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Terdeteksi <strong>selisih / barang rusak</strong>. Status pengiriman akan otomatis menjadi <strong>selisih</strong>,
              tercatat di riwayat aktivitas, dan Koordinator BPBD akan diberi pemberitahuan. Hanya barang dalam kondisi <strong>baik</strong>
              yang dihitung sebagai bantuan terpenuhi.
            </span>
          </div>

          <div>
            <label class="block font-mono-num uppercase text-[10px] mb-1">Catatan Kondisi Barang</label>
            <textarea
              v-model="confirmModal.catatan_kondisi"
              rows="2"
              placeholder="Contoh: Seluruh kemasan utuh / 4 dus bocor saat bongkar muat..."
              class="w-full px-3 py-2 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15"
            />
          </div>

          <div class="flex justify-end gap-2 pt-2">
            <button type="button" @click="confirmModal.open = false" class="px-4 py-2 rounded-lg bg-[#e7ebe8] font-mono-num uppercase text-[11px]">
              Batal
            </button>
            <button
              type="button"
              :disabled="submitting"
              @click="submitConfirmDelivery"
              class="px-5 py-2 rounded-lg bg-[#10291a] hover:bg-[#2c4434] text-[#c6f35c] font-mono-num uppercase text-[11px] font-semibold inline-flex items-center gap-1.5"
            >
              <CheckCircle2 class="w-3.5 h-3.5" />
              {{ submitting ? 'Menyimpan...' : 'Simpan Konfirmasi Permanen' }}
            </button>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
