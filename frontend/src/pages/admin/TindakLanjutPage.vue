<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { Eye, MessageSquareReply, Wrench } from 'lucide-vue-next'
import AppModal from '../../components/ui/AppModal.vue'
import KolomUrut from '../../components/ui/KolomUrut.vue'
import StatusBadge from '../../components/ui/StatusBadge.vue'
import { fetchLaporanWarga, fetchSelisih, tanggapiLaporan, tindakLanjutSelisih } from '../../api/adminApi'
import { apiErrorMessage } from '../../api/sigraApi'
import { angka, cocok, tanggal, useAdmin, useAksi, useUrut } from './useAdmin'

const { muatDashboard, pesan } = useAdmin()
const { sibuk, galat, jalankan } = useAksi()
const route = useRoute()

const tab = ref(route.query.tab === 'selisih' ? 'selisih' : 'laporan')
const laporan = ref(null)
const selisih = ref(null)
const galatMuat = ref('')
const cari = ref('')
const status = ref('terbuka')
const bencana = ref('')
const modal = ref(null)

async function muat() {
  try {
    ;[laporan.value, selisih.value] = await Promise.all([fetchLaporanWarga(), fetchSelisih()])
    galatMuat.value = ''
  } catch (err) {
    galatMuat.value = apiErrorMessage(err, 'Gagal memuat data tindak lanjut.')
  }
}
onMounted(muat)

function gantiTab(t) {
  tab.value = t
  cari.value = ''
  status.value = t === 'laporan' ? 'terbuka' : 'belum'
}
if (tab.value === 'selisih') status.value = 'belum'

// Warga melihat 'diterima' sebagai "laporan masuk", jadi di sini ditampilkan sebagai "baru".
const LABEL_LAPORAN = { diterima: 'baru', diproses: 'diproses', selesai: 'ditangani' }

const daftarBencana = computed(() => {
  const m = new Map((laporan.value || []).map((l) => [l.id_bencana, l.nama_bencana]))
  return [...m].map(([id, nama]) => ({ id, nama }))
})
const terbuka = computed(() => (laporan.value || []).filter((l) => l.status !== 'selesai').length)
const belum = computed(() => (selisih.value || []).filter((s) => s.tindak_lanjut === 'belum').length)

const laporanTampil = computed(() =>
  (laporan.value || []).filter(
    (l) =>
      (status.value === 'semua' || (status.value === 'terbuka' ? l.status !== 'selesai' : l.status === status.value)) &&
      (!bencana.value || l.id_bencana === bencana.value) &&
      cocok(cari.value, l.id_laporan, l.jenis_masalah, l.lokasi_wilayah, l.nama_pelapor, l.nama_posko, l.deskripsi)
  )
)
const selisihTampil = computed(() =>
  (selisih.value || []).filter(
    (s) =>
      (status.value === 'semua' || s.tindak_lanjut === status.value) &&
      cocok(cari.value, s.no_surat_jalan, s.nama_komoditas, s.gudang_asal, s.tujuan, s.nama_penerima)
  )
)
const URUTAN = { diterima: 0, diproses: 1, selesai: 2 }
const urutLaporan = useUrut(laporanTampil, '', 'asc', { status: (l) => URUTAN[l.status] })
const urutSelisih = useUrut(selisihTampil)

function bukaLaporan(l) {
  galat.value = ''
  modal.value = {
    jenis: 'laporan',
    item: l,
    status: l.status === 'diterima' ? 'diproses' : l.status,
    tanggapan: l.tanggapan_admin || '',
  }
}
function bukaSelisih(s) {
  galat.value = ''
  modal.value = { jenis: 'selisih', item: s, catatan: '' }
}
const hanyaLihat = computed(() =>
  modal.value?.jenis === 'laporan' ? modal.value.item.status === 'selesai' : modal.value?.item.tindak_lanjut === 'sudah'
)

