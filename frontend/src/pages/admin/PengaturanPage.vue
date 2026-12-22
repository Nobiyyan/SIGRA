<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import { Save } from 'lucide-vue-next'
import StatusBadge from '../../components/ui/StatusBadge.vue'
import { fetchPengaturan, simpanPengaturan } from '../../api/adminApi'
import { apiErrorMessage } from '../../api/sigraApi'
import { tanggal, useAdmin, useAksi } from './useAdmin'

const { muatDashboard, pesan } = useAdmin()

// Bobot disimpan 0..1 di database, tetapi ditampilkan sebagai persen agar mudah dijumlahkan.
const GRUP = [
  {
    id: 'bobot',
    judul: 'Bobot skor prioritas',
    ket: 'Menentukan posko mana yang direkomendasikan dikirim lebih dulu. Jumlah keempat bobot harus 100%.',
    berhasil: 'Bobot prioritas disimpan. Skor posko langsung dihitung ulang.',
    isian: [
      ['bobot_prioritas_kekurangan', 'Kekurangan kebutuhan', '%', 'Makin sedikit kebutuhan posko yang terpenuhi, makin tinggi skornya.'],
      ['bobot_prioritas_pengungsi', 'Jumlah pengungsi', '%', 'Dibandingkan dengan posko terbesar di bencana yang sama.'],
      ['bobot_prioritas_rentan', 'Kelompok rentan', '%', 'Porsi bayi dan lansia di posko.'],
      ['bobot_prioritas_menunggu', 'Lama menunggu', '%', 'Permintaan tertua yang belum selesai, dibandingkan batas tertunda.'],
    ],
  },
  {
    id: 'batas',
    judul: 'Batas waktu',
    ket: 'Lewat dari batas ini, data ditandai tertunda atau terlambat di dashboard.',
    berhasil: 'Batas waktu disimpan.',
    isian: [
      ['batas_persetujuan_permintaan_jam', 'Permintaan posko tertunda setelah', 'jam', 'Dihitung dari waktu pengajuan.'],
      ['batas_konfirmasi_distribusi_jam', 'Kiriman terlambat dikonfirmasi setelah', 'jam', 'Dihitung dari waktu barang dikirim.'],
      ['batas_pembaruan_pengungsi_jam', 'Data pengungsi perlu diperbarui setiap', 'jam', 'Petugas posko diingatkan bila lewat.'],
      ['batas_laporan_warga_per_hari', 'Laporan warga paling banyak', 'per hari', 'Untuk satu akun warga.'],
    ],
  },
  {
    id: 'ambang',
    judul: 'Status posko di peta',
    ket: 'Berdasarkan persentase kebutuhan posko yang sudah terpenuhi.',
    berhasil: 'Ambang status posko disimpan.',
    isian: [
      ['ambang_peta_posko_aman_persen', 'Aman bila terpenuhi minimal', '%', ''],
      ['ambang_peta_posko_menipis_persen', 'Menipis bila terpenuhi minimal', '%', 'Di bawah angka ini posko berstatus kritis.'],
    ],
  },
]

const baris = ref(null)
const galatMuat = ref('')
const isi = ref({})
const aksi = reactive(Object.fromEntries(GRUP.map((g) => [g.id, useAksi()])))

const keTampil = (k, v) => (k.startsWith('bobot_') ? Math.round(v * 100) : v)
const keSimpan = (k, v) => (k.startsWith('bobot_') ? Number((v / 100).toFixed(2)) : v)

async function muat() {
  try {
    const rows = await fetchPengaturan()
    baris.value = Object.fromEntries(rows.map((r) => [r.kunci_pengaturan, r]))
    isi.value = Object.fromEntries(rows.map((r) => [r.kunci_pengaturan, keTampil(r.kunci_pengaturan, r.nilai_pengaturan)]))
    galatMuat.value = ''
  } catch (err) {
    galatMuat.value = apiErrorMessage(err, 'Gagal memuat pengaturan.')
  }
}
onMounted(muat)

const batasIsian = (k) => {
  const r = baris.value?.[k]
  return k.startsWith('bobot_') ? { min: 0, max: 100 } : { min: r?.min, max: r?.max }
}
const diubah = (g) => g.isian.some(([k]) => isi.value[k] !== keTampil(k, baris.value?.[k]?.nilai_pengaturan))
const totalBobot = computed(() => GRUP[0].isian.reduce((s, [k]) => s + (Number(isi.value[k]) || 0), 0))

function masalah(g) {
  if (g.isian.some(([k]) => isi.value[k] === '' || !Number.isFinite(isi.value[k]))) return 'Semua isian wajib berupa angka.'
  if (g.id === 'bobot' && totalBobot.value !== 100) return `Jumlah bobot harus 100% (sekarang ${totalBobot.value}%).`
  if (g.id === 'ambang' && isi.value.ambang_peta_posko_menipis_persen >= isi.value.ambang_peta_posko_aman_persen) {
    return 'Ambang menipis harus lebih kecil dari ambang aman.'
  }
  return ''
}

