<script setup>
import { ref, watch, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import { LocateFixed, MapPin, Phone, Search, Users } from 'lucide-vue-next'
import StatusBadge from '../../components/ui/StatusBadge.vue'
import { fetchBencanaAktif, fetchPoskoPublik } from '../../api/wargaApi'
import { apiErrorMessage } from '../../api/sigraApi'

const loading = ref(false)
const error = ref('')
const poskoList = ref([])
const bencanaList = ref([])

const q = ref('')
const idBencana = ref('semua')
const coords = ref({ lat: null, lng: null })
const geoLoading = ref(false)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const params = {
      id_bencana: idBencana.value !== 'semua' ? idBencana.value : undefined,
      q: q.value.trim() || undefined,
      lat: coords.value.lat ?? undefined,
      lng: coords.value.lng ?? undefined,
    }
    poskoList.value = await fetchPoskoPublik(params)
  } catch (err) {
    error.value = apiErrorMessage(err, 'Gagal memuat daftar posko.')
  } finally {
    loading.value = false
  }
}

function pakaiLokasiSaya() {
  if (!navigator.geolocation) {
    error.value = 'Browser Anda tidak mendukung geolokasi.'
    return
  }
  geoLoading.value = true
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      coords.value = { lat: pos.coords.latitude, lng: pos.coords.longitude }
      geoLoading.value = false
      load()
    },
    () => {
      error.value = 'Izin lokasi ditolak. Anda tetap bisa mencari berdasarkan nama/wilayah.'
      geoLoading.value = false
    },
    { timeout: 8000 }
  )
}

function resetLokasi() {
  coords.value = { lat: null, lng: null }
  load()
}

let timer = null
watch(q, () => {
  clearTimeout(timer)
  timer = setTimeout(load, 260)
})
watch(idBencana, load)

onMounted(async () => {
  try {
    bencanaList.value = await fetchBencanaAktif()
  } catch {
    // abaikan
  }
  await load()
})
</script>

