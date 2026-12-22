<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { ArrowDown, ArrowUp, Check, RotateCcw, Save, X } from 'lucide-vue-next'
import AppModal from '../../components/ui/AppModal.vue'
import StatusBadge from '../../components/ui/StatusBadge.vue'
import {
  fetchPersetujuan, fetchPrioritas, setujuiPermintaan, simpanPrioritas, tolakDonasi, tolakPermintaan, verifikasiDonasi,
} from '../../api/adminApi'
import { apiErrorMessage } from '../../api/sigraApi'
import { angka, sisaHari, tanggal, teksSisaHari, useAdmin, useAksi } from './useAdmin'

const { muatDashboard, pesan } = useAdmin()
const { sibuk, galat, jalankan } = useAksi()

const data = ref(null)
const prioritasData = ref(null)
const galatMuat = ref('')
const tab = ref('permintaan')

// State form penetapan urutan prioritas wilayah (BR-39 & BR-40)
const selectedBencana = ref('')
const urutanDraft = ref([])
const alasanMenyimpang = ref('')
const galatPrioritas = ref('')
const sibukPrioritas = ref(false)

// Modal: { jenis: 'setujui' | 'tolak-permintaan' | 'verifikasi' | 'tolak-donasi', item, alasan, posko, catatan }
const modal = ref(null)

function muatDraftPrioritas() {
  if (!prioritasData.value || !selectedBencana.value) {
    urutanDraft.value = []
    return
  }
  const list = prioritasData.value.posko
    .filter((p) => p.id_bencana === selectedBencana.value)
    .map((p) => ({ ...p }))
  // Urutkan sesuai penetapan admin terakhir jika ada, kalau belum ikut urutan rekomendasi sistem
  list.sort((a, b) => {
    const rankA = a.urutan_prioritas_admin ?? a.urutan_sistem
    const rankB = b.urutan_prioritas_admin ?? b.urutan_sistem
    return rankA - rankB || a.urutan_sistem - b.urutan_sistem
  })
  urutanDraft.value = list
  alasanMenyimpang.value = ''
  galatPrioritas.value = ''
}

watch(selectedBencana, muatDraftPrioritas)

const menyimpangDariSistem = computed(() =>
  urutanDraft.value.some((p, idx) => p.urutan_sistem !== idx + 1)
)

function geserUrutan(idx, arah) {
  const target = idx + arah
  if (target < 0 || target >= urutanDraft.value.length) return
  const copy = [...urutanDraft.value]
  ;[copy[idx], copy[target]] = [copy[target], copy[idx]]
  urutanDraft.value = copy
}

function ikutiRekomendasiSistem() {
  urutanDraft.value = [...urutanDraft.value].sort((a, b) => a.urutan_sistem - b.urutan_sistem)
  alasanMenyimpang.value = ''
  galatPrioritas.value = ''
}

async function kirimPrioritas() {
  galatPrioritas.value = ''
  if (!selectedBencana.value || !urutanDraft.value.length) return
  if (menyimpangDariSistem.value && alasanMenyimpang.value.trim().length < 5) {
    galatPrioritas.value = 'Alasan wajib diisi minimal 5 karakter karena urutan berbeda dari rekomendasi sistem.'
    return
  }
  sibukPrioritas.value = true
  try {
    await simpanPrioritas({
      id_bencana: selectedBencana.value,
      urutan: urutanDraft.value.map((p, idx) => ({
        id_posko: p.id_posko,
        urutan_prioritas_admin: idx + 1,
      })),
      alasan_menyimpang: menyimpangDariSistem.value ? alasanMenyimpang.value.trim() : null,
    })
    pesan('Urutan prioritas wilayah berhasil disimpan. Petugas gudang sudah diberi tahu.')
    await muat()
    muatDashboard()
  } catch (err) {
    galatPrioritas.value = apiErrorMessage(err, 'Gagal menyimpan urutan prioritas.')
  } finally {
    sibukPrioritas.value = false
  }
}

async function muat() {
  try {
    const [persetujuanRes, prioritasRes] = await Promise.all([
      fetchPersetujuan(),
      fetchPrioritas(),
    ])
    data.value = persetujuanRes
    prioritasData.value = prioritasRes
    if (!selectedBencana.value && prioritasRes.bencana.length) {
      selectedBencana.value = prioritasRes.bencana[0].id_bencana
    } else {
      muatDraftPrioritas()
    }
    galatMuat.value = ''
  } catch (err) {
    galatMuat.value = apiErrorMessage(err, 'Gagal memuat daftar persetujuan.')
  }
}
onMounted(muat)

