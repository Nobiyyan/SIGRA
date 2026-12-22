<script setup>
import { ref, onMounted } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import DashboardMapHighlight from '../../components/DashboardMapHighlight.vue'
import StatusBadge from '../../components/ui/StatusBadge.vue'
import { fetchSigraOverview } from '../../api/sigraApi'
import { angka, sisaHari, tanggal, teksSisaHari, useAdmin } from './useAdmin'

const { dashboard: d, muatDashboard } = useAdmin()
const router = useRouter()
const peta = ref({ locations: [], routes: [] })

onMounted(async () => {
  // Kunjungan pertama dimuat oleh AdminLayout; saat kembali ke tab ini datanya disegarkan.
  if (d.value) muatDashboard()
  peta.value = await fetchSigraOverview().catch(() => peta.value)
})
</script>

<template>
  <p v-if="!d" class="adm-empty">Memuat data…</p>
  <template v-else>
    <DashboardMapHighlight
      badge="Peta Komando BPBD" title="Peta 3D Posko dan Gudang Kalimantan"
      subtitle="Pantau posko yang kritis, isi gudang, dan jalur pengiriman yang sedang berjalan."
      role-id="admin" default-mode="3d" :locations="peta.locations" :routes="peta.routes"
      @open-action="(t) => router.push(t === 'warehouse' ? '/admin/lokasi' : '/admin/persetujuan')"
    />

    <section class="adm-stat" aria-label="Angka utama">
      <div>
        <span>Posko kritis</span>
        <strong :class="{ 'adm-red': d.metrics.posko_kritis }">{{ d.metrics.posko_kritis }}</strong>
        <small>dari {{ d.metrics.posko_aktif }} posko aktif</small>
      </div>
      <div>
        <span>Pengungsi</span>
        <strong>{{ angka(d.metrics.total_pengungsi) }}</strong>
        <small>{{ angka(d.metrics.total_rentan) }} bayi dan lansia</small>
      </div>
      <div>
        <span>Dalam pengiriman</span>
        <strong>{{ d.pengiriman_berjalan.length }}</strong>
        <small v-if="d.metrics.pengiriman_terlambat" class="adm-red">{{ d.metrics.pengiriman_terlambat }} lewat {{ d.batas_konfirmasi_jam }} jam belum dikonfirmasi</small>
        <small v-else>belum dikonfirmasi penerima</small>
      </div>
      <RouterLink to="/admin/persetujuan" class="utama">
        <span>Menunggu keputusan</span>
        <strong>{{ d.metrics.permintaan_menunggu + d.metrics.donasi_menunggu + d.metrics.transfer_menunggu }}</strong>
        <small>{{ d.metrics.permintaan_menunggu }} permintaan, {{ d.metrics.donasi_menunggu }} donasi, {{ d.metrics.transfer_menunggu }} transfer</small>
      </RouterLink>
    </section>

    <section class="adm-card">
      <h2 class="adm-sub adm-cardhead">Kondisi posko</h2>
      <div class="adm-tablewrap">
        <table class="adm-table">
          <thead>
            <tr><th>Posko</th><th>Bencana</th><th class="num">Pengungsi</th><th>Kebutuhan terpenuhi</th><th>Status</th></tr>
          </thead>
          <tbody>
            <tr v-for="p in d.posko" :key="p.id_posko">
              <td>{{ p.nama_posko }}</td>
              <td class="adm-muted">{{ p.nama_bencana }}</td>
              <td class="num">{{ angka(p.total_pengungsi) }}</td>
              <td>
                <div class="penuhi">
                  <div class="adm-meter"><i :class="p.status_posko" :style="{ width: p.persen_terpenuhi + '%' }" /></div>
                  <span>{{ p.persen_terpenuhi }}%</span>
                </div>
              </td>
              <td><StatusBadge :status="p.status_posko" /></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <div class="adm-two">
      <section class="adm-card">
        <h2 class="adm-sub adm-cardhead">Stok menipis</h2>
        <ul class="adm-list">
          <li v-for="s in d.stok_menipis" :key="s.id_gudang + s.id_komoditas">
            <div><b>{{ s.nama_komoditas }}</b><span class="adm-muted">{{ s.nama_gudang }}</span></div>
            <div><b>{{ angka(s.total_stok_tersedia) }} {{ s.nama_satuan }}</b><span class="adm-muted">batas {{ angka(s.ambang_menipis) }}</span></div>
          </li>
        </ul>
        <p v-if="!d.stok_menipis.length" class="adm-empty">Semua stok di atas batas.</p>
      </section>

      <section class="adm-card">
        <h2 class="adm-sub adm-cardhead">Kedaluwarsa dalam {{ d.ambang_kedaluwarsa_hari }} hari</h2>
        <ul class="adm-list">
          <li v-for="b in d.hampir_kedaluwarsa" :key="b.id_batch">
            <div><b>{{ b.nama_komoditas }}</b><span class="adm-muted">{{ b.nama_gudang }}</span></div>
            <div>
              <b :class="{ 'adm-red': sisaHari(b.tgl_kedaluwarsa) <= 7 }">{{ teksSisaHari(sisaHari(b.tgl_kedaluwarsa)) }}</b>
              <span class="adm-muted">{{ angka(b.jumlah_sisa) }} {{ b.nama_satuan }}</span>
            </div>
          </li>
        </ul>
        <p v-if="!d.hampir_kedaluwarsa.length" class="adm-empty">Tidak ada barang yang hampir kedaluwarsa.</p>
      </section>

      <section class="adm-card">
        <h2 class="adm-sub adm-cardhead">Pengiriman berjalan</h2>
        <ul class="adm-list">
          <li v-for="k in d.pengiriman_berjalan" :key="k.no_surat_jalan">
            <div><b>{{ k.tujuan }}</b><span class="adm-muted">dari {{ k.gudang_asal }}</span></div>
            <div><b>{{ angka(k.jumlah_dikirim) }} {{ k.nama_satuan }}</b><span class="adm-muted">{{ k.nama_komoditas }}</span></div>
          </li>
        </ul>
        <p v-if="!d.pengiriman_berjalan.length" class="adm-empty">Tidak ada pengiriman berjalan.</p>
      </section>

      <section class="adm-card">
        <div class="adm-cardhead kepala">
          <h2 class="adm-sub">Penerimaan bermasalah</h2>
          <RouterLink to="/admin/tindak-lanjut?tab=selisih" class="adm-btn">
            Tindak lanjut<span v-if="d.metrics.selisih_belum" class="adm-badge">{{ d.metrics.selisih_belum }}</span>
          </RouterLink>
        </div>
        <ul class="adm-list">
          <li v-for="r in d.penerimaan_bermasalah" :key="r.id_konfirmasi">
            <div><b>{{ r.tujuan }}</b><span class="adm-muted">{{ r.nama_komoditas }}, {{ tanggal(r.tgl_terima) }}</span></div>
            <div>
              <b>{{ angka(r.jumlah_rusak) }} rusak<template v-if="r.jumlah_hilang">, {{ angka(r.jumlah_hilang) }} kurang</template></b>
              <span class="adm-muted">dari {{ angka(r.jumlah_dikirim) }} {{ r.nama_satuan }}</span>
            </div>
          </li>
        </ul>
        <p v-if="!d.penerimaan_bermasalah.length" class="adm-empty">Semua barang diterima utuh.</p>
      </section>
    </div>
  </template>
</template>

<style scoped>
.kepala { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.kepala .adm-btn { text-decoration: none; }
.penuhi { display: grid; grid-template-columns: minmax(90px, 180px) 42px; align-items: center; gap: 10px; font-variant-numeric: tabular-nums; }
</style>
