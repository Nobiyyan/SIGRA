<script setup>
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  Bell,
  Boxes,
  Calendar,
  ChevronDown,
  Compass,
  Heart,
  Home,
  MapPin,
  Package,
  Route,
  Search,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-vue-next'
import KalimantanDiorama3D from '../components/KalimantanDiorama3D.vue'
import SigraPanels from '../components/SigraPanels.vue'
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

const validTabs = new Set(['map', 'dashboard', 'warehouse', 'distribution', 'donations', 'transparency'])
const initialTab = validTabs.has(String(route.query.tab || '')) ? String(route.query.tab) : 'map'

const activeTab = ref(initialTab)
const selectedLocationId = ref('pos-samarinda')
const selectedDisasterId = ref('all')
const selectedStatusFilter = ref('all')
const selectedCommodity = ref('Semua Komoditas')
const showRoutes = ref(true)
const currentRoleId = ref('admin')

const requests = ref(INITIAL_REQUESTS.map((r) => ({ ...r })))
const donations = ref(INITIAL_DONATIONS.map((d) => ({ ...d })))
const auditLogs = ref(AUDIT_LOGS.map((a) => ({ ...a })))

const openMenu = ref(null)
const quickSearchQuery = ref('')
const toastMsg = ref('')
const dioramaRef = ref(null)

watch(
  () => route.query.tab,
  (t) => {
    if (t && validTabs.has(String(t))) {
      activeTab.value = String(t)
    }
  }
)

const currentRole = computed(
  () => ROLES.find((r) => r.id === currentRoleId.value) || ROLES[0]
)

const currentDisaster = computed(
  () => DISASTERS.find((d) => d.id === selectedDisasterId.value) || DISASTERS[0]
)

