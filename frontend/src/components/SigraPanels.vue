<script setup>
import { ref, computed } from 'vue'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Heart,
  Lock,
  LogIn,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Truck,
  UserPlus,
  Users,
  X,
} from 'lucide-vue-next'

const props = defineProps({
  activeTab: {
    type: String,
    required: true,
  },
  role: {
    type: Object,
    required: true,
  },
  isAuthenticated: {
    type: Boolean,
    default: false,
  },
  locations: {
    type: Array,
    required: true,
  },
  batches: {
    type: Array,
    required: true,
  },
  requests: {
    type: Array,
    required: true,
  },
  donations: {
    type: Array,
    required: true,
  },
  auditLogs: {
    type: Array,
    required: true,
  },
  transparency: {
    type: Array,
    required: true,
  },
  commodities: {
    type: Array,
    default: () => [],
  },
})

const emit = defineEmits([
  'close',
  'focus-location',
  'approve-request',
  'dispatch-fefo',
  'submit-donation',
  'require-auth',
])

const batchFilter = ref('semua')
const trackQuery = ref('')
const subTabTransparency = ref('transparansi')
const donationForm = ref({
  donorName: '',
  anonymous: false,
  idKomoditas: 'KMD-01',
  qty: 100,
  idPoskoPreferensi: '',
  expiryEst: '2027-08-30',
})
const donationSuccessCode = ref('')

const poskosSorted = computed(() =>
  props.locations
    .filter((l) => l.type === 'posko')
    .slice()
    .sort((a, b) => b.priorityScore - a.priorityScore)
)

const totalRefugees = computed(() =>
  poskosSorted.value.reduce((acc, p) => acc + p.refugees.total, 0)
)
const criticalCount = computed(() =>
  poskosSorted.value.filter((p) => p.status === 'kritis').length
)
const expiringCount = computed(() =>
  props.batches.filter((b) => b.daysLeft !== null && b.daysLeft <= 30).length
)

const filteredBatches = computed(() => {
  if (batchFilter.value === 'peringatan') {
    return props.batches.filter(
      (b) => b.status === 'hampir_kedaluwarsa' || b.status === 'menipis'
    )
  }
  return props.batches
})

const trackedDonation = computed(() => {
  const q = trackQuery.value.trim().toLowerCase()
  if (!q) return props.donations[0] || null
  return props.donations.find((d) => d.code.toLowerCase().includes(q)) || null
})

const donationStages = [
  'Diajukan',
  'Diverifikasi',
  'Masuk Gudang',
  'Didistribusikan',
  'Diterima Posko',
]

const selectedCommodityObj = computed(
  () => props.commodities.find((c) => c.id_komoditas === donationForm.value.idKomoditas) || null
)

// Tamu melihat tombol login; akun masuk hanya melihat tombol sesuai perannya.
const bolehProses = (peran) => !props.isAuthenticated || props.role.id === peran

function handleCreateDonation() {
  if (!donationForm.value.qty || donationForm.value.qty <= 0) return
  const targetPosko = poskosSorted.value.find((p) => p.id === donationForm.value.idPoskoPreferensi)
  emit('submit-donation', {
    idBencana: targetPosko?.disasterId || 'BNC-01',
    idKomoditas: donationForm.value.idKomoditas,
    idPoskoPreferensi: donationForm.value.idPoskoPreferensi || null,
    isAnonim: donationForm.value.anonymous ? 1 : 0,
    jumlah: Number(donationForm.value.qty),
    perkiraanKedaluwarsa: donationForm.value.expiryEst || null,
    onSuccess: (kode) => {
      donationSuccessCode.value = kode
      trackQuery.value = kode
    },
  })
}
</script>

