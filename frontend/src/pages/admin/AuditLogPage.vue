<script setup>
import { ref, reactive, onMounted } from 'vue'
import { RefreshCw, RotateCcw, Search } from 'lucide-vue-next'
import { fetchAuditLogs } from '../../api/adminApi'
import { apiErrorMessage } from '../../api/sigraApi'
import { angka, tanggal } from './useAdmin'

const data = ref(null)
const memuat = ref(false)
const galat = ref('')

const filter = reactive({
  search: '',
  tabel: '',
  aksi: '',
  id_akun: '',
  dari: '',
  sampai: '',
})

const LABEL_PERAN = {
  admin: 'Admin BPBD',
  petugas_gudang: 'Petugas Gudang',
  petugas_posko: 'Petugas Posko',
  warga_donatur: 'Warga / Donatur',
}

const LABEL_TABEL = {
  batch_stok: 'Batch Stok',
  pergerakan_stok: 'Pergerakan Stok',
  distribusi: 'Distribusi',
  penerimaan_distribusi: 'Penerimaan Distribusi',
  permintaan_posko: 'Permintaan Posko',
  penetapan_prioritas: 'Penetapan Prioritas',
  donasi: 'Donasi',
  data_pengungsi: 'Data Pengungsi',
  bencana: 'Bencana',
  gudang: 'Gudang',
  posko: 'Posko',
  akun: 'Akun',
  komoditas: 'Komoditas',
  pengaturan_sistem: 'Pengaturan Sistem',
}

const formatTabel = (t) => LABEL_TABEL[t] || t
const formatPeran = (p) => LABEL_PERAN[p] || p

