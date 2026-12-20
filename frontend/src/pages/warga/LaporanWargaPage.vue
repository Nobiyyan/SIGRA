<script setup>
import { ref, computed, onMounted } from 'vue'
import { MessageSquareWarning, Send } from 'lucide-vue-next'
import StatusBadge from '../../components/ui/StatusBadge.vue'
import { createLaporanWargaApi, fetchMyLaporanApi, fetchPoskoPublik } from '../../api/wargaApi'
import { apiErrorMessage } from '../../api/sigraApi'
import { useWarga } from './useWarga'

const { dashboard, muatDashboard, pesan } = useWarga()

const poskoList = ref([])
const laporan = ref([])
const kuota = ref({ terpakai_hari_ini: 0, batas_harian: 5, sisa_hari_ini: 5 })
const statusFilter = ref('semua')
const submitting = ref(false)
const formError = ref('')

const form = ref({
  id_bencana: '',
  id_posko: '',
  lokasi_wilayah: '',
  jenis_masalah: 'Kekurangan Logistik',
  deskripsi: '',
})

const bencanaList = computed(() => dashboard.value?.bencanaAktif || [])
const filteredPosko = computed(() => {
  if (!form.value.id_bencana) return poskoList.value
  return poskoList.value.filter((p) => p.id_bencana === form.value.id_bencana)
})

const jenisOptions = [
  'Kekurangan Logistik',
  'Kekurangan Air Bersih',
  'Wilayah Belum Terjangkau',
  'Kebutuhan Bayi & Lansia',
  'Obat Dasar & Kesehatan',
  'Tenda & Sandang',
]

async function load() {
  try {
    const res = await fetchMyLaporanApi({ status: statusFilter.value })
    laporan.value = res.items || []
    kuota.value = res.kuota || kuota.value
  } catch (err) {
    pesan(apiErrorMessage(err, 'Gagal memuat laporan warga.'), 'err')
  }
}

async function submit() {
  formError.value = ''
  submitting.value = true
  try {
    const res = await createLaporanWargaApi({
      id_bencana: form.value.id_bencana,
      id_posko: form.value.id_posko || null,
      lokasi_wilayah: form.value.lokasi_wilayah,
      jenis_masalah: form.value.jenis_masalah,
      deskripsi: form.value.deskripsi,
    })
    pesan(`Laporan ${res.id_laporan} terkirim dan menunggu tindak lanjut admin.`)
    form.value.lokasi_wilayah = ''
    form.value.deskripsi = ''
    await Promise.all([load(), muatDashboard()])
  } catch (err) {
    formError.value = apiErrorMessage(err, 'Gagal mengirim laporan.')
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  try {
    poskoList.value = await fetchPoskoPublik()
  } catch {
    // abaikan
  }
  if (bencanaList.value.length > 0) form.value.id_bencana = bencanaList.value[0].id_bencana
  await load()
})
</script>

