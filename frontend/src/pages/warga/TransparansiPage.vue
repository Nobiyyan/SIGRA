<script setup>
import { ref, watch, onMounted } from 'vue'
import { Download, Search } from 'lucide-vue-next'
import StatusBadge from '../../components/ui/StatusBadge.vue'
import { downloadTransparansiCsv, fetchTransparansiApi } from '../../api/wargaApi'
import { apiErrorMessage } from '../../api/sigraApi'

const loading = ref(false)
const exporting = ref(false)
const error = ref('')
const data = ref({ items: [], bencanaList: [], kategoriList: [], summary: { total_baris: 0, total_masuk: 0, total_tersalur: 0, total_sisa_unik: 0 } })

const idBencana = ref('semua')
const idKategori = ref('semua')
const q = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    data.value = await fetchTransparansiApi({
      id_bencana: idBencana.value !== 'semua' ? idBencana.value : undefined,
      id_kategori: idKategori.value !== 'semua' ? idKategori.value : undefined,
      q: q.value.trim() || undefined,
    })
  } catch (err) {
    error.value = apiErrorMessage(err, 'Gagal memuat laporan transparansi.')
  } finally {
    loading.value = false
  }
}

async function unduh() {
  exporting.value = true
  try {
    await downloadTransparansiCsv({
      id_bencana: idBencana.value !== 'semua' ? idBencana.value : undefined,
      id_kategori: idKategori.value !== 'semua' ? idKategori.value : undefined,
      q: q.value.trim() || undefined,
    })
  } catch (err) {
    error.value = apiErrorMessage(err, 'Gagal mengunduh CSV.')
  } finally {
    exporting.value = false
  }
}

let timer = null
watch(q, () => {
  clearTimeout(timer)
  timer = setTimeout(load, 260)
})
watch([idBencana, idKategori], load)

onMounted(load)
</script>

<template>
  <section class="space-y-5">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <span class="chip">Akuntabilitas</span>
        <h1 class="text-2xl sm:text-3xl font-medium tracking-tight text-[#10291a] mt-2">
          Laporan Transparansi Publik
        </h1>
        <p class="text-sm text-[#5a6d61] mt-1">
          Ringkasan agregat total bantuan masuk, tersalur ke posko, dan sisa stok tersedia.
        </p>
      </div>
      <button
        type="button"
        :disabled="exporting"
        class="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#10291a] text-[#c6f35c] text-xs font-semibold hover:bg-[#2c4434]"
        @click="unduh"
      >
        <Download :size="15" /> {{ exporting ? 'Menyiapkan…' : 'Unduh CSV' }}
      </button>
    </header>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
      <div class="rounded-2xl bg-white border border-[#10291a]/10 p-4">
        <p class="font-mono-num text-[10.5px] uppercase tracking-wider text-[#5a6d61]">Total Donasi Masuk</p>
        <p class="font-mono-num text-2xl font-semibold text-[#10291a] mt-1">{{ data.summary.total_masuk.toLocaleString('id-ID') }}</p>
      </div>
      <div class="rounded-2xl bg-white border border-[#10291a]/10 p-4">
        <p class="font-mono-num text-[10.5px] uppercase tracking-wider text-[#5a6d61]">Total Tersalur ke Posko</p>
        <p class="font-mono-num text-2xl font-semibold text-[#4f8a12] mt-1">{{ data.summary.total_tersalur.toLocaleString('id-ID') }}</p>
      </div>
      <div class="rounded-2xl bg-white border border-[#10291a]/10 p-4">
        <p class="font-mono-num text-[10.5px] uppercase tracking-wider text-[#5a6d61]">Sisa Stok Gudang (Unik)</p>
        <p class="font-mono-num text-2xl font-semibold text-[#2c4434] mt-1">{{ data.summary.total_sisa_unik.toLocaleString('id-ID') }}</p>
      </div>
    </div>

    <div class="flex flex-wrap gap-2.5 bg-white p-3.5 rounded-2xl border border-[#10291a]/10">
      <div class="relative flex-1 min-w-[200px]">
        <Search :size="15" class="text-[#5a6d61] absolute left-3 top-1/2 -translate-y-1/2" />
        <input v-model="q" type="text" placeholder="Cari komoditas / bencana…" class="w-full h-9 pl-9 pr-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/12 text-xs" />
      </div>
      <select v-model="idBencana" class="h-9 px-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/12 text-xs">
        <option value="semua">Semua Bencana</option>
        <option v-for="b in data.bencanaList" :key="b.id_bencana" :value="b.id_bencana">{{ b.nama_bencana }}</option>
      </select>
      <select v-model="idKategori" class="h-9 px-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/12 text-xs capitalize">
        <option value="semua">Semua Kategori</option>
        <option v-for="k in data.kategoriList" :key="k.id_kategori" :value="k.id_kategori">{{ k.nama_kategori }}</option>
      </select>
    </div>

    <div v-if="error" class="rounded-xl px-4 py-3 text-xs bg-[#d93829]/10 border border-[#d93829]/30 text-[#d93829]">{{ error }}</div>

    <div class="rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
      <div class="overflow-x-auto">
        <table v-if="data.items.length > 0" class="w-full text-left text-xs">
          <thead>
            <tr class="border-b border-[#10291a]/10 bg-[#f6f7f4]/60 font-mono-num text-[10px] uppercase tracking-wider text-[#5a6d61]">
              <th class="px-4 py-2.5">Bencana</th>
              <th class="px-4 py-2.5">Komoditas</th>
              <th class="px-4 py-2.5">Kategori</th>
              <th class="px-4 py-2.5 text-right">Masuk</th>
              <th class="px-4 py-2.5 text-right">Tersalur</th>
              <th class="px-4 py-2.5 text-right">Sisa Gudang</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#10291a]/8">
            <tr v-for="x in data.items" :key="`${x.id_bencana}-${x.id_komoditas}`" class="hover:bg-[#f6f7f4]/70">
              <td class="px-4 py-3">
                <div class="font-medium text-[#10291a]">{{ x.nama_bencana }}</div>
                <StatusBadge :status="x.status_bencana" class="mt-1" />
              </td>
              <td class="px-4 py-3 font-medium text-[#10291a]">{{ x.nama_komoditas }}</td>
              <td class="px-4 py-3 capitalize text-[#5a6d61]">{{ x.nama_kategori }}</td>
              <td class="px-4 py-3 text-right font-mono-num">{{ x.total_masuk.toLocaleString('id-ID') }} {{ x.nama_satuan }}</td>
              <td class="px-4 py-3 text-right font-mono-num text-[#4f8a12] font-semibold">{{ x.total_tersalur.toLocaleString('id-ID') }} {{ x.nama_satuan }}</td>
              <td class="px-4 py-3 text-right font-mono-num">{{ x.total_sisa.toLocaleString('id-ID') }} {{ x.nama_satuan }}</td>
            </tr>
          </tbody>
        </table>
        <p v-else-if="!loading" class="p-8 text-center text-xs text-[#5a6d61]">Tidak ada data transparansi untuk filter ini.</p>
      </div>
    </div>
  </section>
</template>