function formatWaktu(iso) {
  if (!iso) return '-'
  const d = new Date(String(iso).replace(' ', 'T'))
  if (Number.isNaN(d.getTime())) return tanggal(iso)
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

async function muat() {
  memuat.value = true
  try {
    const params = {}
    if (filter.search.trim()) params.search = filter.search.trim()
    if (filter.tabel) params.tabel = filter.tabel
    if (filter.aksi) params.aksi = filter.aksi
    if (filter.id_akun) params.id_akun = filter.id_akun
    if (filter.dari) params.dari = filter.dari
    if (filter.sampai) params.sampai = filter.sampai
    data.value = await fetchAuditLogs(params)
    galat.value = ''
  } catch (err) {
    galat.value = apiErrorMessage(err, 'Gagal memuat riwayat audit log.')
  } finally {
    memuat.value = false
  }
}

function resetFilter() {
  filter.search = ''
  filter.tabel = ''
  filter.aksi = ''
  filter.id_akun = ''
  filter.dari = ''
  filter.sampai = ''
  muat()
}

onMounted(muat)
</script>

<template>
  <div class="adm-head">
    <div>
      <h1 class="adm-title">Audit Log Aktivitas</h1>
      <p>Rekam jejak otomatis setiap perubahan stok, distribusi, persetujuan, prioritas, dan data master.</p>
    </div>
    <button type="button" class="adm-btn" :disabled="memuat" @click="muat">
      <RefreshCw :size="15" :class="{ spin: memuat }" /> Muat ulang
    </button>
  </div>

  <div v-if="galat" class="adm-error" role="alert">{{ galat }}</div>

  <section v-if="data" class="aud-stats">
    <article class="adm-card aud-stat">
      <span class="adm-muted aud-stat-lbl">Total Catatan Ditampilkan</span>
      <strong>{{ angka(data.summary.total) }}</strong>
    </article>
    <article class="adm-card aud-stat">
      <span class="adm-muted aud-stat-lbl">Tambah Data (INSERT)</span>
      <strong class="c-insert">{{ angka(data.summary.insert) }}</strong>
    </article>
    <article class="adm-card aud-stat">
      <span class="adm-muted aud-stat-lbl">Perubahan (UPDATE)</span>
      <strong class="c-update">{{ angka(data.summary.update) }}</strong>
    </article>
    <article class="adm-card aud-stat">
      <span class="adm-muted aud-stat-lbl">Hapus Data (DELETE)</span>
      <strong class="c-delete">{{ angka(data.summary.delete) }}</strong>
    </article>
  </section>

  <section class="adm-card aud-filter">
    <form class="aud-filter-grid" @submit.prevent="muat">
      <div class="aud-search">
        <Search :size="15" class="aud-search-ic" />
        <input
          v-model="filter.search"
          type="search"
          class="adm-input aud-search-in"
          placeholder="Cari ID record, nama pelaku, tabel, atau isi perubahan…"
        />
      </div>

      <select v-model="filter.tabel" class="adm-input" aria-label="Filter tabel" @change="muat">
        <option value="">Semua tabel</option>
        <option v-for="t in data?.tables || []" :key="t" :value="t">{{ formatTabel(t) }}</option>
      </select>

      <select v-model="filter.aksi" class="adm-input" aria-label="Filter aksi" @change="muat">
        <option value="">Semua aksi</option>
        <option value="INSERT">INSERT (Tambah)</option>
        <option value="UPDATE">UPDATE (Ubah)</option>
        <option value="DELETE">DELETE (Hapus)</option>
      </select>

      <select v-model="filter.id_akun" class="adm-input" aria-label="Filter pelaku" @change="muat">
        <option value="">Semua pelaku</option>
        <option v-for="a in data?.actors || []" :key="a.id_akun" :value="a.id_akun">
          {{ a.nama_lengkap }} ({{ formatPeran(a.peran) }})
        </option>
      </select>

      <input v-model="filter.dari" type="date" class="adm-input" aria-label="Dari tanggal" @change="muat" />
      <input v-model="filter.sampai" type="date" class="adm-input" aria-label="Sampai tanggal" @change="muat" />

      <div class="aud-filter-act">
        <button type="submit" class="adm-btn is-main" :disabled="memuat">Terapkan</button>
        <button type="button" class="adm-btn" :disabled="memuat" @click="resetFilter">
          <RotateCcw :size="14" /> Reset
        </button>
      </div>
    </form>
  </section>

  <p v-if="!data && memuat" class="adm-empty">Memuat riwayat audit…</p>

  <section v-else-if="data" class="adm-card adm-tablewrap">
    <table class="adm-table">
      <thead>
        <tr>
          <th>Waktu</th>
          <th>Pelaku</th>
          <th>Aksi</th>
          <th>Tabel &amp; ID</th>
          <th>Nilai Lama</th>
          <th>Nilai Baru</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in data.logs" :key="row.id_audit">
          <td class="rapat">
            <div>{{ formatWaktu(row.waktu_kejadian) }}</div>
            <span class="adm-muted kecil">{{ row.id_audit }}</span>
          </td>
          <td>
            <b>{{ row.nama_lengkap }}</b>
            <div class="adm-muted kecil">{{ formatPeran(row.peran) }}</div>
          </td>
          <td class="rapat">
            <span class="aud-badge" :class="`is-${String(row.aksi || '').toLowerCase()}`">
              {{ row.aksi }}
            </span>
          </td>
          <td class="rapat">
            <div><b>{{ formatTabel(row.nama_tabel) }}</b></div>
            <code class="aud-code">{{ row.id_record }}</code>
          </td>
          <td class="aud-val">
            <span v-if="row.nilai_lama">{{ row.nilai_lama }}</span>
            <span v-else class="adm-muted">—</span>
          </td>
          <td class="aud-val">
            <span v-if="row.nilai_baru">{{ row.nilai_baru }}</span>
            <span v-else class="adm-muted">—</span>
          </td>
        </tr>
        <tr v-if="!data.logs.length">
          <td colspan="6" class="adm-empty">Tidak ada catatan audit yang cocok dengan filter.</td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<style scoped>
.aud-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 12px;
  margin-bottom: 14px;
}
.aud-stat {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.aud-stat-lbl { font-size: 12px; }
.aud-stat strong { font-size: 24px; font-weight: 600; letter-spacing: -0.02em; }
.c-insert { color: #2b6e19; }
.c-update { color: #1d5c8f; }
.c-delete { color: #b42318; }

.aud-filter { padding: 14px 16px; margin-bottom: 14px; }
.aud-filter-grid {
  display: grid;
  grid-template-columns: minmax(220px, 1.8fr) repeat(3, minmax(140px, 1fr)) repeat(2, minmax(130px, 0.9fr)) auto;
  gap: 8px;
  align-items: center;
}
@media (max-width: 1100px) {
  .aud-filter-grid { grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); }
}
.aud-search { position: relative; }
.aud-search-ic { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); color: #5a6d61; pointer-events: none; }
.aud-search-in { padding-left: 32px; width: 100%; }
.aud-filter-act { display: flex; gap: 6px; }

.aud-badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 5px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
}
.aud-badge.is-insert { background: #e3f6d5; color: #215912; }
.aud-badge.is-update { background: #e0effb; color: #134a78; }
.aud-badge.is-delete { background: #fde4e1; color: #9c1f15; }

.aud-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11.5px;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(16, 41, 26, 0.06);
}
.aud-val { max-width: 280px; word-break: break-word; font-size: 12.5px; line-height: 1.4; }
.kecil { font-size: 11.5px; }
.rapat { white-space: nowrap; }
.spin { animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
