<script setup>
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { CheckCircle2, FileCheck2, Printer, Search } from 'lucide-vue-next'
import StatusBadge from '../../components/ui/StatusBadge.vue'
import { fetchMyBuktiDonasiApi, trackDonationApi } from '../../api/wargaApi'
import { apiErrorMessage } from '../../api/sigraApi'

const route = useRoute()
const kodeInput = ref(String(route.query.kode || ''))
const loading = ref(false)
const error = ref('')
const result = ref(null)
const bukti = ref(null)
const showBukti = ref(false)

async function cari() {
  const kode = kodeInput.value.trim()
  if (!kode) return
  loading.value = true
  error.value = ''
  result.value = null
  bukti.value = null
  showBukti.value = false
  try {
    result.value = await trackDonationApi(kode)
    if (result.value.bukti_tersedia) {
      bukti.value = await fetchMyBuktiDonasiApi(result.value.kode_donasi)
    }
  } catch (err) {
    error.value = apiErrorMessage(err, 'Kode donasi tidak ditemukan.')
  } finally {
    loading.value = false
  }
}

function cetakBukti() {
  window.print()
}

onMounted(() => {
  if (kodeInput.value) cari()
})
</script>

<template>
  <section class="space-y-5">
    <header class="print:hidden">
      <span class="chip">Pelacakan</span>
      <h1 class="text-2xl sm:text-3xl font-medium tracking-tight text-[#10291a] mt-2">
        Lacak &amp; Bukti Penerimaan Donasi
      </h1>
      <p class="text-sm text-[#5a6d61] mt-1">
        Masukkan kode donasi (contoh: <code class="font-mono-num">DON-2026-001</code>) untuk memantau 5 tahap penyaluran.
      </p>
    </header>

    <form class="print:hidden flex flex-wrap gap-2.5 bg-white p-3.5 rounded-2xl border border-[#10291a]/10" @submit.prevent="cari">
      <div class="relative flex-1 min-w-[220px]">
        <Search :size="15" class="text-[#5a6d61] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          v-model="kodeInput"
          type="text"
          placeholder="Masukkan kode donasi (mis. DON-2026-001)"
          class="w-full h-10 pl-9 pr-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num text-sm uppercase"
        />
      </div>
      <button
        type="submit"
        :disabled="loading"
        class="h-10 px-5 rounded-lg bg-[#10291a] text-[#c6f35c] text-xs font-semibold hover:bg-[#2c4434]"
      >
        {{ loading ? 'Mencari…' : 'Lacak Donasi' }}
      </button>
    </form>

    <div v-if="error" class="rounded-xl px-4 py-3 text-xs bg-[#d93829]/10 border border-[#d93829]/30 text-[#d93829]">
      {{ error }}
    </div>

    <div v-if="result" class="print:hidden rounded-2xl bg-white border border-[#10291a]/10 p-5 space-y-5">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p class="font-mono-num text-xs text-[#5a6d61]">{{ result.kode_donasi }}</p>
          <h2 class="text-xl font-semibold text-[#10291a] mt-0.5">
            {{ result.nama_komoditas }} — {{ result.jumlah }} {{ result.nama_satuan }}
          </h2>
          <p class="text-xs text-[#5a6d61] mt-1">
            Donatur: <strong class="text-[#10291a]">{{ result.nama_donatur_publik }}</strong> ·
            Tujuan: <strong class="text-[#10291a]">{{ result.posko_tujuan }}</strong> ({{ result.nama_bencana }})
          </p>
        </div>
        <StatusBadge :status="result.status" />
      </div>

      <!-- 5-Stage Stepper -->
      <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <div
          v-for="(st, idx) in result.stages"
          :key="st"
          class="rounded-xl p-3 border text-center"
          :class="
            result.stage_index >= idx
              ? 'bg-[#10291a] border-[#10291a] text-[#c6f35c]'
              : 'bg-[#f6f7f4] border-[#10291a]/10 text-[#5a6d61]'
          "
        >
          <CheckCircle2 :size="16" class="mx-auto mb-1" />
          <p class="font-mono-num text-[10px] uppercase leading-tight">{{ st }}</p>
        </div>
      </div>

      <div v-if="result.catatan_pengalihan" class="rounded-xl p-3 bg-amber-50 border border-amber-200 text-xs text-[#92400e]">
        <strong>Catatan Pengalihan:</strong> {{ result.catatan_pengalihan }}
      </div>
      <div v-if="result.alasan_verifikasi_tolak" class="rounded-xl p-3 bg-[#d93829]/10 border border-[#d93829]/25 text-xs text-[#d93829]">
        <strong>Catatan Verifikasi:</strong> {{ result.alasan_verifikasi_tolak }}
      </div>

      <div v-if="bukti?.tersedia" class="flex items-center justify-between pt-3 border-t border-[#10291a]/10">
        <div class="flex items-center gap-2 text-xs text-[#4f8a12] font-medium">
          <FileCheck2 :size="16" /> Bukti penerimaan dari posko sudah tersedia!
        </div>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#c6f35c] hover:bg-[#a9dd3a] text-[#10291a] text-xs font-semibold"
          @click="showBukti = !showBukti"
        >
          {{ showBukti ? 'Sembunyikan Bukti' : 'Lihat Bukti Penerimaan' }}
        </button>
      </div>
      <p v-else class="text-xs text-[#5a6d61] pt-2 border-t border-[#10291a]/10">
        Bukti penerimaan akan terbentuk otomatis setelah barang dikonfirmasi diterima di posko tujuan.
      </p>
    </div>

    <!-- Printable Receipt Card -->
    <div
      v-if="showBukti && bukti?.tersedia"
      class="rounded-2xl bg-white border-2 border-[#10291a] p-6 space-y-4"
    >
      <div class="flex items-start justify-between border-b border-[#10291a]/15 pb-4">
        <div>
          <p class="font-mono-num text-[10px] uppercase tracking-widest text-[#4f8a12] font-semibold">
            SIGRA · Bukti Penerimaan Donasi
          </p>
          <h3 class="text-xl font-semibold text-[#10291a] mt-1">{{ bukti.kode_donasi }}</h3>
          <p class="text-xs text-[#5a6d61]">{{ bukti.nama_bencana }} · {{ bukti.lokasi_bencana }}</p>
        </div>
        <button
          type="button"
          class="print:hidden inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#10291a] text-[#c6f35c] text-xs font-medium"
          @click="cetakBukti"
        >
          <Printer :size="14" /> Cetak
        </button>
      </div>

      <dl class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div><dt class="text-[#5a6d61]">Nama Donatur</dt><dd class="font-semibold text-[#10291a] mt-0.5">{{ bukti.nama_donatur }}</dd></div>
        <div><dt class="text-[#5a6d61]">Komoditas &amp; Jumlah</dt><dd class="font-semibold text-[#10291a] mt-0.5">{{ bukti.nama_komoditas }} ({{ bukti.jumlah_donasi }} {{ bukti.nama_satuan }})</dd></div>
        <div><dt class="text-[#5a6d61]">Tanggal Pengajuan</dt><dd class="font-mono-num text-[#10291a] mt-0.5">{{ bukti.tgl_pengajuan }}</dd></div>
        <div><dt class="text-[#5a6d61]">Status Terkini</dt><dd class="mt-0.5"><StatusBadge :status="bukti.status" /></dd></div>
      </dl>

      <div class="space-y-2.5 pt-2">
        <p class="font-mono-num text-[10px] uppercase tracking-wider text-[#5a6d61]">Rincian Konfirmasi Posko</p>
        <div
          v-for="r in bukti.penerimaan"
          :key="r.id_konfirmasi"
          class="rounded-xl bg-[#f6f7f4] border border-[#10291a]/10 p-3.5 text-xs space-y-1"
        >
          <div class="flex flex-wrap justify-between gap-2 font-semibold text-[#10291a]">
            <span>{{ r.nama_posko }} ({{ r.no_surat_jalan }})</span>
            <span class="font-mono-num">{{ r.tgl_terima }}</span>
          </div>
          <p class="text-[#5a6d61]">Asal Gudang: {{ r.nama_gudang_asal }} · Batch {{ r.id_batch }}</p>
          <p class="font-mono-num text-[#10291a]">
            Dikirim: {{ r.jumlah_dikirim }} · <span class="text-[#4f8a12]">Baik: {{ r.jumlah_baik }}</span> ·
            <span :class="r.jumlah_rusak > 0 ? 'text-[#d93829]' : 'text-[#5a6d61]'">Rusak: {{ r.jumlah_rusak }}</span>
          </p>
          <p class="text-[#5a6d61]">Penerima: {{ r.nama_penerima_posko }} <span v-if="r.catatan_kondisi">· "{{ r.catatan_kondisi }}"</span></p>
        </div>
      </div>
    </div>
  </section>
</template>
