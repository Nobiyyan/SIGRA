<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  AlertTriangle,
  Bell,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Clock,
  Heart,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  RefreshCw,
  ShieldCheck,
  Truck,
  Users,
  X,
} from 'lucide-vue-next'
import DashboardMapHighlight from '../components/DashboardMapHighlight.vue'
import {
  approveRequestApi,
  dispatchFefoApi,
  fetchSigraOverview,
} from '../api/sigraApi.js'
import { extractApiError } from '../api/httpClient.js'
import { useAuthStore } from '../stores/authStore.js'

const router = useRouter()
const auth = useAuthStore()

const activeTab = ref('dashboard') // 'dashboard' | 'approvals' | 'inventory' | 'transparency'
const loading = ref(false)
const submittingId = ref('')
const showNotif = ref(false)
const toast = ref({ text: '', type: 'ok' })

const locations = ref([])
const routes = ref([])
const batches = ref([])
const requests = ref([])
const donations = ref([])
const notifications = ref([])
const auditLogs = ref([])
const transparency = ref([])

function notifyToast(text, type = 'ok') {
  toast.value = { text, type }
  setTimeout(() => {
    if (toast.value.text === text) toast.value = { text: '', type: 'ok' }
  }, 4500)
}

async function loadAll() {
  loading.value = true
  try {
    const ov = await fetchSigraOverview()
    locations.value = ov.locations || []
    routes.value = ov.routes || []
    batches.value = ov.batches || []
    requests.value = ov.requests || []
    donations.value = ov.donations || []
    notifications.value = ov.notifications || []
    auditLogs.value = ov.auditLogs || []
    transparency.value = ov.transparency || []
  } catch (err) {
    notifyToast(extractApiError(err, 'Gagal memuat data dashboard koordinator'), 'err')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadAll()
})

const poskosSorted = computed(() =>
  locations.value
    .filter((l) => l.type === 'posko')
    .slice()
    .sort((a, b) => b.priorityScore - a.priorityScore)
)

const pendingRequests = computed(() =>
  requests.value.filter((r) => r.status === 'diajukan')
)

const criticalPoskoCount = computed(
  () => poskosSorted.value.filter((p) => p.status === 'kritis').length
)

const totalRefugees = computed(() =>
  poskosSorted.value.reduce((acc, p) => acc + (p.refugees?.total || 0), 0)
)

const expiringBatchCount = computed(
  () => batches.value.filter((b) => b.daysLeft !== null && b.daysLeft <= 30).length
)

async function handleApprove(reqId) {
  submittingId.value = reqId
  try {
    await approveRequestApi(reqId)
    notifyToast(`Permintaan ${reqId} berhasil disetujui.`)
    await loadAll()
  } catch (err) {
    notifyToast(extractApiError(err, 'Gagal menyetujui permintaan'), 'err')
  } finally {
    submittingId.value = ''
  }
}

async function handleDispatch(reqId) {
  submittingId.value = reqId
  try {
    const res = await dispatchFefoApi(reqId)
    notifyToast(`Bantuan ${res.batchCode} (${res.qtySend} unit) dikirim · ${res.noSuratJalan}`)
    await loadAll()
  } catch (err) {
    notifyToast(extractApiError(err, 'Gagal memproses pengiriman bantuan'), 'err')
  } finally {
    submittingId.value = ''
  }
}

function handleMapAction(actionTab) {
  if (actionTab === 'distribution') activeTab.value = 'approvals'
  else if (actionTab === 'warehouse') activeTab.value = 'inventory'
  else if (actionTab === 'donations') activeTab.value = 'inventory'
}

function handleLogout() {
  auth.logout()
  router.push('/')
}
</script>