const filteredLocations = computed(() => {
  return LOCATIONS.filter((loc) => {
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
      const hasNeed = loc.urgentNeeds.some((n) => n.category === selectedCommodity.value)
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
  { id: 'map', label: 'Peta 3D Kalimantan', icon: Home },
  { id: 'dashboard', label: 'Dashboard & Prioritas', icon: Compass },
  { id: 'warehouse', label: 'Gudang & Stok FEFO', icon: Boxes },
  { id: 'distribution', label: 'Permintaan & Distribusi', icon: Truck },
  { id: 'donations', label: 'Donasi & Lacak Kode', icon: Heart },
  { id: 'transparency', label: 'Transparansi & Audit Log', icon: ShieldCheck },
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
  }, 3400)
}

function handleOpenAction(targetTab, loc) {
  activeTab.value = targetTab
  if (loc) selectedLocationId.value = loc.id
}

function handleFocusLocation(locId) {
  activeTab.value = 'map'
  selectedLocationId.value = locId
}

function handleApproveRequest(reqId) {
  const r = requests.value.find((x) => x.id === reqId)
  if (!r) return
  r.status = 'disetujui'
  r.overdue24h = false
  auditLogs.value.unshift({
    id: `AUD-${9042 + auditLogs.value.length}`,
    time: 'Baru saja · 16 Des 2026',
    actor: `${currentRole.value.name} (${currentRole.value.id})`,
    table: 'permintaan',
    record: r.id,
    change: `Status permintaan: diajukan → disetujui (${r.qtyRequested} ${r.unit} ${r.commodity})`,
  })
  showToast(`Permintaan ${r.id} disetujui & tercatat di Audit Log`)
}

function handleDispatchFefo(reqId) {
  const r = requests.value.find((x) => x.id === reqId)
  if (!r) return
  const sj = `SJ/BPBD-KLM/2026/${845 + requests.value.length}`
  r.qtyFulfilled = r.qtyRequested
  r.status = 'dipenuhi'
  r.suratJalan = sj
  auditLogs.value.unshift({
    id: `AUD-${9042 + auditLogs.value.length}`,
    time: 'Baru saja · 16 Des 2026',
    actor: `${currentRole.value.name} (${currentRole.value.id})`,
    table: 'distribusi',
    record: sj,
    change: `Alokasi FEFO otomatis untuk ${r.poskoName}: ${r.qtyRequested} ${r.unit} ${r.commodity}`,
  })
  showToast(`Distribusi FEFO dikirim · Surat Jalan ${sj}`)
}

function handleSubmitDonation(newDonation) {
  donations.value.unshift(newDonation)
  auditLogs.value.unshift({
    id: `AUD-${9042 + auditLogs.value.length}`,
    time: 'Baru saja · 16 Des 2026',
    actor: `${newDonation.donorName} (Donatur)`,
    table: 'donasi',
    record: newDonation.code,
    change: `Donasi baru diajukan: ${newDonation.qty} ${newDonation.unit} ${newDonation.commodity}`,
  })
  showToast(`Donasi ${newDonation.code} berhasil diajukan!`)
}
</script>

<template>
  <div class="relative w-screen h-screen overflow-hidden bg-[#dfe3e0] text-[#10291a]" @click="closeMenus">
    <!-- ==================== FULLSCREEN 3D KALIMANTAN DIORAMA (MOSSLINE PALETTE) ==================== -->
    <KalimantanDiorama3D
      ref="dioramaRef"
      :locations="filteredLocations"
      :routes="SUPPLY_ROUTES"
      :selected-id="activeTab === 'map' ? selectedLocationId : null"
      :show-routes="showRoutes"
      :role-id="currentRoleId"
      @select="(id) => (selectedLocationId = id)"
      @open-action="handleOpenAction"
    />

    <!-- ==================== TOP FLOATING CHROME (MOSSLINE FROSTED GLASS) ==================== -->
    <header class="pointer-events-none fixed top-0 inset-x-0 z-40 px-5 py-4 flex items-center justify-between gap-4">
      <!-- Top-Left: Exact Mossline SIGRA Hexagon+Leaf Brand + Landing Back Link -->
      <div class="pointer-events-auto flex items-center gap-3">
        <button
          type="button"
          @click.stop="router.push('/')"
          class="flex items-center gap-2.5 group focus:outline-none"
          title="Kembali ke Landing Page SIGRA"
        >
          <svg viewBox="0 0 32 32" width="28" height="28" class="text-[#10291a] group-hover:scale-105 transition-transform">
            <path d="M16 2l12 7v14l-12 7-12-7V9z" fill="currentColor" />
            <path d="M16 8c-4 4-5 9-1 16 1-5 4-9 8-11-3 0-5 1-7 3 0-3 0-5 0-8z" fill="#c6f35c" />
          </svg>
          <span class="font-display text-[21px] font-semibold tracking-[-0.02em] text-[#10291a]">SIGRA</span>
        </button>

        <button
          type="button"
          @click.stop="router.push('/')"
          class="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full moss-glass text-[10px] font-mono-num uppercase tracking-[0.14em] text-[#2c4434] hover:text-[#10291a] transition-colors"
        >
          <ArrowLeft class="w-3 h-3" />
          Landing
        </button>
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
                ? '10 – 16 Des'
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
          <span class="whitespace-nowrap">{{ selectedCommodity }}</span>
        </button>

        <!-- Moss Lime Circular Search CTA -->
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
          class="absolute top-14 left-0 w-72 rounded-2xl moss-glass-strong p-2 space-y-1 z-50"
        >
          <div class="px-3 py-1.5 text-[10px] font-mono-num font-semibold uppercase tracking-wider text-[#2c4434]/60">
            Pilih Bencana Aktif Kalimantan
          </div>
          <button
            v-for="d in DISASTERS"
            :key="d.id"
            type="button"
            @click="selectedDisasterId = d.id; openMenu = null"
            class="w-full text-left px-3 py-2 rounded-xl flex items-center justify-between transition-colors"
            :class="selectedDisasterId === d.id ? 'bg-[#10291a] text-white' : 'hover:bg-[#10291a]/[0.06] text-[#10291a]'"
          >
            <div>
              <div class="text-xs font-semibold">{{ d.name }}</div>
              <div class="text-[10px] opacity-65">{{ d.region }} · {{ d.dateRange }}</div>
            </div>
            <span
              class="px-2 py-0.5 rounded font-mono-num text-[9px] uppercase font-semibold"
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
            Filter Status Stok (BR-41)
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
            v-for="cat in COMMODITY_CATEGORIES"
            :key="cat"
            type="button"
            @click="selectedCommodity = cat; openMenu = null"
            class="w-full text-left px-3 py-2 rounded-xl text-xs transition-colors"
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

      <!-- Top-Right: Route Toggle, Notifications, Role Switcher -->
      <div class="pointer-events-auto relative flex items-center gap-2.5" @click.stop>
        <button
          type="button"
          @click="showRoutes = !showRoutes"
          class="hidden xl:inline-flex items-center gap-1.5 px-3 py-2 rounded-full moss-glass text-[11px] font-mono-num uppercase tracking-wider transition-colors"
          :class="showRoutes ? 'text-[#10291a] font-semibold' : 'text-[#2c4434]/60'"
          title="Tampilkan / sembunyikan busur rute logistik 3D"
        >
          <Route class="w-3.5 h-3.5" :class="showRoutes ? 'text-[#4f8a12]' : 'text-[#2c4434]/45'" />
          <span>Rute 3D</span>
        </button>

        <button
          type="button"
          @click="toggleMenu('notifications')"
          class="relative w-10 h-10 rounded-full moss-glass flex items-center justify-center text-[#10291a] hover:bg-white transition-colors"
          title="Notifikasi SIGRA (BR-47)"
        >
          <Bell class="w-4 h-4" />
          <span class="absolute top-2 right-2.5 w-2 h-2 rounded-full bg-[#d93829] ring-2 ring-[#f6f7f4]" />
        </button>

        <button
          type="button"
          @click="toggleMenu('role')"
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
            <span class="font-display text-xs font-semibold text-[#10291a]">Notifikasi Sistem (BR-47)</span>
            <span class="chip">{{ NOTIFICATIONS.length }} aktif</span>
          </div>
          <div class="space-y-1.5 max-h-80 overflow-y-auto moss-scroll">
            <div
              v-for="n in NOTIFICATIONS"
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

        <!-- Role Switcher Popover -->
        <div
          v-if="openMenu === 'role'"
          class="absolute top-13 right-0 w-72 rounded-2xl moss-glass-strong p-2 space-y-1 z-50"
        >
          <div class="px-3 py-1.5 text-[10px] font-mono-num font-semibold uppercase tracking-wider text-[#2c4434]/60">
            Simulasi 4 Aktor SIGRA (BR-01)
          </div>
          <button
            v-for="r in ROLES"
            :key="r.id"
            type="button"
            @click="currentRoleId = r.id; openMenu = null; showToast(`Berpindah peran ke ${r.roleLabel}`)"
            class="w-full text-left px-3 py-2 rounded-xl flex items-center gap-3 transition-colors"
            :class="currentRoleId === r.id ? 'bg-[#10291a] text-white' : 'hover:bg-[#10291a]/[0.06] text-[#10291a]'"
          >
            <span
              class="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-mono-num font-bold shrink-0"
              :class="currentRoleId === r.id ? 'bg-[#c6f35c] text-[#10291a]' : 'bg-[#e7ebe8] text-[#10291a]'"
            >
              {{ r.initials }}
            </span>
            <div class="min-w-0">
              <div class="text-xs font-semibold truncate">{{ r.roleLabel }}</div>
              <div class="text-[10px] opacity-65 truncate">{{ r.name }} · {{ r.scope }}</div>
            </div>
          </button>
        </div>
      </div>
    </header>

    <!-- ==================== LEFT FLOATING ICON RAIL (MOSSLINE STYLE) ==================== -->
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
      :locations="LOCATIONS"
      :batches="STOCK_BATCHES"
      :requests="requests"
      :donations="donations"
      :audit-logs="auditLogs"
      :transparency="TRANSPARENCY_SUMMARY"
      @close="activeTab = 'map'"
      @focus-location="handleFocusLocation"
      @approve-request="handleApproveRequest"
      @dispatch-fefo="handleDispatchFefo"
      @submit-donation="handleSubmitDonation"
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
