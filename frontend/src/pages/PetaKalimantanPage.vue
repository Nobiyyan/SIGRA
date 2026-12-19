<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  Bell,
  Boxes,
  Calendar,
  ChevronDown,
  Compass,
  Cuboid,
  Database,
  Heart,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Map as MapIcon,
  MapPin,
  Package,
  Route,
  Search,
  ShieldCheck,
  Tent,
  Truck,
  UserPlus,
  Warehouse,
  X,
} from 'lucide-vue-next'
import KalimantanMap2D from '../components/KalimantanMap2D.vue'
import KalimantanMap3D from '../components/KalimantanMap3D.vue'
import SigraPanels from '../components/SigraPanels.vue'
import { useAuthStore } from '../stores/auth'
import {
  fetchHealth,
  fetchSigraOverview,
  approveRequestApi,
  dispatchFefoApi,
  createDonationApi,
} from '../api/sigraApi.js'
import {
  AUDIT_LOGS,
  COMMODITY_CATEGORIES,
  DISASTERS,
  INITIAL_DONATIONS,
  INITIAL_REQUESTS,
  LOCATIONS,
  NOTIFICATIONS,
  ROLES,
  STOCK_BATCHES,
  SUPPLY_ROUTES,
  TRANSPARENCY_SUMMARY,
} from '../data/kalimantanData.js'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

function dashboardPathForUser(u = auth.user) {
  if (!u) return '/'
  if (u.peran === 'petugas_gudang') return '/gudang'
  if (u.peran === 'petugas_posko') return '/posko'
  return '/dashboard'
}

const isLoggedIn = computed(() => auth.isLoggedIn)
const isWarga = computed(() => auth.user?.peran === 'warga_donatur')
const dashboardPath = computed(() => dashboardPathForUser(auth.user))

const validTabs = new Set(['map', 'dashboard', 'warehouse', 'distribution', 'donations', 'transparency'])
const initialTab = validTabs.has(String(route.query.tab || '')) ? String(route.query.tab) : 'map'

const activeTab = ref(initialTab)
const mapMode = ref(route.query.mode === '2d' ? '2d' : '3d') // Default ke 3D agar fitur utama langsung terlihat
const selectedLocationId = ref(null)
const selectedDisasterId = ref('all')
const selectedStatusFilter = ref('all')
const selectedCommodity = ref('Semua Komoditas')
const showRoutes = ref(true)

// Live 3NF database state (starts empty/fallback until API resolves)
const dbStatus = ref({ connected: false, driver: 'connecting' })
const disasters = ref(DISASTERS)
const roles = ref(ROLES)
const categories = ref(COMMODITY_CATEGORIES)
const commodities = ref([])
const locations = ref(LOCATIONS)
const supplyRoutes = ref(SUPPLY_ROUTES)
const batches = ref(STOCK_BATCHES)
const requests = ref(INITIAL_REQUESTS.map((r) => ({ ...r })))
const donations = ref(INITIAL_DONATIONS.map((d) => ({ ...d })))
const notifications = ref(NOTIFICATIONS)
const auditLogs = ref(AUDIT_LOGS.map((a) => ({ ...a })))
const transparency = ref(TRANSPARENCY_SUMMARY)

const openMenu = ref(null)
const quickSearchQuery = ref('')
const toastMsg = ref('')
const dioramaRef = ref(null)

