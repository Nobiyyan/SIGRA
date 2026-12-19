<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import {
  AlertTriangle,
  Clock,
  Trash2,
  Search,
  SlidersHorizontal,
  RefreshCw,
  CheckCircle2,
  Warehouse,
} from 'lucide-vue-next'
import { fetchAdminStockAlertsApi, fetchGudangAlertsApi } from '../api/alertApi.js'
import { apiErrorMessage } from '../api/sigraApi.js'

const props = defineProps({
  scope: { type: String, default: 'all' }, // 'all' (admin) | 'warehouse' (petugas_gudang)
  refreshKey: { type: [Number, String], default: 0 },
})

const emit = defineEmits(['open-settings', 'select-alert', 'loaded'])

const loading = ref(false)
const error = ref('')
const data = ref(null)

const activeType = ref('semua')
const selectedWarehouse = ref('')
const selectedCategory = ref('semua')
const search = ref('')

const tabs = [
  { id: 'semua', label: 'Semua' },
  { id: 'menipis', label: 'Stok Menipis' },
  { id: 'hampir_kedaluwarsa', label: 'Hampir Kedaluwarsa' },
  { id: 'kedaluwarsa', label: 'Kedaluwarsa' },
]

async function load() {
  loading.value = true
  error.value = ''
  try {
    const params = {
      type: activeType.value,
      category: selectedCategory.value,
      search: search.value.trim(),
    }
    if (props.scope === 'all' && selectedWarehouse.value) {
      params.id_gudang = selectedWarehouse.value
    }
    const res =
      props.scope === 'all'
        ? await fetchAdminStockAlertsApi(params)
        : await fetchGudangAlertsApi(params)
    data.value = res
    emit('loaded', res)
  } catch (err) {
    error.value = apiErrorMessage(err, 'Gagal memuat peringatan stok.')
  } finally {
    loading.value = false
  }
}

const summary = computed(() => data.value?.summary || {
  low_stock_count: 0,
  near_expiry_count: 0,
  expired_count: 0,
  affected_warehouses_count: 0,
  total_alerts: 0,
})

const nearExpiryDays = computed(() => data.value?.ambang_hampir_kedaluwarsa_hari ?? 30)
const warehouses = computed(() => data.value?.warehouses || [])
const categories = computed(() => ['semua', ...(data.value?.categories || [])])

const combinedRows = computed(() => {
  if (!data.value) return []
  const rows = []
  for (const x of data.value.expiredPendingDisposal || []) {
    rows.push({
      key: `exp-${x.id_gudang}-${x.id_batch}`,
      kind: 'kedaluwarsa',
      severity: 'critical',
      badge: 'Kedaluwarsa',
      gudangId: x.id_gudang,
      gudangNama: x.nama_gudang,
      komoditasId: x.id_komoditas,
      komoditasNama: x.nama_komoditas,
      kategori: x.nama_kategori,
      batchId: x.id_batch,
      detailPrimary: `${x.jumlah_sisa} ${x.nama_satuan}`,
      detailSecondary: `Exp ${x.tgl_kedaluwarsa} (${Math.abs(x.days_left ?? 0)} hari lewat)`,
      raw: x,
    })
  }
  for (const x of data.value.nearExpiry || []) {
    rows.push({
      key: `near-${x.id_gudang}-${x.id_batch}`,
      kind: 'hampir_kedaluwarsa',
      severity: x.days_left <= 7 ? 'critical' : 'warning',
      badge: `Exp ${x.days_left}h`,
      gudangId: x.id_gudang,
      gudangNama: x.nama_gudang,
      komoditasId: x.id_komoditas,
      komoditasNama: x.nama_komoditas,
      kategori: x.nama_kategori,
      batchId: x.id_batch,
      detailPrimary: `${x.jumlah_sisa} ${x.nama_satuan}`,
      detailSecondary: `Exp ${x.tgl_kedaluwarsa} · ambang ≤${nearExpiryDays.value}h`,
      raw: x,
    })
  }
  for (const x of data.value.lowStock || []) {
    rows.push({
      key: `low-${x.id_gudang}-${x.id_komoditas}`,
      kind: 'menipis',
      severity: x.total_stok_tersedia === 0 ? 'critical' : 'warning',
      badge: 'Stok Menipis',
      gudangId: x.id_gudang,
      gudangNama: x.nama_gudang,
      komoditasId: x.id_komoditas,
      komoditasNama: x.nama_komoditas,
      kategori: x.nama_kategori,
      batchId: null,
      detailPrimary: `${x.total_stok_tersedia} ${x.nama_satuan}`,
      detailSecondary: `Ambang ≤ ${x.ambang_menipis} ${x.nama_satuan}`,
      raw: x,
    })
  }
  return rows
})