function terakhir(g) {
  const rows = g.isian.map(([k]) => baris.value?.[k]).filter(Boolean)
  const r = rows.sort((a, b) => String(b.diperbarui_pada).localeCompare(String(a.diperbarui_pada)))[0]
  return r ? `Terakhir diubah ${r.diubah_oleh || '-'}, ${tanggal(r.diperbarui_pada)}` : ''
}

async function simpan(g) {
  const a = aksi[g.id]
  a.galat = masalah(g)
  if (a.galat) return
  const nilai = Object.fromEntries(g.isian.map(([k]) => [k, keSimpan(k, Number(isi.value[k]))]))
  if (!(await a.jalankan(() => simpanPengaturan(nilai)))) return
  pesan(g.berhasil)
  await muat()
  muatDashboard()
}

function kembalikan(g) {
  aksi[g.id].galat = ''
  for (const [k] of g.isian) isi.value[k] = keTampil(k, baris.value[k].nilai_pengaturan)
}
</script>

<template>
  <div class="adm-head">
    <div>
      <h1 class="adm-title">Pengaturan Sistem</h1>
      <p>
        Angka ini dipakai untuk skor prioritas, tanda terlambat, dan warna posko di peta. Ambang barang hampir kedaluwarsa
        diatur di <RouterLink to="/admin/peringatan">Peringatan Stok</RouterLink>.
      </p>
    </div>
  </div>

  <div v-if="galatMuat" class="adm-error" role="alert">{{ galatMuat }}</div>
  <p v-else-if="!baris" class="adm-empty">Memuat data…</p>

  <div v-else class="set-grid">
    <form v-for="g in GRUP" :key="g.id" class="adm-card set-card" novalidate @submit.prevent="simpan(g)">
      <header class="adm-cardhead">
        <h2 class="adm-sub">{{ g.judul }}</h2>
        <p class="adm-muted adm-small set-ket">{{ g.ket }}</p>
      </header>

      <div class="set-body">
        <div v-for="[k, label, unit, bantu] in g.isian" :key="k" class="set-row">
          <label :for="k">
            <b>{{ label }}</b>
            <span v-if="bantu" class="adm-muted adm-small">{{ bantu }}</span>
          </label>
          <div class="set-input">
            <input :id="k" v-model.number="isi[k]" type="number" step="1" class="adm-input" v-bind="batasIsian(k)" />
            <span class="adm-muted">{{ unit }}</span>
          </div>
        </div>

        <div v-if="g.id === 'bobot'" class="set-total" :class="{ salah: totalBobot !== 100 }">
          <div class="adm-meter"><i :class="{ kritis: totalBobot > 100, menipis: totalBobot < 100 }" :style="{ width: Math.min(100, totalBobot) + '%' }" /></div>
          <span>Total {{ totalBobot }}%</span>
        </div>

        <p v-if="g.id === 'ambang'" class="set-contoh">
          <StatusBadge status="aman" /> ≥ {{ isi.ambang_peta_posko_aman_persen }}%
          <StatusBadge status="menipis" /> ≥ {{ isi.ambang_peta_posko_menipis_persen }}%
          <StatusBadge status="kritis" /> di bawahnya
        </p>
      </div>

      <footer class="set-foot">
        <div v-if="aksi[g.id].galat" class="adm-error" role="alert">{{ aksi[g.id].galat }}</div>
        <div class="set-aksi">
          <span class="adm-muted adm-small">{{ terakhir(g) }}</span>
          <div class="adm-actions">
            <button v-if="diubah(g)" type="button" class="adm-btn" @click="kembalikan(g)">Batal</button>
            <button type="submit" class="adm-btn is-main" :disabled="aksi[g.id].sibuk || !diubah(g)">
              <Save :size="15" /> {{ aksi[g.id].sibuk ? 'Menyimpan…' : 'Simpan' }}
            </button>
          </div>
        </div>
      </footer>
    </form>
  </div>
</template>

<style scoped>
.adm-head a { color: inherit; font-weight: 600; }
.set-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr)); align-items: start; gap: 16px; }
.set-card { display: flex; flex-direction: column; }
.set-ket { margin: 4px 0 0; }
.set-body { display: grid; gap: 14px; padding: 18px 20px; }
.set-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.set-row label { display: grid; gap: 2px; font-size: 13px; }
.set-row b { font-weight: 600; }
.set-input { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
.set-input .adm-input { width: 96px; text-align: right; font-family: var(--mono); }
.set-input span { min-width: 52px; font-size: 12px; }
.set-total { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 12px; padding-top: 4px; font-family: var(--mono); font-size: 12.5px; font-weight: 600; }
.set-total.salah { color: #b3261a; }
.set-contoh { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin: 0; font-size: 12.5px; }
.set-contoh :deep(.badge) { margin-left: 6px; }
.set-contoh :deep(.badge):first-child { margin-left: 0; }
.set-foot { display: grid; gap: 10px; margin-top: auto; padding: 14px 20px; border-top: 1px solid rgba(16, 41, 26, 0.1); }
.set-aksi { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
@media (max-width: 480px) {
  .set-row { flex-direction: column; align-items: stretch; gap: 6px; }
}
</style>