async function loadFromDatabase() {
  try {
    const [health, overview] = await Promise.all([fetchHealth(), fetchSigraOverview()])
    dbStatus.value = { connected: true, driver: health.driver || 'sqlite' }
    disasters.value = overview.disasters
    roles.value = overview.roles
    categories.value = overview.categories
    commodities.value = overview.commodities || []
    locations.value = overview.locations
    supplyRoutes.value = overview.routes
    batches.value = overview.batches
    requests.value = overview.requests
    donations.value = overview.donations
    notifications.value = overview.notifications
    auditLogs.value = overview.auditLogs
    transparency.value = overview.transparency

    // Auto-select top priority posko on first load
    if (!selectedLocationId.value && overview.locations.length > 0) {
      const topPosko = overview.locations
        .filter((l) => l.type === 'posko')
        .sort((a, b) => b.priorityScore - a.priorityScore)[0]
      selectedLocationId.value = topPosko?.id || overview.locations[0].id
    }
  } catch (err) {
    dbStatus.value = { connected: false, driver: 'offline' }
    if (!selectedLocationId.value && locations.value.length > 0) {
      selectedLocationId.value = locations.value[0].id
    }
    showToast(`Backend offline (${err.message}) — memakai data fallback`)
  }
}

onMounted(() => {
  loadFromDatabase()
})

watch(
  () => route.query.tab,
  (t) => {
    if (t && validTabs.has(String(t))) {
      activeTab.value = String(t)
    }
  }
)

const ROLE_LABELS = {
  admin: 'Admin / Koordinator BPBD',
  petugas_gudang: 'Petugas Gudang',
  petugas_posko: 'Petugas Posko',
  warga_donatur: 'Warga / Donatur',
}

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'TM'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

const currentRoleId = computed(() => {
  if (!isLoggedIn.value || !auth.user) return 'guest'
  const p = auth.user.peran
  if (p === 'warga_donatur') return 'warga'
  if (p === 'petugas_gudang') return 'gudang'
  if (p === 'petugas_posko') return 'posko'
  return 'admin'
})

const currentRole = computed(() => {
  if (!isLoggedIn.value || !auth.user) {
    return {
      id: 'guest',
      name: 'Pengunjung Publik',
      initials: 'PB',
      roleLabel: 'Akses Publik (Lihat Peta)',
      scope: 'Read-only · Login untuk aksi operasional & donasi',
      idAkun: null,
    }
  }
  const u = auth.user
  return {
    id: currentRoleId.value,
    name: u.namaLengkap,
    initials: getInitials(u.namaLengkap),
    roleLabel: ROLE_LABELS[u.peran] || u.peran,
    scope: u.namaGudang || u.namaPosko || 'Indonesia · Terautentikasi',
    idAkun: u.idAkun,
    peran: u.peran,
  }
})

function handleLogout() {
  auth.logout()
  openMenu.value = null
  showToast('Anda telah keluar. Peta tetap dapat dilihat secara publik.')
}

function goToLogin(mode = 'login', targetTab = activeTab.value) {
  openMenu.value = null
  const redirect = targetTab && targetTab !== 'map' ? `/peta?tab=${targetTab}` : '/peta'
  router.push({ path: mode === 'register' ? '/daftar' : '/login', query: { redirect } })
}

const currentDisaster = computed(
  () => disasters.value.find((d) => d.id === selectedDisasterId.value) || disasters.value[0]
)

const filteredLocations = computed(() => {
  return locations.value.filter((loc) => {
    if (
      selectedDisasterId.value !== 'all' &&
      loc.type === 'posko' &&
      loc.disasterId !== selectedDisasterId.value
    ) {
      return false
    }
    if (selectedStatusFilter.value !== 'all' && loc.status !== selectedStatusFilter.value) {
      return false
    }
    if (selectedCommodity.value !== 'Semua Komoditas' && loc.type === 'posko') {
      const hasNeed = (loc.urgentNeeds || []).some(
        (n) => n.category.toLowerCase() === selectedCommodity.value.toLowerCase()
      )
      if (!hasNeed) return false
    }
    if (quickSearchQuery.value.trim()) {
      const q = quickSearchQuery.value.trim().toLowerCase()
      const hit =
        loc.name.toLowerCase().includes(q) ||
        loc.province.toLowerCase().includes(q) ||
        loc.disasterName.toLowerCase().includes(q)
      if (!hit) return false
    }
    return true
  })
})

