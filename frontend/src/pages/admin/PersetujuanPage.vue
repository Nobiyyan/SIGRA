<script setup>
import { ref, computed, onMounted } from 'vue'
import { Check, X } from 'lucide-vue-next'
import AppModal from '../../components/ui/AppModal.vue'
import StatusBadge from '../../components/ui/StatusBadge.vue'
import {
  fetchPersetujuan, setujuiPermintaan, tolakDonasi, tolakPermintaan, verifikasiDonasi,
} from '../../api/adminApi'
import { apiErrorMessage } from '../../api/sigraApi'
import { angka, sisaHari, tanggal, teksSisaHari, useAdmin, useAksi } from './useAdmin'

const { muatDashboard, pesan } = useAdmin()
const { sibuk, galat, jalankan } = useAksi()

const data = ref(null)
const galatMuat = ref('')
const tab = ref('permintaan')

// Modal: { jenis: 'setujui' | 'tolak-permintaan' | 'verifikasi' | 'tolak-donasi', item, alasan, posko, catatan }
const modal = ref(null)

async function muat() {
  try {
    data.value = await fetchPersetujuan()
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

  <template v-else>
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
</style>