<template>
  <section class="space-y-5">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <span class="chip">Publik &amp; Warga</span>
        <h1 class="text-2xl sm:text-3xl font-medium tracking-tight text-[#10291a] mt-2">
          Cari Posko Terdekat
        </h1>
        <p class="text-sm text-[#5a6d61] mt-1">
          Alamat, kontak koordinator, ringkasan agregat pengungsi, dan kebutuhan mendesak tiap posko.
        </p>
      </div>
      <div class="flex items-center gap-2">
        <button
          v-if="coords.lat !== null"
          type="button"
          class="h-9 px-3 rounded-lg bg-white border border-[#10291a]/15 text-xs text-[#5a6d61] hover:text-[#10291a]"
          @click="resetLokasi"
        >
          Reset Lokasi
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#10291a] text-[#c6f35c] text-xs font-medium hover:bg-[#2c4434]"
          :disabled="geoLoading"
          @click="pakaiLokasiSaya"
        >
          <LocateFixed :size="15" />
          {{ geoLoading ? 'Mencari lokasi…' : 'Urutkan dari Lokasi Saya' }}
        </button>
      </div>
    </header>

    <div class="flex flex-wrap gap-2.5 bg-white p-3.5 rounded-2xl border border-[#10291a]/10">
      <div class="relative flex-1 min-w-[220px]">
        <Search :size="15" class="text-[#5a6d61] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          v-model="q"
          type="text"
          placeholder="Cari nama posko, alamat, atau komoditas dibutuhkan…"
          class="w-full h-9 pl-9 pr-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/12 text-xs text-[#10291a]"
        />
      </div>
      <select
        v-model="idBencana"
        class="h-9 px-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/12 text-xs text-[#10291a]"
      >
        <option value="semua">Semua Bencana Aktif</option>
        <option v-for="b in bencanaList" :key="b.id_bencana" :value="b.id_bencana">
          {{ b.nama_bencana }}
        </option>
      </select>
    </div>

    <div v-if="error" class="rounded-xl px-4 py-3 text-xs bg-[#d93829]/10 border border-[#d93829]/30 text-[#d93829]">
      {{ error }}
    </div>

    <div v-if="loading && poskoList.length === 0" class="py-12 text-center text-xs text-[#5a6d61]">
      Memuat daftar posko…
    </div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <article
        v-for="p in poskoList"
        :key="p.id_posko"
        class="rounded-2xl bg-white border border-[#10291a]/10 p-5 flex flex-col gap-3"
      >
        <div class="flex items-start justify-between gap-3">
          <div>
            <div class="flex items-center gap-2">
              <span class="font-mono-num text-[10px] uppercase tracking-wider text-[#5a6d61]">{{ p.id_posko }}</span>
              <span v-if="p.jarak_km !== null" class="px-2 py-0.5 rounded bg-[#c6f35c] text-[#10291a] font-mono-num text-[10px] font-semibold">
                {{ p.jarak_km }} km
              </span>
            </div>
            <h2 class="text-base font-semibold text-[#10291a] mt-0.5">{{ p.nama_posko }}</h2>
            <p class="text-xs text-[#5a6d61]">{{ p.nama_bencana }}</p>
          </div>
          <StatusBadge :status="p.status_stok" />
        </div>

        <div class="space-y-1.5 text-xs text-[#2c4434]">
          <p class="flex items-start gap-2">
            <MapPin :size="14" class="text-[#5a6d61] shrink-0 mt-0.5" />
            <span>{{ p.alamat }}</span>
          </p>
          <p class="flex items-center gap-2">
            <Phone :size="14" class="text-[#5a6d61] shrink-0" />
            <span>{{ p.nama_petugas }} — <strong class="font-mono-num">{{ p.kontak_posko || 'Belum tersedia' }}</strong></span>
          </p>
          <p class="flex items-center gap-2">
            <Users :size="14" class="text-[#5a6d61] shrink-0" />
            <span>
              {{ p.pengungsi_agregat.total }} pengungsi (agregat: {{ p.pengungsi_agregat.dewasa }} dewasa,
              {{ p.pengungsi_agregat.anak }} anak, {{ p.pengungsi_agregat.bayi }} bayi,
              {{ p.pengungsi_agregat.lansia }} lansia)
            </span>
          </p>
        </div>

        <!-- Bar Pemenuhan -->
        <div>
          <div class="flex justify-between font-mono-num text-[10.5px] text-[#5a6d61] mb-1">
            <span>Pemenuhan Logistik</span>
            <span class="font-semibold text-[#10291a]">{{ p.pemenuhan_pct }}%</span>
          </div>
          <div class="h-2 rounded-full bg-[#e7ebe8] overflow-hidden">
            <div
              class="h-full rounded-full transition-all"
              :class="p.status_stok === 'kritis' ? 'bg-[#d93829]' : p.status_stok === 'menipis' ? 'bg-[#d97706]' : 'bg-[#4f8a12]'"
              :style="{ width: `${p.pemenuhan_pct}%` }"
            />
          </div>
        </div>

        <!-- Kebutuhan Mendesak -->
        <div class="pt-2 border-t border-[#10291a]/8 flex-1">
          <p class="font-mono-num text-[10px] uppercase tracking-wider text-[#5a6d61] mb-1.5">
            Kebutuhan Mendesak ({{ p.kebutuhan_mendesak.length }})
          </p>
          <div v-if="p.kebutuhan_mendesak.length > 0" class="space-y-1">
            <div
              v-for="n in p.kebutuhan_mendesak.slice(0, 3)"
              :key="n.id_permintaan"
              class="flex justify-between text-xs"
            >
              <span class="text-[#10291a]">{{ n.nama_komoditas }}</span>
              <span class="font-mono-num text-[#d97706] font-semibold">Kurang {{ n.defisit }} {{ n.nama_satuan }}</span>
            </div>
          </div>
          <p v-else class="text-xs text-[#4f8a12]">Stok permintaan terpenuhi.</p>
        </div>

        <RouterLink
          :to="{ path: '/dashboard/donasi', query: { posko: p.id_posko, bencana: p.id_bencana } }"
          class="mt-1 inline-flex items-center justify-center h-9 px-3 rounded-lg bg-[#c6f35c] hover:bg-[#a9dd3a] text-[#10291a] text-xs font-semibold"
        >
          Donasikan ke Posko Ini
        </RouterLink>
      </article>
    </div>

    <p v-if="!loading && poskoList.length === 0" class="py-12 text-center text-xs text-[#5a6d61] bg-white rounded-2xl border border-[#10291a]/10">
      Tidak ada posko yang cocok dengan pencarian Anda.
    </p>
  </section>
</template>