const navItems = [
  { id: 'map', label: 'Peta 3D Persebaran', icon: Home },
  { id: 'dashboard', label: 'Ringkasan & Prioritas', icon: Compass },
  { id: 'warehouse', label: 'Stok Gudang', icon: Boxes },
  { id: 'distribution', label: 'Permintaan & Pengiriman', icon: Truck },
  { id: 'donations', label: 'Donasi & Lacak Kode', icon: Heart },
  { id: 'transparency', label: 'Transparansi & Riwayat', icon: ShieldCheck },
]

function toggleMenu(name) {
  openMenu.value = openMenu.value === name ? null : name
}

function closeMenus() {
  openMenu.value = null
}

function showToast(msg) {
  toastMsg.value = msg
  setTimeout(() => {
    if (toastMsg.value === msg) toastMsg.value = ''
  }, 3800)
}

function handleOpenAction(targetTab, loc) {
  activeTab.value = targetTab
  if (loc) selectedLocationId.value = loc.id
}

function handleFocusLocation(locId) {
  activeTab.value = 'map'
  selectedLocationId.value = locId
}

async function handleApproveRequest(reqId) {
  if (!isLoggedIn.value) {
    showToast('Silakan masuk sebagai Koordinator BPBD untuk menyetujui permintaan.')
    goToLogin('login', 'distribution')
    return
  }
  try {
    await approveRequestApi(reqId, auth.user?.idAkun || 'USR-01')
    await loadFromDatabase()
    showToast(`Permintaan ${reqId} berhasil disetujui.`)
  } catch (err) {
    showToast(`Gagal menyetujui: ${err.response?.data?.message || err.message}`)
  }
}

async function handleDispatchFefo(reqId) {
  if (!isLoggedIn.value) {
    showToast('Silakan masuk sebagai Petugas Gudang atau Koordinator untuk mengirim bantuan.')
    goToLogin('login', 'distribution')
    return
  }
  try {
    const res = await dispatchFefoApi(reqId, auth.user?.idAkun || 'USR-04')
    await loadFromDatabase()
    showToast(`Bantuan ${res.batchCode} (${res.qtySend} unit) dikirim · Surat Jalan ${res.noSuratJalan}`)
  } catch (err) {
    showToast(`Gagal mengirim bantuan: ${err.response?.data?.message || err.message}`)
  }
}

async function handleSubmitDonation(payload) {
  if (!isLoggedIn.value) {
    showToast('Silakan masuk atau daftar sebagai Warga / Donatur terlebih dahulu.')
    goToLogin('login', 'donations')
    return
  }
  try {
    const res = await createDonationApi({ ...payload, idDonatur: auth.user?.idAkun || 'USR-24' })
    await loadFromDatabase()
    if (typeof payload.onSuccess === 'function') payload.onSuccess(res.kodeDonasi)
    showToast(`Donasi berhasil diajukan · Kode lacak: ${res.kodeDonasi}`)
  } catch (err) {
    showToast(`Gagal menyimpan donasi: ${err.response?.data?.message || err.message}`)
  }
}
</script>