function buka(jenis, item) {
  galat.value = ''
  modal.value = { jenis, item, alasan: '', posko: item.id_posko_preferensi || '', catatan: '' }
}

const TEKS = {
  setujui: { judul: 'Setujui permintaan', tombol: 'Setujui', kelas: 'is-ok' },
  'tolak-permintaan': { judul: 'Tolak permintaan', tombol: 'Tolak permintaan', kelas: 'is-danger' },
  verifikasi: { judul: 'Verifikasi donasi', tombol: 'Verifikasi', kelas: 'is-ok' },
  'tolak-donasi': { judul: 'Tolak donasi', tombol: 'Tolak donasi', kelas: 'is-danger' },
}

const poskoPilihan = computed(() =>
  (data.value?.posko || []).filter((p) => p.id_bencana === modal.value?.item.id_bencana)
)
const dialihkan = computed(
  () => Boolean(modal.value?.item.id_posko_preferensi) && modal.value.posko !== modal.value.item.id_posko_preferensi
)

async function kirim() {
  const { jenis, item, alasan, posko, catatan } = modal.value
  const berhasil = await jalankan(async () => {
    if (jenis === 'setujui') await setujuiPermintaan(item.id_permintaan)
    else if (jenis === 'tolak-permintaan') await tolakPermintaan(item.id_permintaan, alasan)
    else if (jenis === 'verifikasi') {
      await verifikasiDonasi(item.kode_donasi, {
        id_posko_alokasi: posko || null,
        catatan_pengalihan: dialihkan.value ? catatan : null,
      })
    } else await tolakDonasi(item.kode_donasi, alasan)
  })
  if (!berhasil) return
  modal.value = null
  pesan(
    {
      setujui: `${item.id_permintaan} disetujui. Petugas gudang sudah diberi tahu.`,
      'tolak-permintaan': `${item.id_permintaan} ditolak.`,
      verifikasi: `${item.kode_donasi} diverifikasi. Gudang bisa menerima barangnya.`,
      'tolak-donasi': `${item.kode_donasi} ditolak.`,
    }[jenis]
  )
  muat()
  muatDashboard()
}

const kurangMasaSimpan = (tgl) => tgl && sisaHari(tgl) <= 30
</script>