<template>
  <div class="pointer-events-none fixed inset-0 z-30 flex items-center justify-center pt-22 pb-20 pl-20 pr-6 md:pl-24 md:pr-8">
    <div
      class="pointer-events-auto w-full max-w-5xl max-h-full flex flex-col rounded-[22px] moss-glass-strong text-[#10291a] overflow-hidden"
      @click.stop
    >
      <!-- Panel Header -->
      <div class="flex items-center justify-between px-6 py-4 border-b border-[#10291a]/10 bg-white/65 shrink-0">
        <div>
          <div class="flex items-center gap-2">
            <span class="chip">{{ role.roleLabel }}</span>
            <span class="font-mono-num text-[10.5px] uppercase tracking-[0.14em] text-[#2c4434]/70">
              SIGRA · Indonesia (Demo Aktif: Kalimantan)
            </span>
          </div>
          <h2 class="font-display text-xl font-medium tracking-tight text-[#10291a] mt-1.5">
            <template v-if="activeTab === 'dashboard'">Ringkasan &amp; Urutan Prioritas Wilayah</template>
            <template v-else-if="activeTab === 'warehouse'">Persediaan Gudang &amp; Masa Kedaluwarsa</template>
            <template v-else-if="activeTab === 'distribution'">Permintaan Posko &amp; Pengiriman Bantuan</template>
            <template v-else-if="activeTab === 'donations'">Donasi Barang &amp; Lacak Kode</template>
            <template v-else-if="activeTab === 'transparency'">Laporan Transparansi &amp; Riwayat Aktivitas</template>
          </h2>
        </div>

        <button
          type="button"
          @click="emit('close')"
          class="w-9 h-9 rounded-full bg-[#10291a]/[0.06] hover:bg-[#10291a] hover:text-white border border-[#10291a]/12 flex items-center justify-center text-[#10291a] transition-colors"
          title="Kembali ke Diorama 3D"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <!-- Scrollable Body -->
      <div class="flex-1 overflow-y-auto moss-scroll p-6 space-y-6">
        <!-- ==================== 1. DASHBOARD & PRIORITAS ==================== -->
        <template v-if="activeTab === 'dashboard'">
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div class="rounded-2xl bg-white border border-[#10291a]/10 p-4">
              <div class="text-[11px] font-mono-num uppercase tracking-wider text-[#2c4434]/70 flex items-center justify-between">
                <span>Posko Kritis</span>
                <AlertTriangle class="w-4 h-4 text-[#d93829]" />
              </div>
              <div class="font-mono-num text-2xl font-semibold text-[#10291a] mt-2">{{ criticalCount }} Posko</div>
              <div class="text-[11px] text-[#d93829] mt-1">Samarinda &amp; Palangka Raya</div>
            </div>
            <div class="rounded-2xl bg-white border border-[#10291a]/10 p-4">
              <div class="text-[11px] font-mono-num uppercase tracking-wider text-[#2c4434]/70 flex items-center justify-between">
                <span>Total Pengungsi</span>
                <Users class="w-4 h-4 text-[#4f8a12]" />
              </div>
              <div class="font-mono-num text-2xl font-semibold text-[#10291a] mt-2">
                {{ totalRefugees.toLocaleString('id-ID') }}
              </div>
              <div class="text-[11px] text-[#2c4434]/65 mt-1">Privasi terjaga tanpa NIK</div>
            </div>
            <div class="rounded-2xl bg-white border border-[#10291a]/10 p-4">
              <div class="text-[11px] font-mono-num uppercase tracking-wider text-[#2c4434]/70 flex items-center justify-between">
                <span>Stok &le; 30 Hari</span>
                <Clock class="w-4 h-4 text-[#d97706]" />
              </div>
              <div class="font-mono-num text-2xl font-semibold text-[#10291a] mt-2">{{ expiringCount }} Kelompok</div>
              <div class="text-[11px] text-[#d97706] mt-1">Diprioritaskan dikirim duluan</div>
            </div>
            <div class="rounded-2xl bg-[#10291a] text-white p-4">
              <div class="text-[11px] font-mono-num uppercase tracking-wider text-white/65 flex items-center justify-between">
                <span>Pengiriman Aktif</span>
                <Truck class="w-4 h-4 text-[#c6f35c]" />
              </div>
              <div class="font-mono-num text-2xl font-semibold text-[#c6f35c] mt-2">4 Rute</div>
              <div class="text-[11px] text-white/70 mt-1">Balikpapan &amp; Pontianak Hub</div>
            </div>
          </div>

          <div class="rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
            <div class="px-5 py-3.5 border-b border-[#10291a]/10 flex flex-wrap items-center justify-between gap-2 bg-[#f6f7f4]/60">
              <div>
                <h3 class="font-display font-semibold text-sm text-[#10291a]">
                  Urutan Prioritas Wilayah (Demo Aktif: Kalimantan)
                </h3>
                <p class="text-[11px] text-[#2c4434]/70 mt-0.5">
                  Dihitung otomatis dari tingkat kekurangan stok, jumlah pengungsi, kelompok rentan, dan lama menunggu.
                </p>
              </div>
              <span class="chip">≥70 Kritis · 40–69 Tinggi · &lt;40 Normal</span>
            </div>

            <div class="divide-y divide-[#10291a]/10">
              <div
                v-for="(posko, idx) in poskosSorted"
                :key="posko.id"
                class="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-[#f6f7f4] transition-colors"
              >
                <div class="flex items-center gap-3.5 min-w-[230px]">
                  <span
                    class="w-7 h-7 rounded flex items-center justify-center font-mono-num text-xs font-semibold shrink-0"
                    :class="idx < 2 ? 'bg-[#10291a] text-[#c6f35c]' : 'bg-[#e7ebe8] text-[#10291a]'"
                  >
                    #{{ idx + 1 }}
                  </span>
                  <div>
                    <div class="text-sm font-semibold text-[#10291a] flex items-center gap-2">
                      {{ posko.name }}
                      <span v-if="posko.refugees.stale" class="px-1.5 py-0.5 rounded bg-amber-100 text-[#b45309] text-[10px] font-mono-num">
                        Update &gt;24j
                      </span>
                    </div>
                    <div class="text-xs text-[#2c4434]/75">
                      {{ posko.province }} · {{ posko.refugees.total.toLocaleString('id-ID') }} pengungsi
                      ({{ posko.refugees.bayi }} bayi, {{ posko.refugees.lansia }} lansia)
                    </div>
                  </div>
                </div>

                <div class="w-40">
                  <div class="flex justify-between text-[11px] mb-1">
                    <span class="text-[#2c4434]/70">Pemenuhan</span>
                    <span class="font-mono-num font-semibold text-[#10291a]">{{ posko.fulfillmentPct }}%</span>
                  </div>
                  <div class="h-1.5 rounded-full bg-[#10291a]/10 overflow-hidden">
                    <div
                      class="h-full rounded-full"
                      :style="{ width: `${posko.fulfillmentPct}%` }"
                      :class="{
                        'bg-[#d93829]': posko.status === 'kritis',
                        'bg-[#d97706]': posko.status === 'menipis',
                        'bg-[#4f8a12]': posko.status === 'aman',
                      }"
                    />
                  </div>
                </div>

                <div class="flex items-center gap-3">
                  <div class="text-right">
                    <div class="font-mono-num text-base font-bold text-[#10291a]">{{ posko.priorityScore.toFixed(1) }}</div>
                    <div
                      class="text-[10px] font-mono-num font-semibold uppercase tracking-wider"
                      :class="{
                        'text-[#d93829]': posko.priorityScore >= 70,
                        'text-[#d97706]': posko.priorityScore >= 40 && posko.priorityScore < 70,
                        'text-[#4f8a12]': posko.priorityScore < 40,
                      }"
                    >
                      {{ posko.priorityScore >= 70 ? 'Kritis' : posko.priorityScore >= 40 ? 'Tinggi' : 'Normal' }}
                    </div>
                  </div>
                  <button
                    type="button"
                    @click="emit('focus-location', posko.id)"
                    class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#10291a] hover:bg-[#2c4434] text-white text-[11px] font-mono-num uppercase tracking-wider transition-colors"
                  >
                    <MapPin class="w-3.5 h-3.5 text-[#c6f35c]" />
                    Peta 3D
                  </button>
                </div>
              </div>
            </div>
          </div>
        </template>

        <!-- ==================== 2. GUDANG & STOK BATCH FEFO ==================== -->
        <template v-else-if="activeTab === 'warehouse'">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-2">
              <button
                type="button"
                @click="batchFilter = 'semua'"
                class="px-3.5 py-1.5 rounded-md text-xs font-mono-num uppercase tracking-wider transition-colors"
                :class="batchFilter === 'semua' ? 'bg-[#10291a] text-[#c6f35c]' : 'bg-white border border-[#10291a]/12 text-[#2c4434] hover:bg-[#e7ebe8]'"
              >
                Semua Batch ({{ batches.length }})
              </button>
              <button
                type="button"
                @click="batchFilter = 'peringatan'"
                class="px-3.5 py-1.5 rounded-md text-xs font-mono-num uppercase tracking-wider transition-colors"
                :class="batchFilter === 'peringatan' ? 'bg-[#d93829] text-white' : 'bg-white border border-[#10291a]/12 text-[#2c4434] hover:bg-[#e7ebe8]'"
              >
                Peringatan Menipis / Hampir Kedaluwarsa
              </button>
            </div>
            <div class="text-xs text-[#2c4434]">
              Otomatis mendahulukan <strong class="text-[#10291a]">kedaluwarsa terdekat</strong> · Barang tanpa kedaluwarsa dikirim sesuai <strong class="text-[#10291a]">urutan masuk</strong>
            </div>
          </div>

          <div class="rounded-2xl bg-white border border-[#10291a]/10 overflow-x-auto">
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="border-b border-[#10291a]/10 bg-[#f6f7f4] text-[#2c4434]/70 font-mono-num uppercase tracking-wider text-[10px]">
                  <th class="py-3 px-4">Kode Stok</th>
                  <th class="py-3 px-4">Jenis Barang</th>
                  <th class="py-3 px-4">Gudang</th>
                  <th class="py-3 px-4">Sisa Stok</th>
                  <th class="py-3 px-4">Tanggal Kedaluwarsa</th>
                  <th class="py-3 px-4">Sumber Barang</th>
                  <th class="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#10291a]/10">
                <tr v-for="b in filteredBatches" :key="b.batchCode" class="hover:bg-[#f6f7f4]/80 transition-colors">
                  <td class="py-3 px-4 font-mono-num font-semibold text-[#10291a]">{{ b.batchCode }}</td>
                  <td class="py-3 px-4">
                    <div class="font-semibold text-[#10291a]">{{ b.commodity }}</div>
                    <div class="text-[11px] text-[#2c4434]/65">{{ b.category }}</div>
                  </td>
                  <td class="py-3 px-4 text-[#2c4434]">{{ b.warehouse }}</td>
                  <td class="py-3 px-4 font-mono-num">
                    <span class="font-semibold text-[#10291a]">{{ b.qty.toLocaleString('id-ID') }}</span>
                    <span class="text-[#2c4434]/70"> {{ b.unit }}</span>
                    <div class="text-[10px] text-[#2c4434]/55">Ambang: {{ b.threshold }} {{ b.unit }}</div>
                  </td>
                  <td class="py-3 px-4 font-mono-num">
                    <template v-if="b.expiryDate">
                      <div class="text-[#10291a]">{{ b.expiryDate }}</div>
                      <div class="text-[10px]" :class="b.daysLeft <= 30 ? 'text-[#d93829] font-semibold' : 'text-[#2c4434]/60'">
                        Sisa {{ b.daysLeft }} hari
                      </div>
                    </template>
                    <template v-else>
                      <span class="text-[#4f8a12] font-medium">Tanpa Kedaluwarsa</span>
                    </template>
                  </td>
                  <td class="py-3 px-4 text-[#2c4434]">{{ b.origin }}</td>
                  <td class="py-3 px-4">
                    <span
                      class="inline-flex px-2.5 py-0.5 rounded font-mono-num text-[10px] font-semibold uppercase tracking-wide"
                      :class="{
                        'bg-[#d93829]/12 text-[#d93829] border border-[#d93829]/30': b.status === 'hampir_kedaluwarsa',
                        'bg-amber-500/15 text-[#b45309] border border-amber-500/30': b.status === 'menipis',
                        'bg-[#c6f35c]/75 text-[#10291a]': b.status === 'tersedia',
                      }"
                    >
                      {{ b.status.replace('_', ' ') }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <!-- ==================== 3. PERMINTAAN & DISTRIBUSI FEFO ==================== -->
        <template v-else-if="activeTab === 'distribution'">
          <div
            v-if="!isAuthenticated"
            class="rounded-2xl bg-[#10291a] text-white p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div class="flex items-center gap-3">
              <div class="w-9 h-9 rounded-full bg-[#c6f35c]/15 text-[#c6f35c] flex items-center justify-center shrink-0">
                <Lock class="w-4 h-4" />
              </div>
              <div>
                <div class="text-xs font-semibold">Pengiriman &amp; Persetujuan Bantuan Memerlukan Login</div>
                <div class="text-[11px] text-white/70 mt-0.5">
                  Anda dapat memantau daftar permintaan secara publik. Masuk sebagai Petugas Gudang atau Koordinator BPBD untuk memproses pengiriman.
                </div>
              </div>
            </div>
            <button
              type="button"
              @click="emit('require-auth', 'login')"
              class="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#c6f35c] hover:bg-[#a9dd3a] text-[#10291a] text-[11px] font-mono-num uppercase tracking-wider font-semibold transition-colors"
            >
              <LogIn class="w-3.5 h-3.5" />
              Masuk Sekarang
            </button>
          </div>

          <div class="space-y-3">
            <div
              v-for="req in requests"
              :key="req.id"
              class="rounded-2xl bg-white border border-[#10291a]/10 p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div class="space-y-1 max-w-lg">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-mono-num text-xs font-semibold text-[#2c4434]/70">{{ req.id }}</span>
                  <span
                    class="px-2 py-0.5 rounded font-mono-num text-[10px] font-semibold uppercase"
                    :class="{
                      'bg-[#d93829]/12 text-[#d93829]': req.priorityLabel === 'kritis',
                      'bg-amber-500/15 text-[#b45309]': req.priorityLabel === 'tinggi',
                    }"
                  >
                    Skor {{ req.priorityScore }} · {{ req.priorityLabel }}
                  </span>
                  <span
                    v-if="req.overdue24h"
                    class="px-2 py-0.5 rounded font-mono-num text-[10px] font-semibold bg-amber-100 text-[#b45309]"
                  >
                    Menunggu &gt;24 jam
                  </span>
                </div>
                <div class="text-sm font-semibold text-[#10291a]">
                  {{ req.poskoName }} ({{ req.province }}) — {{ req.commodity }}
                </div>
                <div class="text-xs text-[#2c4434]/80 flex flex-wrap items-center gap-3">
                  <span>
                    Diminta: <strong class="font-mono-num text-[#10291a]">{{ req.qtyRequested }} {{ req.unit }}</strong>
                  </span>
                  <span>
                    Terkirim: <strong class="font-mono-num text-[#4f8a12]">{{ req.qtyFulfilled }} {{ req.unit }}</strong>
                  </span>
                  <span class="text-[#2c4434]/55">• {{ req.submittedAgo }}</span>
                </div>
                <div class="text-[11px] text-[#4f8a12] font-medium flex items-center gap-1.5 pt-0.5">
                  <Sparkles class="w-3.5 h-3.5" />
                  Saran stok terdekat: <span class="font-mono-num text-[#10291a]">{{ req.recommendedBatch }}</span>
                </div>
              </div>

              <div class="flex items-center gap-2.5">
                <span
                  class="px-3 py-1 rounded font-mono-num text-[10.5px] font-semibold uppercase border"
                  :class="{
                    'bg-[#e7ebe8] text-[#2c4434] border-[#10291a]/15': req.status === 'diajukan',
                    'bg-[#c6f35c]/45 text-[#10291a] border-[#a9dd3a]': req.status === 'disetujui',
                    'bg-amber-50 text-[#b45309] border-amber-300': req.status === 'dipenuhi sebagian',
                    'bg-[#c6f35c] text-[#10291a] border-[#a9dd3a]': req.status === 'dipenuhi',
                  }"
                >
                  {{ req.status }}
                </span>

                <button
                  v-if="req.status === 'diajukan' && bolehProses('admin')"
                  type="button"
                  @click="isAuthenticated ? emit('approve-request', req.id) : emit('require-auth', 'login')"
                  class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-[11px] font-mono-num uppercase tracking-wider font-semibold transition-colors"
                  :class="
                    isAuthenticated
                      ? 'bg-[#c6f35c] hover:bg-[#a9dd3a] text-[#10291a]'
                      : 'bg-[#e7ebe8] hover:bg-[#10291a] hover:text-[#c6f35c] text-[#10291a]'
                  "
                >
                  <CheckCircle2 v-if="isAuthenticated" class="w-3.5 h-3.5" />
                  <Lock v-else class="w-3.5 h-3.5" />
                  {{ isAuthenticated ? 'Tinjau' : 'Login untuk Setujui' }}
                </button>

                <button
                  v-else-if="['disetujui', 'dipenuhi sebagian'].includes(req.status) && bolehProses('gudang')"
                  type="button"
                  @click="isAuthenticated ? emit('dispatch-fefo', req.id) : emit('require-auth', 'login')"
                  class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#10291a] hover:bg-[#2c4434] text-white text-[11px] font-mono-num uppercase tracking-wider font-medium transition-colors"
                >
                  <Truck v-if="isAuthenticated" class="w-3.5 h-3.5 text-[#c6f35c]" />
                  <Lock v-else class="w-3.5 h-3.5 text-[#c6f35c]" />
                  {{ isAuthenticated ? 'Kirim Bantuan' : 'Login untuk Kirim' }}
                </button>

                <span v-else-if="req.suratJalan" class="inline-flex items-center gap-1 text-xs text-[#4f8a12] font-mono-num font-semibold">
                  <FileText class="w-3.5 h-3.5" /> {{ req.suratJalan }}
                </span>
              </div>
            </div>
          </div>
        </template>

        <!-- ==================== 4. DONASI & LACAK KODE ==================== -->
        <template v-else-if="activeTab === 'donations'">
          <div class="grid grid-cols-1 lg:grid-cols-5 gap-5">
            <div class="lg:col-span-3 space-y-4">
              <div class="rounded-2xl bg-white border border-[#10291a]/10 p-5 space-y-4">
                <div class="flex items-center justify-between">
                  <h3 class="font-display text-sm font-semibold text-[#10291a]">Lacak Donasi via Kode Unik</h3>
                  <span class="font-mono-num text-[10.5px] uppercase tracking-wider text-[#2c4434]/60">Publik · Privasi donatur terjaga</span>
                </div>

                <div class="relative">
                  <Search class="w-4 h-4 text-[#2c4434]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    v-model="trackQuery"
                    type="text"
                    placeholder="Masukkan kode, mis. DON-KLM-2026-001"
                    class="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 text-xs text-[#10291a] placeholder-[#2c4434]/45 focus:outline-none focus:border-[#10291a]"
                  />
                </div>

                <div class="flex flex-wrap gap-1.5">
                  <button
                    v-for="d in donations.slice(0, 8)"
                    :key="d.code"
                    type="button"
                    @click="trackQuery = d.code"
                    class="px-2.5 py-1 rounded text-[11px] font-mono-num transition-colors"
                    :class="(trackQuery || donations[0]?.code) === d.code ? 'bg-[#10291a] text-[#c6f35c] font-semibold' : 'bg-[#e7ebe8] text-[#2c4434] hover:bg-[#dce3de]'"
                  >
                    {{ d.code }}
                  </button>
                </div>

                <div v-if="trackedDonation" class="pt-2 space-y-4">
                  <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#10291a]/10">
                    <div>
                      <div class="font-mono-num text-xs text-[#4f8a12] font-semibold">{{ trackedDonation.code }}</div>
                      <div class="text-sm font-semibold text-[#10291a] mt-0.5">
                        {{ trackedDonation.commodity }} · {{ trackedDonation.qty }} {{ trackedDonation.unit }}
                      </div>
                      <div class="text-xs text-[#2c4434]/75">
                        Tujuan preferensi: {{ trackedDonation.target }} · Oleh {{ trackedDonation.donorName }}
                      </div>
                    </div>
                    <span class="chip">{{ trackedDonation.status }}</span>
                  </div>

                  <div class="grid grid-cols-5 gap-1.5">
                    <div v-for="(stage, i) in donationStages" :key="stage" class="text-center">
                      <div
                        class="h-1.5 rounded-full mb-2 transition-colors"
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

                  <div class="rounded-xl bg-[#f6f7f4] border border-[#10291a]/10 px-3.5 py-2.5 text-xs text-[#2c4434] flex items-center justify-between">
                    <span>{{ trackedDonation.note }}</span>
                    <span class="text-[10.5px] font-mono-num text-[#2c4434]/60 shrink-0 ml-2">{{ trackedDonation.updatedAt }}</span>
                  </div>
                </div>
                <div v-else class="text-xs text-[#2c4434]/60 py-4 text-center">
                  Kode donasi tidak ditemukan. Coba pilih salah satu kode dummy di atas.
                </div>
              </div>
            </div>

            <div class="lg:col-span-2 rounded-2xl bg-white border border-[#10291a]/10 p-5 space-y-3">
              <div class="flex items-center gap-2">
                <Heart class="w-4 h-4 text-[#4f8a12]" />
                <h3 class="font-display text-sm font-semibold text-[#10291a]">Ajukan Donasi Barang</h3>
              </div>
              <p class="text-[11px] text-[#2c4434]/70">
                Khusus donasi dalam bentuk barang. Pastikan sisa masa simpan lebih dari 30 hari agar langsung terverifikasi.
              </p>

              <!-- Guest Gate: Wajib Login / Register untuk Donasi -->
              <div
                v-if="!isAuthenticated"
                class="rounded-2xl bg-[#f6f7f4] border border-[#10291a]/12 p-5 text-center space-y-3.5"
              >
                <div class="w-11 h-11 rounded-full bg-[#10291a] text-[#c6f35c] mx-auto flex items-center justify-center">
                  <Lock class="w-5 h-5" />
                </div>
                <div>
                  <div class="font-display text-sm font-semibold text-[#10291a]">
                    Masuk untuk Mengajukan Donasi
                  </div>
                  <p class="text-xs text-[#2c4434]/75 mt-1 leading-relaxed">
                    Untuk menjaga akuntabilitas dan pelacakan donasi barang, warga/donatur wajib masuk
                    atau mendaftar akun terlebih dahulu.
                  </p>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    @click="emit('require-auth', 'login')"
                    class="py-2.5 px-3 rounded-lg bg-[#10291a] hover:bg-[#2c4434] text-white font-mono-num uppercase tracking-wider text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <LogIn class="w-3.5 h-3.5 text-[#c6f35c]" />
                    Masuk
                  </button>
                  <button
                    type="button"
                    @click="emit('require-auth', 'register')"
                    class="py-2.5 px-3 rounded-lg bg-[#c6f35c] hover:bg-[#a9dd3a] text-[#10291a] font-mono-num uppercase tracking-wider text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <UserPlus class="w-3.5 h-3.5" />
                    Daftar Warga
                  </button>
                </div>
              </div>

              <p v-else-if="role.id !== 'warga'" class="text-xs text-[#2c4434] rounded-xl bg-[#f6f7f4] p-4">
                Pengajuan donasi hanya untuk akun warga.
              </p>

              <form v-else class="space-y-2.5 text-xs" @submit.prevent="handleCreateDonation">
                <div>
                  <label class="text-[#2c4434] font-medium block mb-1">Jenis Barang Bantuan</label>
                  <select
                    v-model="donationForm.idKomoditas"
                    class="w-full px-3 py-2 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 text-[#10291a] focus:outline-none focus:border-[#10291a]"
                  >
                    <option v-for="c in commodities" :key="c.id_komoditas" :value="c.id_komoditas">
                      {{ c.nama_komoditas }} ({{ c.nama_satuan }})
                    </option>
                  </select>
                </div>

                <div class="grid grid-cols-2 gap-2">
                  <div>
                    <label class="text-[#2c4434] font-medium block mb-1">
                      Jumlah ({{ selectedCommodityObj?.nama_satuan || 'unit' }})
                    </label>
                    <input
                      v-model.number="donationForm.qty"
                      type="number"
                      min="1"
                      required
                      class="w-full px-3 py-2 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 text-[#10291a] font-mono-num focus:outline-none focus:border-[#10291a]"
                    />
                  </div>
                  <div>
                    <label class="text-[#2c4434] font-medium block mb-1">Perkiraan Exp</label>
                    <input
                      v-model="donationForm.expiryEst"
                      type="date"
                      class="w-full px-3 py-2 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 text-[#10291a] font-mono-num focus:outline-none focus:border-[#10291a]"
                    />
                  </div>
                </div>

                <div>
                  <label class="text-[#2c4434] font-medium block mb-1">Posko Tujuan (Opsional)</label>
                  <select
                    v-model="donationForm.idPoskoPreferensi"
                    class="w-full px-3 py-2 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 text-[#10291a] focus:outline-none focus:border-[#10291a]"
                  >
                    <option value="">Umum (Prioritas BPBD)</option>
                    <option v-for="p in poskosSorted" :key="p.id" :value="p.id">
                      {{ p.name }}
                    </option>
                  </select>
                </div>

                <div>
                  <label class="text-[#2c4434] font-medium block mb-1">Nama Donatur</label>
                  <input
                    v-model="donationForm.donorName"
                    :disabled="donationForm.anonymous"
                    type="text"
                    placeholder="Mis. Mahasiswa SI Unmul"
                    class="w-full px-3 py-2 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 text-[#10291a] placeholder-[#2c4434]/45 disabled:opacity-45 focus:outline-none focus:border-[#10291a]"
                  />
                </div>

                <label class="flex items-center gap-2 text-[#2c4434] cursor-pointer pt-0.5">
                  <input v-model="donationForm.anonymous" type="checkbox" class="accent-[#10291a]" />
                  <span>Sembunyikan nama di halaman publik (Anonim)</span>
                </label>

                <button
                  type="submit"
                  class="w-full mt-1 py-2.5 rounded-md bg-[#10291a] hover:bg-[#2c4434] text-white font-mono-num uppercase tracking-wider text-[11px] font-medium transition-colors inline-flex items-center justify-center gap-2"
                >
                  <span>Ajukan &amp; Buat Kode Lacak</span>
                  <ArrowRight class="w-3.5 h-3.5 text-[#c6f35c]" />
                </button>

                <div
                  v-if="donationSuccessCode"
                  class="rounded-xl bg-[#c6f35c]/45 border border-[#a9dd3a] px-3 py-2 text-[#10291a] text-[11px]"
                >
                  Donasi tercatat! Kode pelacakan kamu: <strong class="font-mono-num">{{ donationSuccessCode }}</strong>
                </div>
              </form>
            </div>
          </div>
        </template>

        <!-- ==================== 5. TRANSPARANSI & AUDIT LOG ==================== -->
        <template v-else-if="activeTab === 'transparency'">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-2">
              <button
                type="button"
                @click="subTabTransparency = 'transparansi'"
                class="px-3.5 py-1.5 rounded-md text-xs font-mono-num uppercase tracking-wider transition-colors"
                :class="subTabTransparency === 'transparansi' ? 'bg-[#10291a] text-[#c6f35c]' : 'bg-white border border-[#10291a]/12 text-[#2c4434]'"
              >
                Transparansi Publik
              </button>
              <button
                type="button"
                @click="subTabTransparency = 'audit'"
                class="px-3.5 py-1.5 rounded-md text-xs font-mono-num uppercase tracking-wider transition-colors"
                :class="subTabTransparency === 'audit' ? 'bg-[#10291a] text-[#c6f35c]' : 'bg-white border border-[#10291a]/12 text-[#2c4434]'"
              >
                Riwayat Aktivitas
              </button>
            </div>
            <span class="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-mono-num uppercase tracking-wider text-[#4f8a12]">
              <ShieldCheck class="w-3.5 h-3.5" /> Terbuka &amp; tercatat otomatis
            </span>
          </div>

          <div
            v-if="subTabTransparency === 'transparansi'"
            class="rounded-2xl bg-white border border-[#10291a]/10 overflow-x-auto"
          >
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="border-b border-[#10291a]/10 bg-[#f6f7f4] text-[#2c4434]/70 font-mono-num uppercase tracking-wider text-[10px]">
                  <th class="py-3 px-4">Komoditas</th>
                  <th class="py-3 px-4">Kategori</th>
                  <th class="py-3 px-4 text-right">Total Masuk</th>
                  <th class="py-3 px-4 text-right">Tersalur ke Posko</th>
                  <th class="py-3 px-4 text-right">Sisa di Gudang</th>
                  <th class="py-3 px-4 text-right">Rasio Penyaluran</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#10291a]/10">
                <tr v-for="row in transparency" :key="row.commodity" class="hover:bg-[#f6f7f4]/80">
                  <td class="py-3 px-4 font-semibold text-[#10291a]">{{ row.commodity }}</td>
                  <td class="py-3 px-4 text-[#2c4434]/75">{{ row.category }}</td>
                  <td class="py-3 px-4 text-right font-mono-num text-[#10291a]">
                    {{ row.totalIn.toLocaleString('id-ID') }} {{ row.unit }}
                  </td>
                  <td class="py-3 px-4 text-right font-mono-num text-[#4f8a12] font-semibold">
                    {{ row.distributed.toLocaleString('id-ID') }} {{ row.unit }}
                  </td>
                  <td class="py-3 px-4 text-right font-mono-num text-[#d97706]">
                    {{ row.remaining.toLocaleString('id-ID') }} {{ row.unit }}
                  </td>
                  <td class="py-3 px-4 text-right font-mono-num font-bold text-[#10291a]">
                    {{ Math.round((row.distributed / row.totalIn) * 100) }}%
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div v-else class="space-y-2.5">
            <div
              v-for="log in auditLogs"
              :key="log.id"
              class="rounded-xl bg-white border border-[#10291a]/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div class="space-y-0.5">
                <div class="flex items-center gap-2">
                  <span class="font-mono-num text-[11px] font-semibold text-[#4f8a12]">{{ log.id }}</span>
                  <span class="px-2 py-0.5 rounded bg-[#e7ebe8] font-mono-num text-[10px] text-[#10291a]">{{ log.table }}</span>
                  <span class="font-semibold text-[#10291a]">{{ log.actor }}</span>
                </div>
                <div class="text-[#2c4434]">{{ log.change }}</div>
              </div>
              <div class="text-right font-mono-num text-[11px] text-[#2c4434]/60">
                <div class="text-[#10291a]">{{ log.record }}</div>
                <div>{{ log.time }}</div>
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
