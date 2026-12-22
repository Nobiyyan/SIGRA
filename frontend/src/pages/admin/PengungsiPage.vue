<script setup>
import { ref, computed, onMounted } from 'vue'
import { History } from 'lucide-vue-next'
import AppModal from '../../components/ui/AppModal.vue'
import KolomUrut from '../../components/ui/KolomUrut.vue'
import { fetchPengungsi } from '../../api/adminApi'
import { apiErrorMessage } from '../../api/sigraApi'
import { angka, cocok, tanggal, useUrut } from './useAdmin'

const data = ref(null)
const galatMuat = ref('')
const dipilih = ref(null)

onMounted(async () => {
  try {
    data.value = await fetchPengungsi()
  } catch (err) {
    galatMuat.value = apiErrorMessage(err, 'Gagal memuat data pengungsi.')
  }
})

const KELOMPOK = [
  ['jumlah_dewasa', 'Dewasa'], ['jumlah_anak', 'Anak'], ['jumlah_bayi', 'Bayi'], ['jumlah_lansia', 'Lansia'],
]
const jumlah = (k) => tampil.value.reduce((s, p) => s + (p[k] || 0), 0)
const riwayat = computed(() => (data.value?.riwayat || []).filter((r) => r.id_posko === dipilih.value?.id_posko))
const persen = (p) => Math.round((100 * p.total_pengungsi) / p.kapasitas_pengungsi)
const cari = ref('')
const bencana = ref('')
const daftarBencana = computed(() => [...new Set((data.value?.posko || []).map((p) => p.nama_bencana))])
const tampil = computed(() =>
  (data.value?.posko || []).filter((p) => (!bencana.value || p.nama_bencana === bencana.value) && cocok(cari.value, p.nama_posko, p.nama_bencana))
)
const urut = useUrut(tampil, 'total_pengungsi', 'desc', { persen: persen })
const teksSelisih = (n) => (n === null ? '-' : n > 0 ? `+${n}` : String(n))
</script>

<template>
  <div class="adm-head">
    <div>
      <h1 class="adm-title">Data Pengungsi</h1>
      <p>Angka diisi oleh petugas di masing-masing posko.</p>
    </div>
  </div>

  <div v-if="galatMuat" class="adm-error" role="alert">{{ galatMuat }}</div>
  <p v-else-if="!data" class="adm-empty">Memuat data…</p>

  <template v-else>
    <section class="adm-stat lima" aria-label="Jumlah pengungsi">
      <div v-for="[k, label] in KELOMPOK" :key="k"><span>{{ label }}</span><strong>{{ angka(jumlah(k)) }}</strong></div>
      <div class="utama"><span>Total pengungsi</span><strong>{{ angka(jumlah('total_pengungsi')) }}</strong></div>
    </section>

    <div class="adm-saring">
      <input v-model="cari" type="search" class="adm-input" placeholder="Cari posko atau bencana" aria-label="Cari posko" />
      <select v-model="bencana" class="adm-input" aria-label="Saring bencana">
        <option value="">Semua bencana</option>
        <option v-for="b in daftarBencana" :key="b" :value="b">{{ b }}</option>
      </select>
    </div>

    <section class="adm-card adm-tablewrap">
      <table class="adm-table">
        <thead>
          <tr>
            <KolomUrut label="Posko" kolom="nama_posko" :urut="urut" />
            <KolomUrut label="Keterisian" kolom="persen" :urut="urut" />
            <KolomUrut v-for="[k, label] in KELOMPOK" :key="k" :label="label" :kolom="k" :urut="urut" num />
            <KolomUrut label="Total" kolom="total_pengungsi" :urut="urut" num />
            <KolomUrut label="Diperbarui" kolom="terakhir_diperbarui" :urut="urut" />
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in urut.hasil.value" :key="p.id_posko">
            <td><b>{{ p.nama_posko }}</b><br /><span class="adm-muted kecil">{{ p.nama_bencana }}</span></td>
            <td>
              <div class="terisi">
                <div class="adm-meter"><i :class="{ menipis: persen(p) >= 80, kritis: persen(p) >= 100 }" :style="{ width: Math.min(100, persen(p)) + '%' }" /></div>
                <span class="kecil">{{ persen(p) }}% dari {{ angka(p.kapasitas_pengungsi) }}</span>
              </div>
            </td>
            <td v-for="[k] in KELOMPOK" :key="k" class="num">{{ angka(p[k]) }}</td>
            <td class="num"><b>{{ angka(p.total_pengungsi) }}</b></td>
            <td class="rapat">{{ p.terakhir_diperbarui ? tanggal(p.terakhir_diperbarui) : 'Belum ada data' }}</td>
            <td class="rapat"><button type="button" class="adm-btn" :disabled="!p.terakhir_diperbarui" @click="dipilih = p"><History :size="15" /> Riwayat</button></td>
          </tr>
        </tbody>
      </table>
      <p v-if="!tampil.length" class="adm-empty">Tidak ada posko yang cocok.</p>
    </section>
  </template>

  <AppModal v-if="dipilih" readonly wide :title="`Riwayat ${dipilih.nama_posko}`" @close="dipilih = null">
    <div class="adm-tablewrap">
      <table class="adm-table">
        <thead><tr><th>Waktu</th><th>Petugas</th><th v-for="[k, label] in KELOMPOK" :key="k" class="num">{{ label }}</th><th class="num">Total</th><th class="num">Perubahan</th></tr></thead>
        <tbody>
          <tr v-for="r in riwayat" :key="r.id_data_pengungsi">
            <td class="rapat">{{ tanggal(r.tgl_catat) }}</td>
            <td>{{ r.nama_petugas }}</td>
            <td v-for="[k] in KELOMPOK" :key="k" class="num">{{ angka(r[k]) }}</td>
            <td class="num"><b>{{ angka(r.total_pengungsi) }}</b></td>
            <td class="num">{{ teksSelisih(r.selisih) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </AppModal>
</template>

<style scoped>
b { font-weight: 600; }
.kecil { font-size: 11.5px; }
.rapat { white-space: nowrap; }
.terisi { display: grid; gap: 5px; min-width: 130px; font-variant-numeric: tabular-nums; }
.lima { grid-template-columns: repeat(5, minmax(0, 1fr)); }
@media (max-width: 900px) {
  .lima { grid-template-columns: 1fr 1fr; }
  .lima .utama { grid-column: 1 / -1; }
}
</style>