<template>
  <section class="space-y-6">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <span class="chip">Partisipasi Warga</span>
        <h1 class="text-2xl sm:text-3xl font-medium tracking-tight text-[#10291a] mt-2">
          Laporan Warga
        </h1>
        <p class="text-sm text-[#5a6d61] mt-1">
          Laporkan posko yang kekurangan stok atau wilayah yang belum menerima bantuan.
        </p>
      </div>
      <div class="rounded-xl bg-white border border-[#10291a]/10 px-3.5 py-2 text-xs">
        Sisa kuota hari ini:
        <strong class="font-mono-num text-[#10291a]">{{ kuota.sisa_hari_ini }} / {{ kuota.batas_harian }}</strong>
      </div>
    </header>

    <form class="rounded-2xl bg-white border border-[#10291a]/10 p-5 space-y-4" @submit.prevent="submit">
      <h2 class="text-base font-semibold text-[#10291a] flex items-center gap-2">
        <MessageSquareWarning :size="18" class="text-[#d97706]" /> Kirim Laporan Baru
      </h2>

      <div v-if="formError" class="rounded-xl px-3.5 py-2.5 text-xs bg-[#d93829]/10 border border-[#d93829]/30 text-[#d93829]">
        {{ formError }}
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label class="block text-xs space-y-1">
          <span class="font-medium text-[#2c4434]">Bencana Terkait *</span>
          <select v-model="form.id_bencana" required class="w-full h-9 px-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/15 text-xs">
            <option value="" disabled>Pilih bencana</option>
            <option v-for="b in bencanaList" :key="b.id_bencana" :value="b.id_bencana">{{ b.nama_bencana }}</option>
          </select>
        </label>

        <label class="block text-xs space-y-1">
          <span class="font-medium text-[#2c4434]">Posko (Opsional)</span>
          <select v-model="form.id_posko" class="w-full h-9 px-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/15 text-xs">
            <option value="">Wilayah luar posko / belum terjangkau</option>
            <option v-for="p in filteredPosko" :key="p.id_posko" :value="p.id_posko">{{ p.nama_posko }}</option>
          </select>
        </label>

        <label class="block text-xs space-y-1">
          <span class="font-medium text-[#2c4434]">Lokasi / Wilayah *</span>
          <input v-model="form.lokasi_wilayah" type="text" required placeholder="Contoh: Kel. Kereng Bangkirai, Palangka Raya" class="w-full h-9 px-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/15 text-xs" />
        </label>

        <label class="block text-xs space-y-1">
          <span class="font-medium text-[#2c4434]">Jenis Masalah *</span>
          <select v-model="form.jenis_masalah" class="w-full h-9 px-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/15 text-xs">
            <option v-for="j in jenisOptions" :key="j" :value="j">{{ j }}</option>
          </select>
        </label>
      </div>

      <label class="block text-xs space-y-1">
        <span class="font-medium text-[#2c4434]">Deskripsi Kondisi *</span>
        <textarea v-model="form.deskripsi" rows="3" required placeholder="Jelaskan kondisi kekurangan atau jumlah warga terdampak…" class="w-full p-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/15 text-xs" />
      </label>

      <button
        type="submit"
        :disabled="submitting || kuota.sisa_hari_ini <= 0"
        class="inline-flex items-center gap-1.5 h-10 px-5 rounded-lg bg-[#10291a] text-[#c6f35c] text-xs font-semibold hover:bg-[#2c4434] disabled:opacity-50"
      >
        <Send :size="14" /> {{ submitting ? 'Mengirim…' : 'Kirim Laporan' }}
      </button>
    </form>

    <!-- Daftar Laporan Saya -->
    <div class="rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
      <div class="px-5 py-3.5 border-b border-[#10291a]/10 bg-[#f6f7f4]/70 flex items-center justify-between gap-2">
        <h2 class="text-sm font-semibold text-[#10291a]">Status Laporan Saya</h2>
        <select v-model="statusFilter" @change="load" class="h-8 px-2.5 rounded-lg bg-white border border-[#10291a]/15 text-xs">
          <option value="semua">Semua Status</option>
          <option value="diterima">Diterima</option>
          <option value="diproses">Diproses</option>
          <option value="selesai">Selesai</option>
        </select>
      </div>

      <div class="divide-y divide-[#10291a]/8">
        <article v-for="l in laporan" :key="l.id_laporan" class="p-4 space-y-1.5">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p class="font-mono-num text-[10.5px] text-[#5a6d61]">{{ l.id_laporan }} · {{ l.tgl_lapor }}</p>
              <h3 class="text-sm font-semibold text-[#10291a]">{{ l.jenis_masalah }} — {{ l.lokasi_wilayah }}</h3>
              <p class="text-xs text-[#5a6d61]">{{ l.nama_bencana }}<span v-if="l.nama_posko"> · {{ l.nama_posko }}</span></p>
            </div>
            <StatusBadge :status="l.status" />
          </div>
          <p class="text-xs text-[#2c4434]">{{ l.deskripsi }}</p>
          <p v-if="l.tanggapan_admin" class="text-xs bg-[#e7ebe8]/70 rounded-lg px-3 py-2 text-[#10291a]">
            <strong>Tanggapan Admin:</strong> {{ l.tanggapan_admin }}
          </p>
        </article>
        <p v-if="laporan.length === 0" class="p-8 text-center text-xs text-[#5a6d61]">
          Belum ada laporan yang Anda kirimkan.
        </p>
      </div>
    </div>
  </section>
</template>