let searchTimer = null
watch(search, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(load, 260)
})

watch([activeType, selectedWarehouse, selectedCategory], load)
watch(() => props.refreshKey, load)

onMounted(load)

defineExpose({ reload: load })
</script>

<template>
  <section class="space-y-4">
    <!-- Header Bar -->
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <span class="chip">BR-17 · BR-18</span>
        <h2 class="text-2xl sm:text-3xl font-medium tracking-tight text-[#10291a] mt-2">
          {{ scope === 'all' ? 'Peringatan Stok Lintas Gudang' : 'Peringatan Stok Gudang' }}
        </h2>
        <p class="text-xs sm:text-sm text-[#5a6d61] mt-1">
          Stok tersedia &le; ambang per komoditas, atau sisa masa simpan &le;
          <span class="font-mono-num font-semibold text-[#10291a]">{{ nearExpiryDays }} hari</span>.
        </p>
      </div>

      <div class="flex items-center gap-2">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-white border border-[#10291a]/12 text-[#10291a] font-mono-num text-[11px] uppercase tracking-wider hover:bg-[#f6f7f4]"
          :disabled="loading"
          @click="load"
        >
          <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': loading }" />
          Muat Ulang
        </button>
        <button
          v-if="scope === 'all'"
          type="button"
          class="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#10291a] text-white font-mono-num text-[11px] uppercase tracking-wider hover:bg-[#2c4434]"
          @click="emit('open-settings', data)"
        >
          <SlidersHorizontal class="w-3.5 h-3.5 text-[#c6f35c]" />
          Atur Ambang
        </button>
      </div>
    </div>

    <!-- Error -->
    <div
      v-if="error"
      class="rounded-xl px-4 py-3 text-xs font-medium bg-[#d93829]/10 border border-[#d93829]/30 text-[#d93829]"
    >
      {{ error }}
    </div>

    <!-- KPI Strip -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
      <button
        type="button"
        class="text-left rounded-2xl bg-amber-50/90 border border-amber-300/80 p-4 hover:border-amber-400 transition-colors"
        @click="activeType = activeType === 'menipis' ? 'semua' : 'menipis'"
      >
        <div class="flex items-center justify-between font-mono-num text-[10.5px] uppercase tracking-wider text-[#b45309]">
          <span class="inline-flex items-center gap-1.5"><AlertTriangle class="w-3.5 h-3.5" /> Stok Menipis</span>
          <span v-if="activeType === 'menipis'" class="text-[9.5px] font-semibold">Aktif</span>
        </div>
        <div class="font-mono-num text-3xl font-semibold text-[#10291a] mt-2">
          {{ summary.low_stock_count }}
        </div>
        <p class="text-xs text-[#5a6d61] mt-1">Komoditas &le; ambang minimum</p>
      </button>

      <button
        type="button"
        class="text-left rounded-2xl bg-white border border-[#d97706]/40 p-4 hover:border-[#d97706] transition-colors"
        @click="activeType = activeType === 'hampir_kedaluwarsa' ? 'semua' : 'hampir_kedaluwarsa'"
      >
        <div class="flex items-center justify-between font-mono-num text-[10.5px] uppercase tracking-wider text-[#d97706]">
          <span class="inline-flex items-center gap-1.5">
            <Clock class="w-3.5 h-3.5" /> Hampir Kedaluwarsa (&le;{{ nearExpiryDays }}h)
          </span>
          <span v-if="activeType === 'hampir_kedaluwarsa'" class="text-[9.5px] font-semibold">Aktif</span>
        </div>
        <div class="font-mono-num text-3xl font-semibold text-[#10291a] mt-2">
          {{ summary.near_expiry_count }}
        </div>
        <p class="text-xs text-[#5a6d61] mt-1">Batch prioritas FEFO segera disalurkan</p>
      </button>

      <button
        type="button"
        class="text-left rounded-2xl bg-[#10291a] text-white border border-[#10291a] p-4 hover:bg-[#193825] transition-colors"
        @click="activeType = activeType === 'kedaluwarsa' ? 'semua' : 'kedaluwarsa'"
      >
        <div class="flex items-center justify-between font-mono-num text-[10.5px] uppercase tracking-wider text-[#c6f35c]">
          <span class="inline-flex items-center gap-1.5"><Trash2 class="w-3.5 h-3.5" /> Kedaluwarsa</span>
          <span v-if="activeType === 'kedaluwarsa'" class="text-[9.5px] font-semibold">Aktif</span>
        </div>
        <div class="font-mono-num text-3xl font-semibold mt-2">
          {{ summary.expired_count }}
        </div>
        <p class="text-xs text-white/70 mt-1">Wajib disposal dari stok aktif</p>
      </button>
    </div>

    <!-- Filter & Table Card -->
    <div class="rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
      <div class="p-3.5 sm:p-4 border-b border-[#10291a]/10 flex flex-wrap items-center justify-between gap-2.5 bg-[#f6f7f4]/70">
        <!-- Type Tabs -->
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            class="px-2.5 py-1.5 rounded-lg font-mono-num text-[10.5px] uppercase tracking-wider transition-colors"
            :class="
              activeType === tab.id
                ? 'bg-[#10291a] text-[#c6f35c] font-semibold'
                : 'bg-white border border-[#10291a]/10 text-[#2c4434] hover:bg-[#e7ebe8]/60'
            "
            @click="activeType = tab.id"
          >
            {{ tab.label }}
          </button>
        </div>

        <!-- Dropdowns & Search -->
        <div class="flex flex-wrap items-center gap-2">
          <div class="relative">
            <Search class="w-3.5 h-3.5 text-[#5a6d61] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              v-model="search"
              type="text"
              placeholder="Cari komoditas / batch…"
              class="h-8 pl-8 pr-3 rounded-lg bg-white border border-[#10291a]/12 text-xs text-[#10291a] focus:outline-none focus:border-[#4f8a12]"
            />
          </div>

          <select
            v-if="scope === 'all' && warehouses.length > 0"
            v-model="selectedWarehouse"
            class="h-8 px-2.5 rounded-lg bg-white border border-[#10291a]/12 text-xs text-[#10291a] focus:outline-none focus:border-[#4f8a12]"
          >
            <option value="">Semua Gudang</option>
            <option v-for="w in warehouses" :key="w.id_gudang" :value="w.id_gudang">
              {{ w.id_gudang }} · {{ w.nama_gudang }}
            </option>
          </select>

          <select
            v-if="categories.length > 1"
            v-model="selectedCategory"
            class="h-8 px-2.5 rounded-lg bg-white border border-[#10291a]/12 text-xs text-[#10291a] capitalize focus:outline-none focus:border-[#4f8a12]"
          >
            <option v-for="c in categories" :key="c" :value="c">
              {{ c === 'semua' ? 'Semua Kategori' : c }}
            </option>
          </select>
        </div>
      </div>

      <!-- Table -->
      <div class="overflow-x-auto">
        <table v-if="combinedRows.length > 0" class="w-full text-left text-xs">
          <thead>
            <tr class="border-b border-[#10291a]/10 bg-[#f6f7f4]/40 font-mono-num text-[10px] uppercase tracking-wider text-[#5a6d61]">
              <th class="px-4 py-2.5">Status</th>
              <th v-if="scope === 'all'" class="px-4 py-2.5">Gudang</th>
              <th class="px-4 py-2.5">Komoditas / Batch</th>
              <th class="px-4 py-2.5">Kategori</th>
              <th class="px-4 py-2.5 text-right">Jumlah</th>
              <th class="px-4 py-2.5">Keterangan</th>
              <th v-if="scope === 'warehouse'" class="px-4 py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#10291a]/8">
            <tr
              v-for="row in combinedRows"
              :key="row.key"
              class="hover:bg-[#f6f7f4]/80 transition-colors"
            >
              <td class="px-4 py-3 whitespace-nowrap">
                <span
                  class="inline-flex items-center px-2 py-0.5 rounded font-mono-num text-[10px] uppercase font-semibold"
                  :class="
                    row.severity === 'critical'
                      ? 'bg-[#d93829]/12 text-[#d93829]'
                      : 'bg-amber-100 text-[#b45309]'
                  "
                >
                  {{ row.badge }}
                </span>
              </td>
              <td v-if="scope === 'all'" class="px-4 py-3">
                <div class="flex items-center gap-1.5 text-[#10291a] font-medium">
                  <Warehouse class="w-3.5 h-3.5 text-[#5a6d61] shrink-0" />
                  <span>{{ row.gudangNama }}</span>
                </div>
                <div class="font-mono-num text-[10px] text-[#5a6d61]">{{ row.gudangId }}</div>
              </td>
              <td class="px-4 py-3">
                <div class="font-medium text-[#10291a]">{{ row.komoditasNama }}</div>
                <div class="font-mono-num text-[10px] text-[#5a6d61]">
                  {{ row.batchId ? `Batch ${row.batchId}` : row.komoditasId }}
                </div>
              </td>
              <td class="px-4 py-3 capitalize text-[#5a6d61]">{{ row.kategori }}</td>
              <td class="px-4 py-3 text-right font-mono-num font-semibold text-[#10291a] whitespace-nowrap">
                {{ row.detailPrimary }}
              </td>
              <td class="px-4 py-3 text-[#5a6d61] font-mono-num text-[11px] whitespace-nowrap">
                {{ row.detailSecondary }}
              </td>
              <td v-if="scope === 'warehouse'" class="px-4 py-3 text-right whitespace-nowrap">
                <button
                  type="button"
                  class="px-2.5 py-1 rounded-lg font-mono-num text-[10px] uppercase tracking-wider transition-colors"
                  :class="
                    row.kind === 'kedaluwarsa'
                      ? 'bg-[#d93829] text-white hover:bg-[#b92e20]'
                      : 'bg-[#10291a] text-[#c6f35c] hover:bg-[#2c4434]'
                  "
                  @click="emit('select-alert', row)"
                >
                  {{ row.kind === 'kedaluwarsa' ? 'Disposal' : 'Lihat Batch' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>

        <!-- Empty State -->
        <div v-else-if="!loading" class="py-12 px-4 text-center">
          <CheckCircle2 class="w-8 h-8 text-[#4f8a12] mx-auto mb-2" />
          <p class="text-sm font-medium text-[#10291a]">Seluruh stok terpantau aman</p>
          <p class="text-xs text-[#5a6d61] mt-1">
            Tidak ada peringatan stok menipis atau mendekati kedaluwarsa sesuai filter aktif.
          </p>
        </div>

        <div v-else class="py-12 text-center text-xs text-[#5a6d61]">
          Memuat data peringatan stok…
        </div>
      </div>
    </div>
  </section>
</template>