<template>
  <div class="adm-head">
    <div>
      <h1 class="adm-title">Persetujuan Permintaan &amp; Donasi</h1>
      <p>Periksa permintaan posko dan donasi warga sebelum diproses gudang.</p>
    </div>
    <div class="adm-seg">
      <button type="button" :aria-pressed="tab === 'permintaan'" @click="tab = 'permintaan'">
        Permintaan posko ({{ data?.permintaan.length ?? 0 }})
      </button>
      <button type="button" :aria-pressed="tab === 'donasi'" @click="tab = 'donasi'">
        Donasi ({{ data?.donasi.length ?? 0 }})
      </button>
      <button type="button" :aria-pressed="tab === 'prioritas'" @click="tab = 'prioritas'">
        Prioritas Wilayah ({{ prioritasData?.posko.length ?? 0 }})
      </button>
    </div>
  </div>

  <div v-if="galatMuat" class="adm-error" role="alert">{{ galatMuat }}</div>
  <p v-else-if="!data" class="adm-empty">Memuat data…</p>

  <template v-else-if="tab === 'permintaan'">
    <section class="adm-stack">
      <article v-for="r in data.permintaan" :key="r.id_permintaan" class="adm-row">
        <div>
          <h2>{{ angka(r.jumlah_diminta) }} {{ r.nama_satuan }} {{ r.nama_komoditas }}</h2>
          <p>{{ r.nama_posko }} <StatusBadge :status="r.status_posko" /></p>
          <p class="adm-muted">{{ r.id_permintaan }}, diajukan {{ r.nama_pengaju }} pada {{ tanggal(r.tgl_pengajuan) }}</p>
        </div>
        <dl>
          <div><dt>Pengungsi</dt><dd>{{ angka(r.total_pengungsi) }}</dd></div>
          <div><dt>Terpenuhi</dt><dd>{{ r.persen_terpenuhi }}%</dd></div>
          <div>
            <dt>Stok tersedia</dt>
            <dd :class="{ 'adm-red': r.stok_tersedia < r.jumlah_diminta }">{{ angka(r.stok_tersedia) }} {{ r.nama_satuan }}</dd>
          </div>
        </dl>
        <div class="adm-actions">
          <button type="button" class="adm-btn is-danger" @click="buka('tolak-permintaan', r)"><X :size="16" /> Tolak</button>
          <button type="button" class="adm-btn is-ok" @click="buka('setujui', r)"><Check :size="16" /> Setujui</button>
        </div>
      </article>
      <p v-if="!data.permintaan.length" class="adm-empty">Tidak ada permintaan yang menunggu.</p>
    </section>

    <section class="adm-card">
      <h2 class="adm-sub adm-cardhead">Keputusan terakhir</h2>
      <div class="adm-tablewrap">
        <table class="adm-table">
          <thead><tr><th>Permintaan</th><th>Posko</th><th class="num">Diminta</th><th class="num">Diterima baik</th><th>Diputuskan</th><th>Status</th></tr></thead>
          <tbody>
            <tr v-for="r in data.riwayat_permintaan" :key="r.id_permintaan">
              <td>{{ r.nama_komoditas }}<br /><span class="adm-muted adm-small">{{ r.id_permintaan }}</span></td>
              <td>{{ r.nama_posko }}</td>
              <td class="num">{{ angka(r.jumlah_diminta) }} {{ r.nama_satuan }}</td>
              <td class="num">{{ angka(r.total_diterima_baik) }}</td>
              <td>{{ r.nama_verifikator }}<br /><span class="adm-muted adm-small">{{ tanggal(r.tgl_keputusan) }}</span></td>
              <td><StatusBadge :status="r.status" /><p v-if="r.alasan_tolak" class="adm-muted adm-small alasan">{{ r.alasan_tolak }}</p></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </template>

  <template v-else-if="tab === 'donasi'">
    <section class="adm-stack">
      <article v-for="d in data.donasi" :key="d.kode_donasi" class="adm-row">
        <div>
          <h2>{{ angka(d.jumlah) }} {{ d.nama_satuan }} {{ d.nama_komoditas }}</h2>
          <p>Dari {{ d.nama_donatur }}<template v-if="d.is_anonim"> (tampil anonim ke publik)</template></p>
          <p class="adm-muted">{{ d.kode_donasi }}, {{ d.nama_bencana }}, diajukan {{ tanggal(d.tgl_pengajuan) }}</p>
        </div>
        <dl>
          <div><dt>Tujuan pilihan</dt><dd>{{ d.nama_posko_preferensi || 'Umum' }}</dd></div>
          <div><dt>Diantar</dt><dd>{{ tanggal(d.jadwal_antar) }}</dd></div>
          <div>
            <dt>Kedaluwarsa</dt>
            <dd :class="{ 'adm-red': kurangMasaSimpan(d.perkiraan_kedaluwarsa) }">
              {{ d.perkiraan_kedaluwarsa ? tanggal(d.perkiraan_kedaluwarsa) : 'Tidak ada' }}
            </dd>
          </div>
        </dl>
        <div class="adm-actions">
          <button type="button" class="adm-btn is-danger" @click="buka('tolak-donasi', d)"><X :size="16" /> Tolak</button>
          <button type="button" class="adm-btn is-ok" @click="buka('verifikasi', d)"><Check :size="16" /> Verifikasi</button>
        </div>
      </article>
      <p v-if="!data.donasi.length" class="adm-empty">Tidak ada donasi yang menunggu.</p>
    </section>

    <section class="adm-card">
      <h2 class="adm-sub adm-cardhead">Keputusan terakhir</h2>
      <div class="adm-tablewrap">
        <table class="adm-table">
          <thead><tr><th>Donasi</th><th class="num">Jumlah</th><th>Tujuan</th><th>Diputuskan</th><th>Status</th></tr></thead>
          <tbody>
            <tr v-for="d in data.riwayat_donasi" :key="d.kode_donasi">
              <td>{{ d.nama_komoditas }}<br /><span class="adm-muted adm-small">{{ d.kode_donasi }}</span></td>
              <td class="num">{{ angka(d.jumlah) }} {{ d.nama_satuan }}</td>
              <td>{{ d.posko_tujuan }}</td>
              <td>{{ d.nama_verifikator || '-' }}<br /><span class="adm-muted adm-small">{{ tanggal(d.tgl_verifikasi) }}</span></td>
              <td><StatusBadge :status="d.status" /><p v-if="d.alasan_verifikasi_tolak" class="adm-muted adm-small alasan">{{ d.alasan_verifikasi_tolak }}</p></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </template>

  <template v-else>
    <section class="adm-card pri-card">
      <div class="pri-top">
        <div>
          <h2 class="adm-sub">Penetapan Urutan Prioritas Pengiriman</h2>
          <p class="adm-muted adm-small">
            Atur urutan posko yang harus dikirim lebih dulu oleh Petugas Gudang berdasarkan skor prioritas wilayah.
          </p>
        </div>
        <div class="pri-controls">
          <select v-model="selectedBencana" class="adm-input pri-select" aria-label="Pilih bencana">
            <option v-for="b in prioritasData?.bencana || []" :key="b.id_bencana" :value="b.id_bencana">
              {{ b.nama_bencana }} ({{ b.status }})
            </option>
          </select>
          <button type="button" class="adm-btn" :disabled="!urutanDraft.length" @click="ikutiRekomendasiSistem">
            <RotateCcw :size="15" /> Ikuti Rekomendasi Sistem
          </button>
        </div>
      </div>

      <div v-if="galatPrioritas" class="adm-error" role="alert" style="margin-top: 12px">{{ galatPrioritas }}</div>

      <form v-if="urutanDraft.length" class="pri-form" @submit.prevent="kirimPrioritas">
        <div class="adm-tablewrap">
          <table class="adm-table">
            <thead>
              <tr>
                <th>Urutan Kirim</th>
                <th>Posko</th>
                <th>Status</th>
                <th class="num">Skor Sistem</th>
                <th class="num">Rekomendasi</th>
                <th class="num">Pengungsi</th>
                <th class="num">Terpenuhi</th>
                <th>Geser</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(p, idx) in urutanDraft" :key="p.id_posko">
                <td>
                  <span class="pri-rank" :class="{ 'is-top': idx === 0 }">#{{ idx + 1 }}</span>
                </td>
                <td>
                  <strong>{{ p.nama_posko }}</strong>
                  <div class="adm-muted adm-small">
                    {{ p.id_posko }}
                    <template v-if="p.urutan_prioritas_admin"> · Tersimpan: #{{ p.urutan_prioritas_admin }}</template>
                  </div>
                </td>
                <td><StatusBadge :status="p.status_posko" /></td>
                <td class="num"><strong>{{ p.skor_prioritas }}</strong> / 100</td>
                <td class="num">
                  <span class="adm-muted">#{{ p.urutan_sistem }}</span>
                  <span v-if="p.urutan_sistem !== idx + 1" class="pri-diff">diubah</span>
                </td>
                <td class="num">{{ angka(p.total_pengungsi) }}</td>
                <td class="num">{{ p.persen_terpenuhi }}%</td>
                <td>
                  <div class="pri-move">
                    <button
                      type="button"
                      class="adm-btn pri-icon"
                      :disabled="idx === 0"
                      title="Naikkan prioritas"
                      @click="geserUrutan(idx, -1)"
                    >
                      <ArrowUp :size="14" />
                    </button>
                    <button
                      type="button"
                      class="adm-btn pri-icon"
                      :disabled="idx === urutanDraft.length - 1"
                      title="Turunkan prioritas"
                      @click="geserUrutan(idx, 1)"
                    >
                      <ArrowDown :size="14" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="menyimpangDariSistem" class="pri-override">
          <p class="awas">
            Urutan yang dipilih berbeda dari rekomendasi skor sistem. Wajib cantumkan alasan penetapan agar tercatat di riwayat audit.
          </p>
          <label class="adm-label" for="alasan-prioritas">Alasan mengubah urutan dari rekomendasi sistem</label>
          <textarea
            id="alasan-prioritas"
            v-model="alasanMenyimpang"
            class="adm-input"
            rows="2"
            placeholder="Contoh: Akses jalan menuju posko tersebut terputus jika hujan malam ini sehingga harus didahulukan"
          />
        </div>

        <div class="pri-submit">
          <span class="adm-muted adm-small">
            {{ menyimpangDariSistem ? 'Mode: Override manual oleh Admin' : 'Mode: Sesuai rekomendasi skor sistem' }}
          </span>
          <button type="submit" class="adm-btn is-ok" :disabled="sibukPrioritas">
            <Save :size="15" /> {{ sibukPrioritas ? 'Menyimpan…' : 'Simpan Urutan Prioritas' }}
          </button>
        </div>
      </form>
      <p v-else class="adm-empty">Belum ada posko aktif untuk bencana yang dipilih.</p>
    </section>

    <section class="adm-card">
      <h2 class="adm-sub adm-cardhead">Riwayat penetapan prioritas</h2>
      <div class="adm-tablewrap">
        <table class="adm-table">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Bencana</th>
              <th>Posko</th>
              <th class="num">Urutan Admin</th>
              <th>Keterangan</th>
              <th>Admin</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in prioritasData?.riwayat || []" :key="r.id_prioritas">
              <td>{{ tanggal(r.tgl_penetapan) }}</td>
              <td>{{ r.nama_bencana }}</td>
              <td>{{ r.nama_posko }}</td>
              <td class="num"><strong>#{{ r.urutan_prioritas_admin }}</strong></td>
              <td>
                <span v-if="r.is_menyimpang_sistem" class="pri-diff">Override</span>
                <span v-else class="adm-muted">Sesuai sistem</span>
                <p v-if="r.alasan_menyimpang" class="adm-muted adm-small alasan">{{ r.alasan_menyimpang }}</p>
              </td>
              <td>{{ r.nama_admin }}</td>
            </tr>
            <tr v-if="!(prioritasData?.riwayat || []).length">
              <td colspan="6" class="adm-empty">Belum ada riwayat penetapan prioritas.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </template>

  <AppModal
    v-if="modal" :title="TEKS[modal.jenis].judul" :submit-label="TEKS[modal.jenis].tombol" :submit-class="TEKS[modal.jenis].kelas"
    :busy="sibuk" :error="galat" @close="modal = null" @submit="kirim"
  >
    <div class="adm-form">
      <p v-if="modal.item.id_permintaan">
        {{ angka(modal.item.jumlah_diminta) }} {{ modal.item.nama_satuan }} {{ modal.item.nama_komoditas }} untuk {{ modal.item.nama_posko }}.
      </p>
      <p v-else>{{ angka(modal.item.jumlah) }} {{ modal.item.nama_satuan }} {{ modal.item.nama_komoditas }} dari {{ modal.item.nama_donatur }}.</p>

      <p v-if="modal.jenis === 'setujui' && modal.item.stok_tersedia < modal.item.jumlah_diminta" class="awas">
        Stok di semua gudang hanya {{ angka(modal.item.stok_tersedia) }} {{ modal.item.nama_satuan }}, jadi bantuan akan dikirim sebagian.
      </p>

      <template v-if="modal.jenis === 'verifikasi'">
        <p v-if="kurangMasaSimpan(modal.item.perkiraan_kedaluwarsa)" class="awas">
          Kedaluwarsa {{ teksSisaHari(sisaHari(modal.item.perkiraan_kedaluwarsa)).toLowerCase() }}. Barang dengan sisa masa simpan 30 hari atau kurang sebaiknya ditolak.
        </p>
        <div>
          <label class="adm-label" for="posko">Posko tujuan</label>
          <select id="posko" v-model="modal.posko" class="adm-input">
            <option value="" :disabled="Boolean(modal.item.id_posko_preferensi)">Umum, ditentukan saat pengiriman</option>
            <option v-for="p in poskoPilihan" :key="p.id_posko" :value="p.id_posko">
              {{ p.nama_posko }} ({{ p.persen_terpenuhi }}% terpenuhi)
            </option>
          </select>
        </div>
        <div v-if="dialihkan">
          <label class="adm-label" for="catatan">Alasan dialihkan</label>
          <textarea id="catatan" v-model="modal.catatan" class="adm-input" placeholder="Contoh: posko ini lebih kritis" />
        </div>
      </template>

      <div v-if="modal.jenis.startsWith('tolak')">
        <label class="adm-label" for="alasan">Alasan penolakan</label>
        <textarea id="alasan" v-model="modal.alasan" class="adm-input" placeholder="Akan dibaca oleh pengaju" />
      </div>
    </div>
  </AppModal>
</template>

<style scoped>
.alasan { max-width: 260px; margin: 4px 0 0; }
.awas { padding: 10px 12px; border-radius: 8px; background: #fdf0d9; color: #7a4204; }
.pri-card { padding: 18px 20px; }
.pri-top { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
.pri-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.pri-select { min-width: 220px; }
.pri-form { display: flex; flex-direction: column; gap: 14px; }
.pri-rank { display: inline-flex; align-items: center; justify-content: center; min-width: 34px; height: 26px; padding: 0 8px; border-radius: 6px; background: #e7ebe8; color: #10291a; font-weight: 600; font-size: 12px; }
.pri-rank.is-top { background: #c6f35c; color: #10291a; }
.pri-diff { display: inline-block; margin-left: 6px; padding: 2px 6px; border-radius: 4px; background: #fdf0d9; color: #7a4204; font-size: 11px; font-weight: 500; }
.pri-move { display: inline-flex; gap: 4px; }
.pri-icon { padding: 4px 7px; }
.pri-override { display: flex; flex-direction: column; gap: 8px; padding-top: 6px; }
.pri-submit { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding-top: 6px; border-top: 1px solid rgba(16, 41, 26, 0.1); }
</style>
