<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { HandHeart, Search, XCircle } from 'lucide-vue-next'
import StatusBadge from '../../components/ui/StatusBadge.vue'
import {
  cancelMyDonationApi,
  fetchMyDonationsApi,
  fetchPoskoPublik,
  submitWargaDonationApi,
} from '../../api/wargaApi'
import { apiErrorMessage } from '../../api/sigraApi'
import { useWarga } from './useWarga'

const route = useRoute()
const { dashboard, muatDashboard, pesan } = useWarga()

const today = new Date().toISOString().slice(0, 10)
const ANON_PREF_KEY = 'sigra.pref.anonim'

const form = ref({
  idBencana: String(route.query.bencana || ''),
  idPoskoPreferensi: String(route.query.posko || ''),
  idKomoditas: String(route.query.komoditas || ''),
  jumlah: Number(route.query.jumlah || 10),
  perkiraanKedaluwarsa: '',
  jadwalAntar: today,
  isAnonim: localStorage.getItem(ANON_PREF_KEY) === '1',
})

const poskoList = ref([])
const donations = ref([])
const statusFilter = ref('semua')
const loading = ref(false)
const submitting = ref(false)
const formError = ref('')

const bencanaList = computed(() => dashboard.value?.bencanaAktif || [])
const komoditasList = computed(() => dashboard.value?.komoditas || [])
const filteredPosko = computed(() => {
  if (!form.value.idBencana) return poskoList.value
  return poskoList.value.filter((p) => p.id_bencana === form.value.idBencana)
})
const selectedKomoditas = computed(() =>
  komoditasList.value.find((k) => k.id_komoditas === form.value.idKomoditas) || null
)

async function loadDonations() {
  loading.value = true
  try {
    donations.value = await fetchMyDonationsApi({ status: statusFilter.value })
  } catch (err) {
    pesan(apiErrorMessage(err, 'Gagal memuat riwayat donasi.'), 'err')
  } finally {
    loading.value = false
  }
}

async function submit() {
  formError.value = ''
  submitting.value = true
  try {
    const res = await submitWargaDonationApi({
      idBencana: form.value.idBencana,
      idPoskoPreferensi: form.value.idPoskoPreferensi || null,
      idKomoditas: form.value.idKomoditas,
      jumlah: Number(form.value.jumlah),
      perkiraanKedaluwarsa: selectedKomoditas.value?.punya_kedaluwarsa ? form.value.perkiraanKedaluwarsa : null,
      jadwalAntar: form.value.jadwalAntar,
      isAnonim: form.value.isAnonim,
    })
    pesan(`Donasi berhasil diajukan! Kode donasi Anda: ${res.kodeDonasi}`)
    form.value.jumlah = 10
    form.value.perkiraanKedaluwarsa = ''
    await Promise.all([loadDonations(), muatDashboard()])
  } catch (err) {
    formError.value = apiErrorMessage(err, 'Gagal mengajukan donasi.')
  } finally {
    submitting.value = false
  }
}

async function cancel(kode) {
  if (!confirm(`Batalkan donasi ${kode}?`)) return
  try {
    await cancelMyDonationApi(kode)
    pesan(`Donasi ${kode} berhasil dibatalkan.`)
    await Promise.all([loadDonations(), muatDashboard()])
  } catch (err) {
    pesan(apiErrorMessage(err, 'Gagal membatalkan donasi.'), 'err')
  }
}

onMounted(async () => {
  try {
    poskoList.value = await fetchPoskoPublik()
  } catch {
    // abaikan
  }
  if (!form.value.idBencana && bencanaList.value.length > 0) {
    form.value.idBencana = bencanaList.value[0].id_bencana
  }
  if (!form.value.idKomoditas && komoditasList.value.length > 0) {
    form.value.idKomoditas = komoditasList.value[0].id_komoditas
  }
  await loadDonations()
})
</script>

