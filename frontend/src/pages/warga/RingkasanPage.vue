<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowRight, Flame, HandHeart, Map as MapIcon, MapPin, MessageSquareWarning, Search } from 'lucide-vue-next'
import StatusBadge from '../../components/ui/StatusBadge.vue'
import { useAuthStore } from '../../stores/auth'
import { useWarga } from './useWarga'

const auth = useAuthStore()
const { dashboard } = useWarga()

const metrics = computed(() => dashboard.value?.metrics || {
  bencana_aktif: 0,
  total_donasi: 0,
  donasi_diterima: 0,
  total_laporan: 0,
  kebutuhan_mendesak: 0,
})
const bencanaAktif = computed(() => dashboard.value?.bencanaAktif || [])
const kebutuhan = computed(() => dashboard.value?.kebutuhanMendesak || [])
</script>

<template>
  <section class="space-y-6">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <span class="chip">Warga / Donatur</span>
        <h1 class="text-3xl sm:text-4xl font-medium tracking-tight text-[#10291a] mt-2">
          Halo, {{ auth.firstName }}
        </h1>
        <p class="text-sm text-[#5a6d61] mt-1">
          Pantau bencana aktif, kebutuhan mendesak posko, dan lacak dampak donasi Anda.
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <RouterLink
          to="/peta"
          class="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-white border border-[#10291a]/15 text-xs font-medium text-[#10291a] hover:bg-[#f6f7f4]"
        >
          <MapIcon :size="15" /> Peta 2D/3D Publik
        </RouterLink>
        <RouterLink
          to="/dashboard/donasi"
          class="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#10291a] text-[#c6f35c] text-xs font-medium hover:bg-[#2c4434]"
        >
          <HandHeart :size="15" /> Ajukan Donasi
        </RouterLink>
      </div>
    </header>

    <!-- Metrics -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
      <div class="rounded-2xl bg-white border border-[#10291a]/10 p-4">
        <p class="font-mono-num text-[10.5px] uppercase tracking-wider text-[#5a6d61]">Bencana Aktif</p>
        <p class="font-mono-num text-3xl font-semibold text-[#10291a] mt-1.5">{{ metrics.bencana_aktif }}</p>
      </div>
      <div class="rounded-2xl bg-white border border-[#10291a]/10 p-4">
        <p class="font-mono-num text-[10.5px] uppercase tracking-wider text-[#5a6d61]">Kebutuhan Mendesak</p>
        <p class="font-mono-num text-3xl font-semibold text-[#d97706] mt-1.5">{{ metrics.kebutuhan_mendesak }}</p>
      </div>
      <div class="rounded-2xl bg-white border border-[#10291a]/10 p-4">
        <p class="font-mono-num text-[10.5px] uppercase tracking-wider text-[#5a6d61]">Donasi Saya</p>
        <p class="font-mono-num text-3xl font-semibold text-[#4f8a12] mt-1.5">
          {{ metrics.donasi_diterima }}<span class="text-base text-[#5a6d61] font-normal"> / {{ metrics.total_donasi }}</span>
        </p>
        <p class="text-[11px] text-[#5a6d61] mt-0.5">diterima di posko</p>
      </div>
      <div class="rounded-2xl bg-white border border-[#10291a]/10 p-4">
        <p class="font-mono-num text-[10.5px] uppercase tracking-wider text-[#5a6d61]">Laporan Saya</p>
        <p class="font-mono-num text-3xl font-semibold text-[#10291a] mt-1.5">{{ metrics.total_laporan }}</p>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <!-- Bencana Aktif -->
      <div class="rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
        <div class="px-5 py-3.5 border-b border-[#10291a]/10 bg-[#f6f7f4]/70 flex items-center justify-between">
          <h2 class="text-sm font-semibold text-[#10291a] flex items-center gap-2">
            <Flame :size="16" class="text-[#d93829]" /> Bencana Aktif
          </h2>
          <RouterLink to="/dashboard/posko" class="text-xs text-[#4f8a12] font-medium inline-flex items-center gap-1 hover:underline">
            Cari posko <ArrowRight :size="13" />
          </RouterLink>
        </div>
        <div class="divide-y divide-[#10291a]/8">
          <div v-for="b in bencanaAktif" :key="b.id_bencana" class="p-4 flex items-start justify-between gap-3">
            <div>
              <p class="text-sm font-medium text-[#10291a]">{{ b.nama_bencana }}</p>
              <p class="text-xs text-[#5a6d61] mt-0.5">{{ b.lokasi }}</p>
              <p class="font-mono-num text-[11px] text-[#5a6d61] mt-1">
                {{ b.jumlah_posko_aktif }} posko aktif · {{ b.total_pengungsi }} jiwa (agregat)
              </p>
            </div>
            <StatusBadge :status="b.status" />
          </div>
          <p v-if="bencanaAktif.length === 0" class="p-6 text-center text-xs text-[#5a6d61]">
            Tidak ada bencana aktif saat ini.
          </p>
        </div>
      </div>

      <!-- Kebutuhan Mendesak Posko -->
      <div class="rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
        <div class="px-5 py-3.5 border-b border-[#10291a]/10 bg-[#f6f7f4]/70 flex items-center justify-between">
          <h2 class="text-sm font-semibold text-[#10291a]">Kebutuhan Mendesak Posko</h2>
          <RouterLink to="/dashboard/donasi" class="text-xs text-[#4f8a12] font-medium inline-flex items-center gap-1 hover:underline">
            Bantu sekarang <ArrowRight :size="13" />
          </RouterLink>
        </div>
        <div class="divide-y divide-[#10291a]/8">
          <div v-for="k in kebutuhan" :key="k.id_permintaan" class="p-4 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="text-sm font-medium text-[#10291a] truncate">{{ k.nama_komoditas }}</p>
              <p class="text-xs text-[#5a6d61] truncate">{{ k.nama_posko }} · {{ k.nama_bencana }}</p>
              <p class="font-mono-num text-[11px] text-[#d97706] mt-0.5 font-semibold">
                Kurang {{ k.defisit }} {{ k.nama_satuan }} ({{ k.pemenuhan_pct }}% terpenuhi)
              </p>
            </div>
            <RouterLink
              :to="{ path: '/dashboard/donasi', query: { posko: k.id_posko, komoditas: k.id_komoditas, bencana: k.id_bencana, jumlah: k.defisit } }"
              class="shrink-0 px-3 py-1.5 rounded-lg bg-[#c6f35c] hover:bg-[#a9dd3a] text-[#10291a] text-xs font-medium"
            >
              Donasikan
            </RouterLink>
          </div>
          <p v-if="kebutuhan.length === 0" class="p-6 text-center text-xs text-[#5a6d61]">
            Seluruh kebutuhan posko sudah terpenuhi.
          </p>
        </div>
      </div>
    </div>

    <!-- Quick Links -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
      <RouterLink to="/dashboard/lacak" class="rounded-2xl bg-white border border-[#10291a]/10 p-4 hover:border-[#4f8a12] transition-colors flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-[#e7ebe8] flex items-center justify-center text-[#10291a]">
          <Search :size="18" />
        </div>
        <div>
          <p class="text-sm font-medium text-[#10291a]">Lacak &amp; Bukti Donasi</p>
          <p class="text-xs text-[#5a6d61]">Pantau 5 tahap &amp; cetak bukti terima</p>
        </div>
      </RouterLink>
      <RouterLink to="/dashboard/posko" class="rounded-2xl bg-white border border-[#10291a]/10 p-4 hover:border-[#4f8a12] transition-colors flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-[#e7ebe8] flex items-center justify-center text-[#10291a]">
          <MapPin :size="18" />
        </div>
        <div>
          <p class="text-sm font-medium text-[#10291a]">Cari Posko Terdekat</p>
          <p class="text-xs text-[#5a6d61]">Alamat, kontak, &amp; kebutuhan posko</p>
        </div>
      </RouterLink>
      <RouterLink to="/dashboard/laporan" class="rounded-2xl bg-white border border-[#10291a]/10 p-4 hover:border-[#4f8a12] transition-colors flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-[#e7ebe8] flex items-center justify-center text-[#10291a]">
          <MessageSquareWarning :size="18" />
        </div>
        <div>
          <p class="text-sm font-medium text-[#10291a]">Laporan Warga</p>
          <p class="text-xs text-[#5a6d61]">Laporkan posko/wilayah kekurangan</p>
        </div>
      </RouterLink>
    </div>
  </section>
</template>