async function kirim() {
  const m = modal.value
  const berhasil = await jalankan(() =>
    m.jenis === 'laporan'
      ? tanggapiLaporan(m.item.id_laporan, { status: m.status, tanggapan_admin: m.tanggapan })
      : tindakLanjutSelisih(m.item.id_konfirmasi, m.catatan)
  )
  if (!berhasil) return
  modal.value = null
  pesan(
    m.jenis === 'laporan'
      ? `${m.item.id_laporan} ${m.status === 'selesai' ? 'ditandai selesai' : 'diperbarui'}. Pelapor sudah diberi tahu.`
      : `Tindak lanjut ${m.item.no_surat_jalan} dicatat. Petugas pengirim dan penerima sudah diberi tahu.`
  )
  muat()
  muatDashboard()
}
</script>

<template>
  <div class="adm-head">
    <div>
      <h1 class="adm-title">Tindak Lanjut</h1>
      <p>Tanggapi laporan warga dan selesaikan barang yang diterima rusak atau kurang.</p>
    </div>
    <div class="adm-seg">
      <button type="button" :aria-pressed="tab === 'laporan'" @click="gantiTab('laporan')">Laporan warga ({{ terbuka }})</button>
      <button type="button" :aria-pressed="tab === 'selisih'" @click="gantiTab('selisih')">Selisih penerimaan ({{ belum }})</button>
    </div>
  </div>

  <div class="adm-saring">
    <input
      v-model="cari" type="search" class="adm-input" aria-label="Cari"
      :placeholder="tab === 'laporan' ? 'Cari masalah, lokasi, atau pelapor' : 'Cari surat jalan, barang, atau tujuan'"
    />
    <select v-model="status" class="adm-input" aria-label="Saring status">
      <template v-if="tab === 'laporan'">
        <option value="terbuka">Belum selesai</option>
        <option value="diterima">Baru masuk</option>
        <option value="diproses">Sedang diproses</option>
        <option value="selesai">Sudah ditangani</option>
      </template>
      <template v-else>
        <option value="belum">Belum ditindaklanjuti</option>
        <option value="sudah">Sudah ditindaklanjuti</option>
      </template>
      <option value="semua">Semua status</option>
    </select>
    <select v-if="tab === 'laporan'" v-model="bencana" class="adm-input" aria-label="Saring bencana">
      <option value="">Semua bencana</option>
      <option v-for="b in daftarBencana" :key="b.id" :value="b.id">{{ b.nama }}</option>
    </select>
  </div>

  <div v-if="galatMuat" class="adm-error" role="alert">{{ galatMuat }}</div>
  <p v-else-if="!laporan" class="adm-empty">Memuat data…</p>

  <section v-else-if="tab === 'laporan'" class="adm-card adm-tablewrap">
    <table class="adm-table">
      <thead>
        <tr>
          <KolomUrut label="Masalah" kolom="jenis_masalah" :urut="urutLaporan" />
          <KolomUrut label="Lokasi" kolom="lokasi_wilayah" :urut="urutLaporan" />
          <KolomUrut label="Pelapor" kolom="nama_pelapor" :urut="urutLaporan" />
          <KolomUrut label="Dilaporkan" kolom="tgl_lapor" :urut="urutLaporan" />
          <KolomUrut label="Status" kolom="status" :urut="urutLaporan" />
          <th />
        </tr>
      </thead>
      <tbody>
        <tr v-for="l in urutLaporan.hasil.value" :key="l.id_laporan" :class="{ off: l.status === 'selesai' }">
          <td>
            <b>{{ l.jenis_masalah }}</b><br />
            <span class="adm-muted kecil">{{ l.id_laporan }}, {{ l.nama_bencana }}</span>
          </td>
          <td class="lebar">{{ l.lokasi_wilayah }}<span v-if="l.nama_posko" class="adm-muted kecil"><br />Dekat {{ l.nama_posko }}</span></td>
          <td>{{ l.nama_pelapor }}</td>
          <td class="rapat">{{ tanggal(l.tgl_lapor) }}</td>
          <td><StatusBadge :status="LABEL_LAPORAN[l.status]" /></td>
          <td class="aksi">
            <button type="button" class="adm-btn" :class="{ 'is-main': l.status !== 'selesai' }" @click="bukaLaporan(l)">
              <component :is="l.status === 'selesai' ? Eye : MessageSquareReply" :size="15" />
              {{ l.status === 'selesai' ? 'Lihat' : 'Tanggapi' }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-if="!laporanTampil.length" class="adm-empty">Tidak ada laporan yang cocok.</p>
  </section>

  <section v-else class="adm-card adm-tablewrap">
    <table class="adm-table">
      <thead>
        <tr>
          <KolomUrut label="Kiriman" kolom="nama_komoditas" :urut="urutSelisih" />
          <KolomUrut label="Rute" kolom="tujuan" :urut="urutSelisih" />
          <KolomUrut label="Dikirim" kolom="jumlah_dikirim" :urut="urutSelisih" num />
          <KolomUrut label="Rusak" kolom="jumlah_rusak" :urut="urutSelisih" num />
          <KolomUrut label="Kurang" kolom="jumlah_hilang" :urut="urutSelisih" num />
          <KolomUrut label="Diterima" kolom="tgl_terima" :urut="urutSelisih" />
          <th>Status</th>
          <th />
        </tr>
      </thead>
      <tbody>
        <tr v-for="s in urutSelisih.hasil.value" :key="s.id_konfirmasi" :class="{ off: s.tindak_lanjut === 'sudah' }">
          <td><b>{{ s.nama_komoditas }}</b><br /><span class="adm-muted kecil">{{ s.no_surat_jalan }}</span></td>
          <td>{{ s.gudang_asal }}<br /><span class="adm-muted kecil">ke {{ s.tujuan }}</span></td>
          <td class="num">{{ angka(s.jumlah_dikirim) }} {{ s.nama_satuan }}</td>
          <td class="num" :class="{ 'adm-red': s.jumlah_rusak }">{{ angka(s.jumlah_rusak) }}</td>
          <td class="num" :class="{ 'adm-red': s.jumlah_hilang }">{{ angka(s.jumlah_hilang) }}</td>
          <td class="rapat">{{ tanggal(s.tgl_terima) }}<br /><span class="adm-muted kecil">{{ s.nama_penerima }}</span></td>
          <td><StatusBadge :status="s.tindak_lanjut" /></td>
          <td class="aksi">
            <button type="button" class="adm-btn" :class="{ 'is-main': s.tindak_lanjut === 'belum' }" @click="bukaSelisih(s)">
              <component :is="s.tindak_lanjut === 'belum' ? Wrench : Eye" :size="15" />
              {{ s.tindak_lanjut === 'belum' ? 'Tindak lanjuti' : 'Lihat' }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-if="!selisihTampil.length" class="adm-empty">Tidak ada selisih yang cocok.</p>
  </section>

  <AppModal
    v-if="modal"
    :title="modal.jenis === 'laporan' ? `Laporan ${modal.item.id_laporan}` : `Selisih ${modal.item.no_surat_jalan}`"
    :readonly="hanyaLihat" :busy="sibuk" :error="galat"
    :submit-label="modal.jenis === 'selisih' ? 'Simpan tindak lanjut' : modal.status === 'selesai' ? 'Tandai selesai' : 'Simpan tanggapan'"
    :submit-class="modal.jenis === 'laporan' && modal.status === 'selesai' ? 'is-ok' : 'is-main'"
    @close="modal = null" @submit="kirim"
  >
    <div v-if="modal.jenis === 'laporan'" class="adm-form">
      <dl class="info">
        <div><dt>Masalah</dt><dd>{{ modal.item.jenis_masalah }}</dd></div>
        <div><dt>Pelapor</dt><dd>{{ modal.item.nama_pelapor }}</dd></div>
        <div><dt>Lokasi</dt><dd>{{ modal.item.lokasi_wilayah }}<template v-if="modal.item.nama_posko"> (dekat {{ modal.item.nama_posko }})</template></dd></div>
        <div><dt>Dilaporkan</dt><dd>{{ tanggal(modal.item.tgl_lapor) }}</dd></div>
      </dl>
      <p class="kutip">{{ modal.item.deskripsi }}</p>

      <template v-if="hanyaLihat">
        <div>
          <span class="adm-label">Tanggapan admin</span>
          <p class="kutip">{{ modal.item.tanggapan_admin || '-' }}</p>
        </div>
        <p class="adm-muted kecil">Ditangani {{ modal.item.nama_admin || '-' }}, {{ tanggal(modal.item.tgl_selesai) }}</p>
      </template>
      <template v-else>
        <div>
          <span class="adm-label">Status</span>
          <div class="adm-seg">
            <button type="button" :aria-pressed="modal.status === 'diproses'" @click="modal.status = 'diproses'">Sedang diproses</button>
            <button type="button" :aria-pressed="modal.status === 'selesai'" @click="modal.status = 'selesai'">Selesai ditangani</button>
          </div>
        </div>
        <div>
          <label class="adm-label" for="tanggapan">Tanggapan untuk pelapor{{ modal.status === 'selesai' ? '' : ' (opsional)' }}</label>
          <textarea id="tanggapan" v-model="modal.tanggapan" class="adm-input" maxlength="1000" placeholder="Contoh: Tim logistik sudah mengirim air bersih ke lokasi" />
        </div>
      </template>
    </div>

    <div v-else class="adm-form">
      <dl class="info">
        <div><dt>Barang</dt><dd>{{ modal.item.nama_komoditas }}</dd></div>
        <div><dt>Rute</dt><dd>{{ modal.item.gudang_asal }} ke {{ modal.item.tujuan }}</dd></div>
        <div><dt>Dikirim</dt><dd>{{ angka(modal.item.jumlah_dikirim) }} {{ modal.item.nama_satuan }}</dd></div>
        <div>
          <dt>Diterima</dt>
          <dd>{{ angka(modal.item.jumlah_baik) }} baik, {{ angka(modal.item.jumlah_rusak) }} rusak<template v-if="modal.item.jumlah_hilang">, {{ angka(modal.item.jumlah_hilang) }} kurang</template></dd>
        </div>
      </dl>
      <div>
        <span class="adm-label">Catatan penerima ({{ modal.item.nama_penerima }})</span>
        <p class="kutip">{{ modal.item.catatan_kondisi || 'Tidak ada catatan.' }}</p>
      </div>
      <template v-if="hanyaLihat">
        <div>
          <span class="adm-label">Tindak lanjut</span>
          <p class="kutip">{{ modal.item.catatan_tindak_lanjut || '-' }}</p>
        </div>
        <p class="adm-muted kecil">Dicatat {{ modal.item.nama_admin || '-' }}, {{ tanggal(modal.item.tgl_tindak_lanjut) }}</p>
      </template>
      <div v-else>
        <label class="adm-label" for="catatan">Tindak lanjut yang dilakukan</label>
        <textarea id="catatan" v-model="modal.catatan" class="adm-input" maxlength="1000" placeholder="Contoh: Klaim ke ekspedisi, kekurangan dikirim ulang dari gudang terdekat" />
      </div>
    </div>
  </AppModal>
</template>

<style scoped>
b { font-weight: 600; }
.kecil { font-size: 11.5px; }
.rapat { white-space: nowrap; }
.lebar { min-width: 180px; }
.aksi { white-space: nowrap; text-align: right; }
.info { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 0; }
.info dt { font-family: var(--mono); font-size: 10px; letter-spacing: 0.05em; text-transform: uppercase; color: rgba(44, 68, 52, 0.85); }
.info dd { margin: 3px 0 0; font-weight: 600; }
.kutip { margin: 0; padding: 10px 12px; border-radius: 8px; background: var(--paper); line-height: 1.5; white-space: pre-line; }
</style>
