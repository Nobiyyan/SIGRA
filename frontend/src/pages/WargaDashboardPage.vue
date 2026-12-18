<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  AlertTriangle,
  ArrowRight,
  Heart,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-vue-next'
import DashboardMapHighlight from '../components/DashboardMapHighlight.vue'
import {
  createDonationApi,
  fetchMyDonationsApi,
  fetchSigraOverview,
} from '../api/sigraApi.js'
import { extractApiError } from '../api/httpClient.js'
import { useAuthStore } from '../stores/authStore.js'

const router = useRouter()
const auth = useAuthStore()

const activeTab = ref('dashboard') // 'dashboard' | 'donate' | 'transparency'
const loading = ref(false)
const submitting = ref(false)
const toast = ref({ text: '', type: 'ok' })

const locations = ref([])
const routes = ref([])
const commodities = ref([])
const publicDonations = ref([])
const myDonations = ref([])
const transparency = ref([])

const trackQuery = ref('')
const donationSuccessCode = ref('')
const donationForm = ref({
  idKomoditas: 'KMD-01',
  qty: 50,
  idPoskoPreferensi: '',
  expiryEst: '2027-08-30',
  anonymous: false,
})

const donationStages = [
  'Diajukan',
  'Diverifikasi',
  'Masuk Gudang',
  'Didistribusikan',
  'Diterima Posko',
]

function notifyToast(text, type = 'ok') {
  toast.value = { text, type }
  setTimeout(() => {
    if (toast.value.text === text) toast.value = { text: '', type: 'ok' }
  }, 4500)
}