<template>
  <div class="min-h-screen bg-[#e7ebe8] text-[#10291a]">
    <!-- Top Header -->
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
          <span class="chip">Koordinator BPBD</span>
          <span class="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-[#10291a]">
            <ShieldCheck class="w-3.5 h-3.5 text-[#4f8a12]" />
            Kendali Nasional · Demo Kalimantan
          </span>
        </div>

        <div class="flex items-center gap-2 relative">
          <button
            type="button"
            @click="router.push('/peta?mode=3d')"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full moss-glass text-[11px] font-mono-num uppercase tracking-wider text-[#10291a] hover:bg-white"
          >
            <MapIcon class="w-3.5 h-3.5 text-[#4f8a12]" />
            Peta Penuh
          </button>

          <button
            type="button"
            @click="loadAll"
            class="w-9 h-9 rounded-full moss-glass flex items-center justify-center text-[#10291a] hover:bg-white"
            title="Muat ulang data"
          >
            <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': loading }" />
          </button>

          <button
            type="button"
            @click="showNotif = !showNotif"
            class="relative w-9 h-9 rounded-full moss-glass flex items-center justify-center text-[#10291a] hover:bg-white"
            title="Pemberitahuan sistem"
          >
            <Bell class="w-4 h-4" />
            <span v-if="notifications.length > 0" class="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-[#d93829]" />
          </button>

          <div class="hidden sm:flex items-center gap-2 pl-2 pr-3 py-1 rounded-full moss-glass text-xs">
            <span class="w-6 h-6 rounded-full bg-[#10291a] text-[#c6f35c] flex items-center justify-center font-mono-num text-[10px] font-bold">
              AD
            </span>
            <span class="font-medium">{{ auth.user.value?.nama_lengkap }}</span>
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
              <span class="text-xs font-semibold">Pemberitahuan Terbaru</span>
              <button type="button" @click="showNotif = false"><X class="w-4 h-4" /></button>
            </div>
            <div class="max-h-72 overflow-y-auto moss-scroll space-y-1.5">
              <div
                v-for="n in notifications"
                :key="n.id"
                class="p-2.5 rounded-xl bg-white border border-[#10291a]/10 text-xs"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="font-semibold text-[#10291a]">{{ n.title }}</span>
                  <span class="font-mono-num text-[10px] text-[#2c4434]/55">{{ n.time }}</span>
                </div>
                <p class="text-[#2c4434] mt-1 leading-relaxed">{{ n.desc }}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Primary Menu Tabs (Dashboard is Main/Default) -->
      <div class="max-w-7xl mx-auto px-5 pb-3 flex flex-wrap gap-1.5">
        <button
          v-for="tab in [
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'approvals', label: `Persetujuan & Prioritas (${pendingRequests.length})`, icon: ClipboardList },
            { id: 'inventory', label: `Stok Gudang & Donasi (${batches.length})`, icon: Boxes },
            { id: 'transparency', label: 'Transparansi & Riwayat', icon: ShieldCheck },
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

      <!-- ==================== TAB 1: DASHBOARD (PRIMARY WITH MAP HIGHLIGHT) ==================== -->
      <template v-if="activeTab === 'dashboard'">
        <DashboardMapHighlight
          badge="Peta Pantauan Koordinator BPBD"
          title="Peta 3D Persebaran Posko, Gudang & Jalur Bantuan"
          subtitle="Pantau kondisi darurat seluruh Indonesia (demo aktif: Kalimantan), klik pin posko atau gudang untuk menindaklanjuti permintaan."
          :locations="locations"
          :routes="routes"
          role-id="admin"
          default-mode="3d"
          @open-action="handleMapAction"
        />

        <!-- 4 KPI Cards -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="rounded-2xl bg-[#10291a] text-white p-5">
            <div class="flex items-center justify-between font-mono-num text-[10.5px] uppercase tracking-wider text-white/70">
              <span>Menunggu Persetujuan</span>
              <ClipboardList class="w-4 h-4 text-[#c6f35c]" />
            </div>
            <div class="font-mono-num text-3xl font-semibold text-[#c6f35c] mt-2">
              {{ pendingRequests.length }}
            </div>
            <div class="text-xs text-white/75 mt-1">Permintaan posko perlu ditinjau</div>
          </div>

          <div class="rounded-2xl bg-white border border-[#10291a]/10 p-5">
            <div class="flex items-center justify-between font-mono-num text-[10.5px] uppercase tracking-wider text-[#2c4434]/70">
              <span>Posko Kondisi Kritis</span>
              <AlertTriangle class="w-4 h-4 text-[#d93829]" />
            </div>
            <div class="font-mono-num text-3xl font-semibold text-[#d93829] mt-2">
              {{ criticalPoskoCount }} Posko
            </div>
            <div class="text-xs text-[#2c4434]/70 mt-1">Butuh pengiriman prioritas</div>
          </div>

          <div class="rounded-2xl bg-white border border-[#10291a]/10 p-5">
            <div class="flex items-center justify-between font-mono-num text-[10.5px] uppercase tracking-wider text-[#2c4434]/70">
              <span>Total Pengungsi</span>
              <Users class="w-4 h-4 text-[#4f8a12]" />
            </div>
            <div class="font-mono-num text-3xl font-semibold text-[#10291a] mt-2">
              {{ totalRefugees.toLocaleString('id-ID') }}
            </div>
            <div class="text-xs text-[#2c4434]/70 mt-1">Tersebar di {{ poskosSorted.length }} posko aktif</div>
          </div>

          <div class="rounded-2xl bg-white border border-[#10291a]/10 p-5">
            <div class="flex items-center justify-between font-mono-num text-[10.5px] uppercase tracking-wider text-[#2c4434]/70">
              <span>Stok &le; 30 Hari</span>
              <Clock class="w-4 h-4 text-[#d97706]" />
            </div>
            <div class="font-mono-num text-3xl font-semibold text-[#d97706] mt-2">
              {{ expiringBatchCount }} Kelompok
            </div>
            <div class="text-xs text-[#2c4434]/70 mt-1">Prioritas dikirim duluan · {{ donations.length }} donasi</div>
          </div>
        </div>

        <!-- Operational Summary Split -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <!-- Pending Requests Approval Box -->
          <section class="rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
            <div class="px-5 py-4 border-b border-[#10291a]/10 flex items-center justify-between">
              <div>
                <h3 class="font-display text-base font-semibold">Antrean Persetujuan Posko</h3>
                <p class="text-xs text-[#2c4434]/70">Setujui permintaan agar gudang dapat langsung mengirim bantuan.</p>
              </div>
              <button
                type="button"
                @click="activeTab = 'approvals'"
                class="text-[11px] font-mono-num uppercase text-[#4f8a12] font-semibold hover:underline"
              >
                Lihat Semua →
              </button>
            </div>
            <div class="divide-y divide-[#10291a]/10">
              <div
                v-for="req in pendingRequests.slice(0, 5)"
                :key="req.id"
                class="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div class="text-sm font-semibold text-[#10291a]">{{ req.poskoName }}</div>
                  <div class="text-xs text-[#2c4434]/75">
                    {{ req.commodity }} · <strong class="font-mono-num">{{ req.qtyRequested }} {{ req.unit }}</strong> · Skor {{ req.priorityScore }}
                  </div>
                </div>
                <button
                  type="button"
                  :disabled="submittingId === req.id"
                  @click="handleApprove(req.id)"
                  class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#c6f35c] hover:bg-[#a9dd3a] disabled:opacity-50 text-[#10291a] text-[11px] font-mono-num uppercase font-semibold"
                >
                  <CheckCircle2 class="w-3.5 h-3.5" />
                  Setujui
                </button>
              </div>
              <p v-if="pendingRequests.length === 0" class="px-5 py-8 text-center text-xs text-[#2c4434]/65">
                Semua permintaan posko sudah diproses.
              </p>
            </div>
          </section>

          <!-- Top Priority Poskos -->
          <section class="rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
            <div class="px-5 py-4 border-b border-[#10291a]/10 flex items-center justify-between">
              <div>
                <h3 class="font-display text-base font-semibold">Posko Prioritas Tertinggi</h3>
                <p class="text-xs text-[#2c4434]/70">Diurutkan otomatis berdasarkan tingkat kebutuhan dan kerentanan.</p>
              </div>
              <span class="chip">Skor Urgensi</span>
            </div>
            <div class="divide-y divide-[#10291a]/10">
              <div
                v-for="(p, idx) in poskosSorted.slice(0, 5)"
                :key="p.id"
                class="px-5 py-3.5 flex items-center justify-between gap-3"
              >
                <div class="flex items-center gap-3 min-w-0">
                  <span
                    class="w-7 h-7 rounded flex items-center justify-center font-mono-num text-xs font-semibold shrink-0"
                    :class="idx < 2 ? 'bg-[#10291a] text-[#c6f35c]' : 'bg-[#e7ebe8] text-[#10291a]'"
                  >
                    #{{ idx + 1 }}
                  </span>
                  <div class="min-w-0">
                    <div class="text-sm font-semibold text-[#10291a] truncate">{{ p.name }}</div>
                    <div class="text-xs text-[#2c4434]/70">
                      {{ p.refugees?.total?.toLocaleString('id-ID') || 0 }} pengungsi · Terpenuhi {{ p.fulfillmentPct }}%
                    </div>
                  </div>
                </div>
                <div class="text-right shrink-0">
                  <div class="font-mono-num text-base font-bold text-[#10291a]">{{ p.priorityScore.toFixed(1) }}</div>
                  <div
                    class="text-[10px] font-mono-num uppercase font-semibold"
                    :class="p.priorityScore >= 70 ? 'text-[#d93829]' : p.priorityScore >= 40 ? 'text-[#d97706]' : 'text-[#4f8a12]'"
                  >
                    {{ p.priorityScore >= 70 ? 'Kritis' : p.priorityScore >= 40 ? 'Tinggi' : 'Normal' }}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </template>

      <!-- ==================== TAB 2: PERSETUJUAN & PRIORITAS ==================== -->
      <template v-else-if="activeTab === 'approvals'">
        <section class="rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
          <div class="px-5 py-4 border-b border-[#10291a]/10">
            <h2 class="font-display text-lg font-semibold">Daftar Permintaan Bantuan Posko</h2>
            <p class="text-xs text-[#2c4434]/70 mt-0.5">
              Setujui pengajuan posko atau kirim bantuan langsung menggunakan stok kedaluwarsa terdekat.
            </p>
          </div>
          <div class="divide-y divide-[#10291a]/10">
            <div
              v-for="req in requests"
              :key="req.id"
              class="px-5 py-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-mono-num text-xs font-semibold text-[#2c4434]/70">{{ req.id }}</span>
                  <span class="px-2 py-0.5 rounded font-mono-num text-[10px] uppercase font-semibold bg-[#e7ebe8]">
                    Skor {{ req.priorityScore }} · {{ req.priorityLabel }}
                  </span>
                </div>
                <div class="text-sm font-semibold text-[#10291a] mt-1">
                  {{ req.poskoName }} — {{ req.commodity }}
                </div>
                <div class="text-xs text-[#2c4434]/80 mt-0.5">
                  Diminta: <strong class="font-mono-num">{{ req.qtyRequested }} {{ req.unit }}</strong> ·
                  Terkirim: <strong class="font-mono-num text-[#4f8a12]">{{ req.qtyFulfilled }} {{ req.unit }}</strong>
                </div>
              </div>

              <div class="flex items-center gap-2">
                <span class="px-2.5 py-1 rounded font-mono-num text-[10.5px] uppercase font-semibold bg-[#e7ebe8]">
                  {{ req.status }}
                </span>
                <button
                  v-if="req.status === 'diajukan'"
                  type="button"
                  :disabled="submittingId === req.id"
                  @click="handleApprove(req.id)"
                  class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#c6f35c] hover:bg-[#a9dd3a] text-[#10291a] text-[11px] font-mono-num uppercase font-semibold"
                >
                  <CheckCircle2 class="w-3.5 h-3.5" />
                  Setujui
                </button>
                <button
                  v-else-if="req.status !== 'dipenuhi'"
                  type="button"
                  :disabled="submittingId === req.id"
                  @click="handleDispatch(req.id)"
                  class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#10291a] hover:bg-[#2c4434] text-white text-[11px] font-mono-num uppercase font-medium"
                >
                  <Truck class="w-3.5 h-3.5 text-[#c6f35c]" />
                  Kirim Bantuan
                </button>
              </div>
            </div>
          </div>
        </section>
      </template>

      <!-- ==================== TAB 3: STOK GUDANG & DONASI ==================== -->
      <template v-else-if="activeTab === 'inventory'">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section class="lg:col-span-7 rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
            <div class="px-5 py-4 border-b border-[#10291a]/10">
              <h2 class="font-display text-base font-semibold">Persediaan Seluruh Gudang</h2>
            </div>
            <div class="overflow-x-auto max-h-[520px] moss-scroll">
              <table class="w-full text-left border-collapse text-xs">
                <thead>
                  <tr class="border-b border-[#10291a]/10 bg-[#f6f7f4] text-[#2c4434]/70 font-mono-num uppercase text-[10px]">
                    <th class="py-3 px-4">Barang</th>
                    <th class="py-3 px-4">Gudang</th>
                    <th class="py-3 px-4">Sisa</th>
                    <th class="py-3 px-4">Kedaluwarsa</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#10291a]/10">
                  <tr v-for="b in batches" :key="b.batchCode" class="hover:bg-[#f6f7f4]/60">
                    <td class="py-2.5 px-4">
                      <div class="font-semibold text-[#10291a]">{{ b.commodity }}</div>
                      <div class="font-mono-num text-[10px] text-[#2c4434]/60">{{ b.batchCode }}</div>
                    </td>
                    <td class="py-2.5 px-4 text-[#2c4434]">{{ b.warehouse }}</td>
                    <td class="py-2.5 px-4 font-mono-num font-semibold">{{ b.qty }} {{ b.unit }}</td>
                    <td class="py-2.5 px-4 font-mono-num">{{ b.expiryDate || 'Tanpa Kedaluwarsa' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section class="lg:col-span-5 rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
            <div class="px-5 py-4 border-b border-[#10291a]/10 flex items-center justify-between">
              <h2 class="font-display text-base font-semibold">Donasi Masuk Terbaru</h2>
              <Heart class="w-4 h-4 text-[#4f8a12]" />
            </div>
            <div class="divide-y divide-[#10291a]/10 max-h-[520px] overflow-y-auto moss-scroll">
              <div v-for="d in donations" :key="d.code" class="px-5 py-3.5 text-xs">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-mono-num font-semibold text-[#4f8a12]">{{ d.code }}</span>
                  <span class="chip">{{ d.status }}</span>
                </div>
                <div class="font-semibold text-[#10291a] mt-1">
                  {{ d.commodity }} · {{ d.qty }} {{ d.unit }}
                </div>
                <div class="text-[#2c4434]/70 mt-0.5">Oleh {{ d.donorName }} → {{ d.target }}</div>
              </div>
            </div>
          </section>
        </div>
      </template>

      <!-- ==================== TAB 4: TRANSPARANSI & RIWAYAT ==================== -->
      <template v-else-if="activeTab === 'transparency'">
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section class="rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
            <div class="px-5 py-4 border-b border-[#10291a]/10">
              <h2 class="font-display text-base font-semibold">Ringkasan Transparansi Bantuan</h2>
            </div>
            <div class="divide-y divide-[#10291a]/10">
              <div v-for="t in transparency" :key="t.disaster + t.commodity" class="px-5 py-3 text-xs flex justify-between gap-3">
                <div>
                  <div class="font-semibold text-[#10291a]">{{ t.commodity }}</div>
                  <div class="text-[#2c4434]/70">{{ t.disaster }}</div>
                </div>
                <div class="text-right font-mono-num">
                  <div class="font-semibold text-[#4f8a12]">Tersalurkan: {{ t.received }}</div>
                  <div class="text-[#2c4434]/65">Dikirim: {{ t.distributed }}</div>
                </div>
              </div>
            </div>
          </section>

          <section class="rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
            <div class="px-5 py-4 border-b border-[#10291a]/10">
              <h2 class="font-display text-base font-semibold">Riwayat Aktivitas Sistem</h2>
            </div>
            <div class="divide-y divide-[#10291a]/10 max-h-[480px] overflow-y-auto moss-scroll">
              <div v-for="a in auditLogs" :key="a.id" class="px-5 py-3 text-xs">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-semibold text-[#10291a]">{{ a.actor }}</span>
                  <span class="font-mono-num text-[10px] text-[#2c4434]/60">{{ a.time }}</span>
                </div>
                <div class="text-[#2c4434]/80 mt-0.5">{{ a.detail }}</div>
              </div>
            </div>
          </section>
        </div>
      </template>
    </main>
  </div>
</template>