<template>
  <section class="space-y-6">
    <header>
      <span class="chip">Donatur</span>
      <h1 class="text-2xl sm:text-3xl font-medium tracking-tight text-[#10291a] mt-2">
        Ajukan &amp; Riwayat Donasi
      </h1>
      <p class="text-sm text-[#5a6d61] mt-1">
        Kirim bantuan logistik ke posko tujuan atau biarkan BPBD mengalokasikan ke prioritas tertinggi.
      </p>
    </header>

    <!-- Form Pengajuan Donasi -->
    <form class="rounded-2xl bg-white border border-[#10291a]/10 p-5 space-y-4" @submit.prevent="submit">
      <h2 class="text-base font-semibold text-[#10291a] flex items-center gap-2">
        <HandHeart :size="18" class="text-[#4f8a12]" /> Form Pengajuan Donasi
      </h2>

      <div v-if="formError" class="rounded-xl px-3.5 py-2.5 text-xs bg-[#d93829]/10 border border-[#d93829]/30 text-[#d93829]">
        {{ formError }}
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label class="block text-xs space-y-1">
          <span class="font-medium text-[#2c4434]">Bencana Tujuan *</span>
          <select v-model="form.idBencana" required class="w-full h-9 px-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/15 text-xs">
            <option value="" disabled>Pilih bencana aktif</option>
            <option v-for="b in bencanaList" :key="b.id_bencana" :value="b.id_bencana">{{ b.nama_bencana }}</option>
          </select>
        </label>

        <label class="block text-xs space-y-1">
          <span class="font-medium text-[#2c4434]">Posko Tujuan (Opsional)</span>
          <select v-model="form.idPoskoPreferensi" class="w-full h-9 px-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/15 text-xs">
            <option value="">Umum / Prioritas BPBD</option>
            <option v-for="p in filteredPosko" :key="p.id_posko" :value="p.id_posko">
              {{ p.nama_posko }} ({{ p.status_stok }})
            </option>
          </select>
        </label>

        <label class="block text-xs space-y-1">
          <span class="font-medium text-[#2c4434]">Komoditas *</span>
          <select v-model="form.idKomoditas" required class="w-full h-9 px-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/15 text-xs">
            <option v-for="k in komoditasList" :key="k.id_komoditas" :value="k.id_komoditas">
              {{ k.nama_komoditas }} ({{ k.nama_satuan }})
            </option>
          </select>
        </label>

        <label class="block text-xs space-y-1">
          <span class="font-medium text-[#2c4434]">
            Jumlah * <span v-if="selectedKomoditas" class="text-[#5a6d61]">({{ selectedKomoditas.nama_satuan }})</span>
          </span>
          <input v-model.number="form.jumlah" type="number" min="1" required class="w-full h-9 px-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/15 text-xs font-mono-num" />
        </label>

        <label class="block text-xs space-y-1">
          <span class="font-medium text-[#2c4434]">
            Perkiraan Kedaluwarsa
            <span v-if="selectedKomoditas?.punya_kedaluwarsa" class="text-[#d93829]">*</span>
            <span v-else class="text-[#5a6d61]">(tidak wajib)</span>
          </span>
          <input
            v-model="form.perkiraanKedaluwarsa"
            type="date"
            :min="today"
            :required="Boolean(selectedKomoditas?.punya_kedaluwarsa)"
            :disabled="!selectedKomoditas?.punya_kedaluwarsa"
            class="w-full h-9 px-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/15 text-xs font-mono-num disabled:opacity-50"
          />
        </label>

        <label class="block text-xs space-y-1">
          <span class="font-medium text-[#2c4434]">Jadwal Antar *</span>
          <input v-model="form.jadwalAntar" type="date" :min="today" required class="w-full h-9 px-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/15 text-xs font-mono-num" />
        </label>
      </div>

      <label class="inline-flex items-center gap-2 text-xs text-[#2c4434] cursor-pointer">
        <input v-model="form.isAnonim" type="checkbox" class="rounded border-[#10291a]/30" />
        <span>Tampilkan sebagai <strong>Hamba Allah (Anonim)</strong> di halaman publik &amp; pelacakan.</span>
      </label>

      <div class="pt-1">
        <button
          type="submit"
          :disabled="submitting"
          class="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-[#10291a] text-[#c6f35c] text-xs font-semibold hover:bg-[#2c4434] disabled:opacity-60"
        >
          <HandHeart :size="15" />
          {{ submitting ? 'Mengajukan…' : 'Ajukan Donasi' }}
        </button>
      </div>
    </form>

    <!-- Riwayat Donasi -->
    <div class="rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
      <div class="px-5 py-3.5 border-b border-[#10291a]/10 bg-[#f6f7f4]/70 flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-sm font-semibold text-[#10291a]">Riwayat Donasi Saya</h2>
        <select v-model="statusFilter" @change="loadDonations" class="h-8 px-2.5 rounded-lg bg-white border border-[#10291a]/15 text-xs">
          <option value="semua">Semua Status</option>
          <option value="diajukan">Diajukan</option>
          <option value="diverifikasi">Diverifikasi</option>
          <option value="masuk gudang">Masuk Gudang</option>
          <option value="didistribusikan">Didistribusikan</option>
          <option value="diterima posko">Diterima Posko</option>
          <option value="ditolak">Ditolak</option>
          <option value="dibatalkan">Dibatalkan</option>
        </select>
      </div>

      <div class="overflow-x-auto">
        <table v-if="donations.length > 0" class="w-full text-left text-xs">
          <thead>
            <tr class="border-b border-[#10291a]/10 font-mono-num text-[10px] uppercase tracking-wider text-[#5a6d61]">
              <th class="px-4 py-2.5">Kode</th>
              <th class="px-4 py-2.5">Komoditas</th>
              <th class="px-4 py-2.5">Tujuan</th>
              <th class="px-4 py-2.5">Jadwal</th>
              <th class="px-4 py-2.5">Status</th>
              <th class="px-4 py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#10291a]/8">
            <tr v-for="d in donations" :key="d.kode_donasi" class="hover:bg-[#f6f7f4]/70">
              <td class="px-4 py-3 font-mono-num font-semibold text-[#10291a] whitespace-nowrap">
                {{ d.kode_donasi }}
                <span v-if="d.is_anonim" class="block text-[10px] font-normal text-[#5a6d61]">Anonim</span>
              </td>
              <td class="px-4 py-3">
                <div class="font-medium text-[#10291a]">{{ d.nama_komoditas }}</div>
                <div class="font-mono-num text-[11px] text-[#5a6d61]">{{ d.jumlah }} {{ d.nama_satuan }}</div>
              </td>
              <td class="px-4 py-3">
                <div class="text-[#10291a]">{{ d.posko_tujuan }}</div>
                <div class="text-[11px] text-[#5a6d61]">{{ d.nama_bencana }}</div>
              </td>
              <td class="px-4 py-3 font-mono-num text-[#5a6d61] whitespace-nowrap">{{ d.jadwal_antar }}</td>
              <td class="px-4 py-3 whitespace-nowrap"><StatusBadge :status="d.status" /></td>
              <td class="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                <RouterLink
                  :to="{ path: '/dashboard/lacak', query: { kode: d.kode_donasi } }"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#e7ebe8] hover:bg-[#c6f35c] text-[#10291a] font-mono-num text-[10px] uppercase"
                >
                  <Search :size="12" /> {{ d.bukti_tersedia ? 'Bukti' : 'Lacak' }}
                </RouterLink>
                <button
                  v-if="d.can_cancel"
                  type="button"
                  @click="cancel(d.kode_donasi)"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#d93829]/10 hover:bg-[#d93829]/20 text-[#d93829] font-mono-num text-[10px] uppercase"
                >
                  <XCircle :size="12" /> Batal
                </button>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-else-if="!loading" class="p-8 text-center text-xs text-[#5a6d61]">
          Belum ada riwayat donasi pada filter ini.
        </p>
      </div>
    </div>
  </section>
</template>