async function loadAll() {
  loading.value = true
  try {
    const [ov, mine] = await Promise.all([
      fetchSigraOverview(),
      fetchMyDonationsApi().catch(() => []),
    ])
    locations.value = ov.locations || []
    routes.value = ov.routes || []
    commodities.value = ov.commodities || []
    publicDonations.value = ov.donations || []
    transparency.value = ov.transparency || []
    myDonations.value = mine || []

    if (commodities.value.length > 0 && !commodities.value.some((c) => c.id_komoditas === donationForm.value.idKomoditas)) {
      donationForm.value.idKomoditas = commodities.value[0].id_komoditas
    }
  } catch (err) {
    notifyToast(extractApiError(err, 'Gagal memuat data dashboard warga'), 'err')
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

const criticalPoskos = computed(() =>
  poskosSorted.value.filter((p) => p.status === 'kritis' || p.status === 'menipis')
)

const totalRefugees = computed(() =>
  poskosSorted.value.reduce((acc, p) => acc + (p.refugees?.total || 0), 0)
)

const selectedCommodityObj = computed(
  () => commodities.value.find((c) => c.id_komoditas === donationForm.value.idKomoditas) || null
)

const trackedDonation = computed(() => {
  const q = trackQuery.value.trim().toLowerCase()
  const pool = [...myDonations.value, ...publicDonations.value]
  if (!q) return myDonations.value[0] || publicDonations.value[0] || null
  return pool.find((d) => d.code.toLowerCase().includes(q)) || null
})

function donateToPosko(posko) {
  if (posko?.id) {
    donationForm.value.idPoskoPreferensi = posko.id
  }
  activeTab.value = 'donate'
}

function handleMapAction(_actionTab, loc) {
  if (loc && loc.type === 'posko') {
    donateToPosko(loc)
  } else {
    activeTab.value = 'donate'
  }
}

async function handleCreateDonation() {
  if (!donationForm.value.qty || donationForm.value.qty <= 0) return
  submitting.value = true
  try {
    const targetPosko = poskosSorted.value.find((p) => p.id === donationForm.value.idPoskoPreferensi)
    const res = await createDonationApi({
      idBencana: targetPosko?.disasterId || 'BNC-01',
      idKomoditas: donationForm.value.idKomoditas,
      idPoskoPreferensi: donationForm.value.idPoskoPreferensi || null,
      isAnonim: donationForm.value.anonymous ? 1 : 0,
      jumlah: Number(donationForm.value.qty),
      perkiraanKedaluwarsa: donationForm.value.expiryEst || null,
      jadwalAntar: new Date().toISOString().slice(0, 10),
    })
    donationSuccessCode.value = res.kodeDonasi
    trackQuery.value = res.kodeDonasi
    notifyToast(`Donasi berhasil diajukan! Kode lacak Anda: ${res.kodeDonasi}`)
    await loadAll()
  } catch (err) {
    notifyToast(extractApiError(err, 'Gagal mengajukan donasi barang'), 'err')
  } finally {
    submitting.value = false
  }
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
          <span class="chip">Warga / Donatur</span>
        </div>

        <div class="flex items-center gap-2">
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

          <div class="hidden sm:flex items-center gap-2 pl-2 pr-3 py-1 rounded-full moss-glass text-xs">
            <span class="w-6 h-6 rounded-full bg-[#10291a] text-[#c6f35c] flex items-center justify-center font-mono-num text-[10px] font-bold">
              DN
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
        </div>
      </div>

      <!-- Primary Menu Tabs (Dashboard is Main/Default) -->
      <div class="max-w-7xl mx-auto px-5 pb-3 flex flex-wrap gap-1.5">
        <button
          v-for="tab in [
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'donate', label: `Ajukan & Donasi Saya (${myDonations.length})`, icon: Heart },
            { id: 'transparency', label: 'Lacak & Transparansi', icon: ShieldCheck },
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
          badge="Peta Kebutuhan Bantuan"
          title="Peta 3D Wilayah Terdampak & Posko Pengungsian"
          subtitle="Klik pin posko di peta untuk melihat kebutuhan paling mendesak lalu langsung ajukan donasi barang ke lokasi tersebut."
          :locations="locations"
          :routes="routes"
          role-id="warga"
          default-mode="3d"
          @open-action="handleMapAction"
        />

        <!-- 4 KPI Cards -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="rounded-2xl bg-[#10291a] text-white p-5">
            <div class="flex items-center justify-between font-mono-num text-[10.5px] uppercase tracking-wider text-white/70">
              <span>Donasi Saya</span>
              <Heart class="w-4 h-4 text-[#c6f35c]" />
            </div>
            <div class="font-mono-num text-3xl font-semibold text-[#c6f35c] mt-2">
              {{ myDonations.length }}
            </div>
            <button
              type="button"
              @click="activeTab = 'donate'"
              class="text-xs text-[#c6f35c] underline mt-1 inline-block"
            >
              + Ajukan donasi barang
            </button>
          </div>

          <div class="rounded-2xl bg-white border border-[#10291a]/10 p-5">
            <div class="flex items-center justify-between font-mono-num text-[10.5px] uppercase tracking-wider text-[#2c4434]/70">
              <span>Posko Butuh Bantuan</span>
              <AlertTriangle class="w-4 h-4 text-[#d93829]" />
            </div>
            <div class="font-mono-num text-3xl font-semibold text-[#d93829] mt-2">
              {{ criticalPoskos.length }} Posko
            </div>
            <div class="text-xs text-[#2c4434]/70 mt-1">Status kritis &amp; menipis</div>
          </div>

          <div class="rounded-2xl bg-white border border-[#10291a]/10 p-5">
            <div class="flex items-center justify-between font-mono-num text-[10.5px] uppercase tracking-wider text-[#2c4434]/70">
              <span>Pengungsi Terdata</span>
              <Users class="w-4 h-4 text-[#4f8a12]" />
            </div>
            <div class="font-mono-num text-3xl font-semibold text-[#10291a] mt-2">
              {{ totalRefugees.toLocaleString('id-ID') }}
            </div>
            <div class="text-xs text-[#2c4434]/70 mt-1">Jiwa di {{ poskosSorted.length }} posko aktif</div>
          </div>

          <div class="rounded-2xl bg-white border border-[#10291a]/10 p-5">
            <div class="flex items-center justify-between font-mono-num text-[10.5px] uppercase tracking-wider text-[#2c4434]/70">
              <span>Total Donasi Publik</span>
              <ShieldCheck class="w-4 h-4 text-[#4f8a12]" />
            </div>
            <div class="font-mono-num text-3xl font-semibold text-[#10291a] mt-2">
              {{ publicDonations.length }}
            </div>
            <div class="text-xs text-[#2c4434]/70 mt-1">Semua dapat dilacak via kode</div>
          </div>
        </div>

        <!-- Posko Paling Membutuhkan -->
        <section class="rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
          <div class="px-5 py-4 border-b border-[#10291a]/10 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="font-display text-base font-semibold">Posko yang Paling Membutuhkan Saat Ini</h3>
              <p class="text-xs text-[#2c4434]/70">Pilih posko tujuan jika Anda ingin memprioritaskan donasi barang ke wilayah tertentu.</p>
            </div>
            <button
              type="button"
              @click="activeTab = 'donate'"
              class="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10291a] hover:bg-[#2c4434] text-white text-xs font-mono-num uppercase tracking-wider"
            >
              <Heart class="w-3.5 h-3.5 text-[#c6f35c]" />
              Berdonasi Sekarang
            </button>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-5">
            <div
              v-for="p in poskosSorted.slice(0, 6)"
              :key="p.id"
              class="rounded-2xl bg-[#f6f7f4] border border-[#10291a]/10 p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div class="flex items-center justify-between gap-2">
                  <span
                    class="px-2 py-0.5 rounded font-mono-num text-[10px] uppercase font-semibold"
                    :class="
                      p.status === 'kritis'
                        ? 'bg-[#d93829]/12 text-[#d93829]'
                        : p.status === 'menipis'
                          ? 'bg-amber-500/15 text-[#b45309]'
                          : 'bg-[#c6f35c]/70 text-[#10291a]'
                    "
                  >
                    {{ p.status }} · {{ p.fulfillmentPct }}% terpenuhi
                  </span>
                  <span class="font-mono-num text-[11px] text-[#2c4434]/70">Skor {{ p.priorityScore.toFixed(1) }}</span>
                </div>
                <div class="font-display font-semibold text-sm text-[#10291a] mt-2">{{ p.name }}</div>
                <div class="text-xs text-[#2c4434]/75 mt-0.5">
                  {{ p.province }} · {{ p.refugees?.total?.toLocaleString('id-ID') || 0 }} pengungsi
                </div>
              </div>
              <button
                type="button"
                @click="donateToPosko(p)"
                class="w-full py-2 rounded-lg bg-white hover:bg-[#10291a] hover:text-[#c6f35c] border border-[#10291a]/15 text-xs font-mono-num uppercase tracking-wider font-semibold transition-colors"
              >
                Donasi ke Posko Ini →
              </button>
            </div>
          </div>
        </section>
      </template>

      <!-- ==================== TAB 2: AJUKAN & DONASI SAYA ==================== -->
      <template v-else-if="activeTab === 'donate'">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <!-- Left: Form Ajukan Donasi -->
          <section class="lg:col-span-5 rounded-2xl bg-white border border-[#10291a]/10 p-6 h-fit">
            <span class="chip">Donasi Barang</span>
            <h2 class="font-display text-xl font-semibold mt-3">Ajukan Donasi Barang Bantuan</h2>
            <p class="text-xs text-[#2c4434]/75 mt-1">
              Khusus bantuan dalam bentuk barang layak pakai dengan sisa masa simpan lebih dari 30 hari.
            </p>

            <form class="mt-5 space-y-3.5 text-xs" @submit.prevent="handleCreateDonation">
              <div>
                <label class="block font-medium text-[#2c4434] mb-1">Jenis Barang Bantuan</label>
                <select
                  v-model="donationForm.idKomoditas"
                  class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 text-[#10291a]"
                >
                  <option v-for="c in commodities" :key="c.id_komoditas" :value="c.id_komoditas">
                    {{ c.nama_komoditas }} ({{ c.nama_satuan }})
                  </option>
                </select>
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block font-medium text-[#2c4434] mb-1">
                    Jumlah ({{ selectedCommodityObj?.nama_satuan || 'unit' }})
                  </label>
                  <input
                    v-model.number="donationForm.qty"
                    type="number"
                    min="1"
                    required
                    class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num"
                  />
                </div>
                <div>
                  <label class="block font-medium text-[#2c4434] mb-1">Perkiraan Kedaluwarsa</label>
                  <input
                    v-model="donationForm.expiryEst"
                    type="date"
                    class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label class="block font-medium text-[#2c4434] mb-1">Posko Tujuan (Opsional)</label>
                <select
                  v-model="donationForm.idPoskoPreferensi"
                  class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 text-[#10291a]"
                >
                  <option value="">Umum (Diarahkan ke posko paling membutuhkan)</option>
                  <option v-for="p in poskosSorted" :key="p.id" :value="p.id">
                    {{ p.name }} ({{ p.status }})
                  </option>
                </select>
              </div>

              <label class="flex items-center gap-2 text-[#2c4434] cursor-pointer pt-1">
                <input v-model="donationForm.anonymous" type="checkbox" class="accent-[#10291a]" />
                <span>Sembunyikan nama saya di halaman publik (Anonim)</span>
              </label>

              <button
                type="submit"
                :disabled="submitting"
                class="w-full py-3 rounded-lg bg-[#10291a] hover:bg-[#2c4434] disabled:opacity-50 text-white font-mono-num uppercase tracking-wider text-xs font-medium inline-flex items-center justify-center gap-2"
              >
                <span>{{ submitting ? 'Mengirim...' : 'Ajukan & Buat Kode Lacak' }}</span>
                <ArrowRight class="w-4 h-4 text-[#c6f35c]" />
              </button>

              <div
                v-if="donationSuccessCode"
                class="rounded-xl bg-[#c6f35c]/45 border border-[#a9dd3a] px-3.5 py-2.5 text-[#10291a]"
              >
                Donasi berhasil tercatat! Kode lacak Anda: <strong class="font-mono-num">{{ donationSuccessCode }}</strong>
              </div>
            </form>
          </section>

          <!-- Right: Riwayat Donasi Saya -->
          <section class="lg:col-span-7 rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
            <div class="px-5 py-4 border-b border-[#10291a]/10 flex items-center justify-between">
              <div>
                <h2 class="font-display text-base font-semibold">Riwayat Donasi Saya</h2>
                <p class="text-xs text-[#2c4434]/70">Pantau perjalanan setiap donasi hingga diterima di posko.</p>
              </div>
              <span class="chip">{{ myDonations.length }} donasi</span>
            </div>

            <div class="divide-y divide-[#10291a]/10">
              <div v-for="d in myDonations" :key="d.code" class="p-5 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div class="font-mono-num text-xs font-semibold text-[#4f8a12]">{{ d.code }}</div>
                    <div class="text-sm font-semibold text-[#10291a] mt-0.5">
                      {{ d.commodity }} · {{ d.qty }} {{ d.unit }}
                    </div>
                    <div class="text-xs text-[#2c4434]/75">Tujuan: {{ d.target }}</div>
                  </div>
                  <span class="chip">{{ d.status }}</span>
                </div>

                <div class="grid grid-cols-5 gap-1.5">
                  <div v-for="(stage, i) in donationStages" :key="stage" class="text-center">
                    <div
                      class="h-1.5 rounded-full mb-1.5"
                      :class="i <= d.stageIndex ? 'bg-[#4f8a12]' : 'bg-[#10291a]/12'"
                    />
                    <span
                      class="text-[10px] leading-tight block"
                      :class="i <= d.stageIndex ? 'text-[#10291a] font-semibold' : 'text-[#2c4434]/45'"
                    >
                      {{ stage }}
                    </span>
                  </div>
                </div>
              </div>

              <div v-if="myDonations.length === 0" class="px-5 py-12 text-center text-xs text-[#2c4434]/65">
                Anda belum memiliki riwayat donasi. Silakan ajukan donasi barang pertama Anda di formulir sebelah kiri.
              </div>
            </div>
          </section>
        </div>
      </template>

      <!-- ==================== TAB 3: LACAK & TRANSPARANSI ==================== -->
      <template v-else-if="activeTab === 'transparency'">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section class="lg:col-span-7 rounded-2xl bg-white border border-[#10291a]/10 p-5 space-y-4">
            <h2 class="font-display text-base font-semibold">Lacak Kode Donasi</h2>
            <div class="relative">
              <Search class="w-4 h-4 text-[#2c4434]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                v-model="trackQuery"
                type="text"
                placeholder="Masukkan kode donasi, mis. DON-2026-001"
                class="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 text-xs"
              />
            </div>

            <div v-if="trackedDonation" class="pt-2 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#10291a]/10">
                <div>
                  <div class="font-mono-num text-xs text-[#4f8a12] font-semibold">{{ trackedDonation.code }}</div>
                  <div class="text-sm font-semibold text-[#10291a] mt-0.5">
                    {{ trackedDonation.commodity }} · {{ trackedDonation.qty }} {{ trackedDonation.unit }}
                  </div>
                  <div class="text-xs text-[#2c4434]/75">Tujuan: {{ trackedDonation.target }}</div>
                </div>
                <span class="chip">{{ trackedDonation.status }}</span>
              </div>
              <div class="grid grid-cols-5 gap-1.5">
                <div v-for="(stage, i) in donationStages" :key="stage" class="text-center">
                  <div
                    class="h-1.5 rounded-full mb-1.5"
                    :class="i <= trackedDonation.stageIndex ? 'bg-[#4f8a12]' : 'bg-[#10291a]/12'"
                  />
                  <span
                    class="text-[10px] leading-tight block"
                    :class="i <= trackedDonation.stageIndex ? 'text-[#10291a] font-semibold' : 'text-[#2c4434]/45'"
                  >
                    {{ stage }}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section class="lg:col-span-5 rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
            <div class="px-5 py-4 border-b border-[#10291a]/10">
              <h2 class="font-display text-base font-semibold">Laporan Transparansi Publik</h2>
            </div>
            <div class="divide-y divide-[#10291a]/10 max-h-[420px] overflow-y-auto moss-scroll">
              <div v-for="t in transparency" :key="t.disaster + t.commodity" class="px-5 py-3 text-xs flex justify-between gap-3">
                <div>
                  <div class="font-semibold text-[#10291a]">{{ t.commodity }}</div>
                  <div class="text-[#2c4434]/70">{{ t.disaster }}</div>
                </div>
                <div class="text-right font-mono-num">
                  <div class="font-semibold text-[#4f8a12]">Diterima: {{ t.received }}</div>
                  <div class="text-[#2c4434]/65">Dikirim: {{ t.distributed }}</div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </template>
    </main>
  </div>
</template>