<template>
  <div class="relative w-screen h-screen overflow-hidden bg-[#dfe3e0] text-[#10291a]" @click="closeMenus">
    <!-- ==================== FULLSCREEN 2D (LEAFLET) OR REALISTIC 3D TERRAIN (MAPLIBRE + AWS DEM) ==================== -->
    <KalimantanMap2D
      v-if="mapMode === '2d'"
      :locations="filteredLocations"
      :routes="supplyRoutes"
      :selected-id="activeTab === 'map' ? selectedLocationId : null"
      :show-routes="showRoutes"
      :role-id="currentRoleId"
      @select="(id) => (selectedLocationId = id)"
      @open-action="handleOpenAction"
    />
    <KalimantanMap3D
      v-else
      :locations="filteredLocations"
      :routes="supplyRoutes"
      :selected-id="activeTab === 'map' ? selectedLocationId : null"
      :show-routes="showRoutes"
      :role-id="currentRoleId"
      @select="(id) => (selectedLocationId = id)"
      @open-action="handleOpenAction"
    />

    <!-- ==================== TOP FLOATING CHROME (MOSSLINE FROSTED GLASS) ==================== -->
    <header class="pointer-events-none fixed top-0 inset-x-0 z-40 px-5 py-4 flex items-center justify-between gap-4">
      <!-- Top-Left: SIGRA Brand Pill + Dashboard/Landing Link + Live Status Badge -->
      <div class="pointer-events-auto flex items-center gap-2">
        <button
          type="button"
          @click.stop="router.push(isLoggedIn ? dashboardPath : '/')"
          class="flex items-center gap-2 px-3 py-1.5 rounded-full moss-glass group focus:outline-none hover:bg-white transition-colors"
          :title="isLoggedIn ? 'Kembali ke Dashboard Anda' : 'Kembali ke Landing Page SIGRA'"
        >
          <svg viewBox="0 0 32 32" width="24" height="24" class="text-[#10291a] group-hover:scale-105 transition-transform">
            <path d="M16 2l12 7v14l-12 7-12-7V9z" fill="currentColor" />
            <path d="M16 8c-4 4-5 9-1 16 1-5 4-9 8-11-3 0-5 1-7 3 0-3 0-5 0-8z" fill="#c6f35c" />
          </svg>
          <span class="font-display text-[19px] font-semibold tracking-[-0.02em] text-[#10291a] leading-none">SIGRA</span>
        </button>

        <button
          type="button"
          @click.stop="router.push(isLoggedIn ? dashboardPath : '/')"
          class="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full moss-glass text-[10px] font-mono-num uppercase tracking-[0.14em] text-[#2c4434] hover:text-[#10291a] transition-colors"
        >
          <LayoutDashboard v-if="isLoggedIn" class="w-3 h-3 text-[#4f8a12]" />
          <ArrowLeft v-else class="w-3 h-3" />
          {{ isLoggedIn ? 'Dashboard' : 'Landing' }}
        </button>

        <span
          class="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono-num uppercase tracking-wider border"
          :class="
            dbStatus.connected
              ? 'bg-[#c6f35c]/75 text-[#10291a] border-[#a9dd3a]'
              : 'bg-white/70 text-[#d93829] border-[#d93829]/30'
          "
        >
          <Database class="w-3 h-3" />
          {{ dbStatus.connected ? 'Data Live' : 'Offline' }}
        </span>
      </div>

      <!-- Top-Center Floating 3-Segment Search & Filter Pill -->
      <div
        class="pointer-events-auto relative hidden md:flex items-center rounded-full moss-glass pl-2 pr-1.5 py-1.5 text-xs"
        @click.stop
      >
        <button
          type="button"
          @click="toggleMenu('disaster')"
          class="flex items-center gap-2 px-3.5 py-1.5 rounded-full hover:bg-[#10291a]/[0.06] transition-colors text-[#10291a]"
        >
          <MapPin class="w-3.5 h-3.5 text-[#4f8a12] shrink-0" />
          <span class="font-medium max-w-[175px] truncate">{{ currentDisaster.shortName }}</span>
        </button>

        <span class="w-px h-4 bg-[#10291a]/15" />

        <button
          type="button"
          @click="toggleMenu('status')"
          class="flex items-center gap-2 px-3.5 py-1.5 rounded-full hover:bg-[#10291a]/[0.06] transition-colors text-[#2c4434]"
        >
          <Calendar class="w-3.5 h-3.5 text-[#2c4434]/65 shrink-0" />
          <span class="whitespace-nowrap font-mono-num text-[11px]">
            {{
              selectedStatusFilter === 'all'
                ? 'Nov – Des 2026'
                : `Status: ${selectedStatusFilter.toUpperCase()}`
            }}
          </span>
        </button>

        <span class="w-px h-4 bg-[#10291a]/15" />

        <button
          type="button"
          @click="toggleMenu('commodity')"
          class="flex items-center gap-2 px-3.5 py-1.5 rounded-full hover:bg-[#10291a]/[0.06] transition-colors text-[#2c4434]"
        >
          <Package class="w-3.5 h-3.5 text-[#2c4434]/65 shrink-0" />
          <span class="whitespace-nowrap capitalize">{{ selectedCommodity }}</span>
        </button>

        <button
          type="button"
          @click="toggleMenu('search')"
          class="ml-1.5 w-8 h-8 rounded-full bg-[#c6f35c] hover:bg-[#a9dd3a] text-[#10291a] flex items-center justify-center shadow-[0_4px_14px_rgba(16,41,26,0.16)] transition-transform active:scale-95"
          title="Cari posko / gudang / komoditas"
        >
          <Search class="w-3.5 h-3.5" />
        </button>

        <!-- Dropdown: Disaster Selector -->
        <div
          v-if="openMenu === 'disaster'"
          class="absolute top-14 left-0 w-76 rounded-2xl moss-glass-strong p-2 space-y-1 z-50"
        >
          <div class="px-3 py-1.5 text-[10px] font-mono-num font-semibold uppercase tracking-wider text-[#2c4434]/60">
            Pilih Wilayah Bencana
          </div>
          <button
            v-for="d in disasters"
            :key="d.id"
            type="button"
            @click="selectedDisasterId = d.id; openMenu = null"
            class="w-full text-left px-3 py-2 rounded-xl flex items-center justify-between transition-colors"
            :class="selectedDisasterId === d.id ? 'bg-[#10291a] text-white' : 'hover:bg-[#10291a]/[0.06] text-[#10291a]'"
          >
            <div class="pr-2">
              <div class="text-xs font-semibold">{{ d.name }}</div>
              <div class="text-[10px] opacity-65">{{ d.region }} · {{ d.dateRange }}</div>
            </div>
            <span
              class="px-2 py-0.5 rounded font-mono-num text-[9px] uppercase font-semibold shrink-0"
              :class="d.status === 'tanggap darurat' ? 'bg-[#c6f35c] text-[#10291a]' : 'bg-[#10291a]/10 text-[#2c4434]'"
            >
              {{ d.status }}
            </span>
          </button>
        </div>

        <!-- Dropdown: Status Filter -->
        <div
          v-if="openMenu === 'status'"
          class="absolute top-14 left-44 w-52 rounded-2xl moss-glass-strong p-2 space-y-1 z-50"
        >
          <div class="px-3 py-1.5 text-[10px] font-mono-num font-semibold uppercase tracking-wider text-[#2c4434]/60">
            Filter Kondisi Persediaan
          </div>
          <button
            v-for="st in [
              { id: 'all', label: 'Semua Status', dot: 'bg-[#10291a]' },
              { id: 'kritis', label: 'Kritis (<40%)', dot: 'bg-[#d93829]' },
              { id: 'menipis', label: 'Menipis (40–79%)', dot: 'bg-[#d97706]' },
              { id: 'aman', label: 'Aman (≥80%)', dot: 'bg-[#4f8a12]' },
            ]"
            :key="st.id"
            type="button"
            @click="selectedStatusFilter = st.id; openMenu = null"
            class="w-full text-left px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs transition-colors"
            :class="selectedStatusFilter === st.id ? 'bg-[#10291a] text-white font-semibold' : 'hover:bg-[#10291a]/[0.06] text-[#10291a]'"
          >
            <span class="w-2 h-2 rounded-full" :class="st.dot" />
            {{ st.label }}
          </button>
        </div>

        <!-- Dropdown: Commodity Category -->
        <div
          v-if="openMenu === 'commodity'"
          class="absolute top-14 right-8 w-52 rounded-2xl moss-glass-strong p-2 space-y-1 z-50"
        >
          <div class="px-3 py-1.5 text-[10px] font-mono-num font-semibold uppercase tracking-wider text-[#2c4434]/60">
            Kategori Komoditas
          </div>
          <button
            v-for="cat in categories"
            :key="cat"
            type="button"
            @click="selectedCommodity = cat; openMenu = null"
            class="w-full text-left px-3 py-2 rounded-xl text-xs capitalize transition-colors"
            :class="selectedCommodity === cat ? 'bg-[#10291a] text-white font-semibold' : 'hover:bg-[#10291a]/[0.06] text-[#10291a]'"
          >
            {{ cat }}
          </button>
        </div>

        <!-- Dropdown: Quick Search Input -->
        <div
          v-if="openMenu === 'search'"
          class="absolute top-14 right-0 w-72 rounded-2xl moss-glass-strong p-3 space-y-2 z-50"
        >
          <div class="relative">
            <Search class="w-3.5 h-3.5 text-[#2c4434]/55 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              v-model="quickSearchQuery"
              type="text"
              autofocus
              placeholder="Cari Samarinda, Palangka, Balikpapan..."
              class="w-full pl-8 pr-7 py-2 rounded-xl bg-white border border-[#10291a]/15 text-xs text-[#10291a] placeholder-[#2c4434]/45 focus:outline-none focus:border-[#10291a]"
            />
            <button
              v-if="quickSearchQuery"
              type="button"
              @click="quickSearchQuery = ''"
              class="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#2c4434]/60 hover:text-[#10291a]"
            >
              <X class="w-3.5 h-3.5" />
            </button>
          </div>
          <div class="flex items-center justify-between text-[11px] text-[#2c4434]/75 px-1">
            <span>{{ filteredLocations.length }} titik lokasi</span>
            <button
              type="button"
              @click="showRoutes = !showRoutes"
              class="inline-flex items-center gap-1 font-mono-num text-[10.5px] uppercase text-[#10291a] font-semibold"
            >
              <Route class="w-3 h-3 text-[#4f8a12]" />
              Rute 3D: {{ showRoutes ? 'ON' : 'OFF' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Top-Right: 2D/3D Switcher, Route Toggle, Notifications, Role Switcher -->
      <div class="pointer-events-auto relative flex items-center gap-2" @click.stop>
        <!-- 2D / 3D Mode Switcher -->
        <div class="inline-flex items-center p-1 rounded-full moss-glass text-[11px] font-mono-num uppercase tracking-wider">
          <button
            type="button"
            @click="mapMode = '2d'; selectedLocationId = null"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full transition-colors"
            :class="mapMode === '2d' ? 'bg-[#10291a] text-[#c6f35c] font-semibold' : 'text-[#2c4434]/75 hover:text-[#10291a]'"
            title="Peta 2D nyata (Indonesia · Demo Kalimantan)"
          >
            <MapIcon class="w-3 h-3" />
            2D
          </button>
          <button
            type="button"
            @click="mapMode = '3d'; selectedLocationId = null"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full transition-colors"
            :class="mapMode === '3d' ? 'bg-[#10291a] text-[#c6f35c] font-semibold' : 'text-[#2c4434]/75 hover:text-[#10291a]'"
            title="Peta 3D Terrain (Indonesia · Demo Kalimantan)"
          >
            <Cuboid class="w-3 h-3" />
            3D
          </button>
        </div>

        <button
          type="button"
          @click="showRoutes = !showRoutes"
          class="hidden xl:inline-flex items-center gap-1.5 px-3 py-2 rounded-full moss-glass text-[11px] font-mono-num uppercase tracking-wider transition-colors"
          :class="showRoutes ? 'text-[#10291a] font-semibold' : 'text-[#2c4434]/60'"
          title="Tampilkan / sembunyikan rute logistik"
        >
          <Route class="w-3.5 h-3.5" :class="showRoutes ? 'text-[#4f8a12]' : 'text-[#2c4434]/45'" />
          <span>Rute</span>
        </button>

        <button
          type="button"
          @click="toggleMenu('notifications')"
          class="relative w-10 h-10 rounded-full moss-glass flex items-center justify-center text-[#10291a] hover:bg-white transition-colors"
          title="Notifikasi Terbaru"
        >
          <Bell class="w-4 h-4" />
          <span class="absolute top-2 right-2.5 w-2 h-2 rounded-full bg-[#d93829] ring-2 ring-[#f6f7f4]" />
        </button>

        <!-- Auth Controls: Guest (Masuk & Daftar) OR Authenticated Account Menu (NO role switcher) -->
        <template v-if="!isLoggedIn">
          <button
            type="button"
            @click="goToLogin('login')"
            class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full moss-glass hover:bg-white text-xs font-mono-num uppercase tracking-wider text-[#10291a] font-semibold transition-colors"
          >
            <LogIn class="w-3.5 h-3.5 text-[#4f8a12]" />
            <span>Masuk</span>
          </button>
          <button
            type="button"
            @click="goToLogin('register')"
            class="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#10291a] hover:bg-[#2c4434] text-[#c6f35c] text-xs font-mono-num uppercase tracking-wider font-semibold shadow-md transition-colors"
          >
            <UserPlus class="w-3.5 h-3.5" />
            <span>Daftar</span>
          </button>
        </template>

        <button
          v-else
          type="button"
          @click="toggleMenu('account')"
          class="flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 rounded-full moss-glass hover:bg-white transition-colors"
        >
          <span class="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-mono-num font-bold bg-[#10291a] text-[#c6f35c]">
            {{ currentRole.initials }}
          </span>
          <div class="text-left hidden sm:block">
            <div class="text-xs font-semibold text-[#10291a] leading-tight">{{ currentRole.name }}</div>
            <div class="text-[10px] font-mono-num text-[#2c4434]/70 leading-tight">{{ currentRole.roleLabel }}</div>
          </div>
          <ChevronDown class="w-3.5 h-3.5 text-[#2c4434]/65" />
        </button>

        <!-- Notifications Popover -->
        <div
          v-if="openMenu === 'notifications'"
          class="absolute top-13 right-12 w-80 sm:w-96 rounded-2xl moss-glass-strong p-3 space-y-2 z-50"
        >
          <div class="flex items-center justify-between px-1.5 pb-1.5 border-b border-[#10291a]/10">
            <span class="font-display text-xs font-semibold text-[#10291a]">Pemberitahuan Terbaru</span>
            <span class="chip">{{ notifications.length }} terbaru</span>
          </div>
          <div class="space-y-1.5 max-h-80 overflow-y-auto moss-scroll">
            <div
              v-for="n in notifications"
              :key="n.id"
              class="p-2.5 rounded-xl bg-white/80 hover:bg-white border border-[#10291a]/10 transition-colors"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-semibold text-[#10291a]">{{ n.title }}</span>
                <span class="text-[10px] font-mono-num text-[#4f8a12] shrink-0">{{ n.rule }}</span>
              </div>
              <p class="text-[11px] text-[#2c4434]/80 mt-1 leading-relaxed">{{ n.desc }}</p>
              <div class="text-[10px] font-mono-num text-[#2c4434]/50 mt-1">{{ n.time }}</div>
            </div>
          </div>
        </div>

        <!-- Authenticated Account Menu (Single Active Session, No Actor Switcher) -->
        <div
          v-if="openMenu === 'account' && isLoggedIn"
          class="absolute top-13 right-0 w-68 rounded-2xl moss-glass-strong p-3 space-y-2.5 z-50"
        >
          <div class="px-2 py-1 border-b border-[#10291a]/10">
            <div class="text-xs font-semibold text-[#10291a]">{{ currentRole.name }}</div>
            <div class="text-[10.5px] font-mono-num text-[#4f8a12] mt-0.5">{{ currentRole.roleLabel }}</div>
            <div class="text-[10.5px] text-[#2c4434]/70 mt-0.5 truncate">{{ currentRole.scope }}</div>
          </div>

          <div class="space-y-1.5">
            <button
              type="button"
              @click="openMenu = null; router.push(dashboardPath)"
              class="w-full px-3 py-2 rounded-xl bg-[#10291a] hover:bg-[#2c4434] text-[#c6f35c] text-[11px] font-mono-num uppercase tracking-wider font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <LayoutDashboard class="w-3.5 h-3.5" />
              Dashboard Utama
            </button>

            <button
              v-if="isWarga"
              type="button"
              @click="openMenu = null; activeTab = 'donations'"
              class="w-full px-3 py-2 rounded-xl bg-[#c6f35c] hover:bg-[#a9dd3a] text-[#10291a] text-[11px] font-mono-num uppercase tracking-wider font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Heart class="w-3.5 h-3.5" />
              Ajukan Donasi Barang
            </button>

            <button
              type="button"
              @click="handleLogout"
              class="w-full px-3 py-2 rounded-xl bg-[#e7ebe8] hover:bg-[#d93829] hover:text-white text-[#10291a] text-[11px] font-mono-num uppercase tracking-wider font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <LogOut class="w-3.5 h-3.5" />
              Keluar
            </button>
          </div>
        </div>
      </div>
    </header>

    <!-- ==================== LEFT FLOATING ICON RAIL ==================== -->
    <nav
      class="fixed left-4 top-22 z-40 flex flex-col items-center gap-1.5 p-1.5 rounded-full moss-glass"
      aria-label="Navigasi utama SIGRA"
    >
      <button
        v-for="item in navItems"
        :key="item.id"
        type="button"
        @click.stop="activeTab = item.id"
        class="group relative w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200"
        :class="
          activeTab === item.id
            ? 'bg-[#10291a] text-[#c6f35c] shadow-[0_6px_18px_rgba(16,41,26,0.28)]'
            : 'text-[#2c4434]/75 hover:text-[#10291a] hover:bg-[#10291a]/[0.08]'
        "
        :title="item.label"
      >
        <component :is="item.icon" class="w-4 h-4" />
        <span
          class="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-2 transition-all absolute left-full ml-2 px-2.5 py-1 rounded-md bg-[#10291a] text-white text-[10.5px] font-mono-num uppercase tracking-wider whitespace-nowrap shadow-xl"
        >
          {{ item.label }}
        </span>
      </button>
    </nav>

    <!-- ==================== FLOATING MOSSLINE OPERATIONAL PANELS ==================== -->
    <SigraPanels
      v-if="activeTab !== 'map'"
      :active-tab="activeTab"
      :role="currentRole"
      :is-authenticated="isLoggedIn"
      :locations="locations"
      :batches="batches"
      :requests="requests"
      :donations="donations"
      :audit-logs="auditLogs"
      :transparency="transparency"
      :commodities="commodities"
      @close="activeTab = 'map'"
      @focus-location="handleFocusLocation"
      @approve-request="handleApproveRequest"
      @dispatch-fefo="handleDispatchFefo"
      @submit-donation="handleSubmitDonation"
      @require-auth="(mode) => goToLogin(mode, activeTab)"
    />

    <!-- ==================== TOAST FEEDBACK ==================== -->
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0 translate-y-2"
      enter-to-class="opacity-100 translate-y-0"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100 translate-y-0"
      leave-to-class="opacity-0 translate-y-2"
    >
      <div
        v-if="toastMsg"
        class="fixed top-20 right-6 z-50 px-4 py-2.5 rounded-full bg-[#10291a] text-white text-xs font-medium flex items-center gap-2 shadow-2xl"
      >
        <span class="w-2 h-2 rounded-full bg-[#c6f35c]" />
        {{ toastMsg }}
      </div>
    </Transition>
  </div>
</template>
