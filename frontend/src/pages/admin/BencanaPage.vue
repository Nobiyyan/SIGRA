<script setup>
import { ref, onMounted } from 'vue'
import { Pencil, Plus } from 'lucide-vue-next'
import AppModal from '../../components/ui/AppModal.vue'
import StatusBadge from '../../components/ui/StatusBadge.vue'
import { fetchMaster, simpanMaster } from '../../api/adminApi'
import { apiErrorMessage } from '../../api/sigraApi'
import { angka, tanggal, useAdmin, useAksi } from './useAdmin'

const { pesan } = useAdmin()
const { sibuk, galat, jalankan } = useAksi()

const bencana = ref(null)
const galatMuat = ref('')
const form = ref(null)

async function muat() {
  try {
    bencana.value = await fetchMaster('bencana')
    galatMuat.value = ''
  } catch (err) {
    galatMuat.value = apiErrorMessage(err, 'Gagal memuat data bencana.')
  }
}
onMounted(muat)

const hariIni = () => new Date().toLocaleDateString('sv-SE') // YYYY-MM-DD waktu lokal

function buka(b = null) {
  galat.value = ''
  form.value = {
    kode: b?.id_bencana || null,
    nama_bencana: b?.nama_bencana || '',
    jenis_bencana: b?.jenis_bencana || '',
    lokasi: b?.lokasi || '',
    tgl_mulai: b?.tgl_mulai || hariIni(),
    status: b?.status || 'aktif',
  }
}

async function simpan() {
  const { kode, ...payload } = form.value
  if (!(await jalankan(() => simpanMaster('bencana', kode, payload)))) return
  form.value = null
  pesan(`${payload.nama_bencana} ${kode ? 'diperbarui' : 'ditambahkan'}.`)
  muat()
}
</script>

<template>
  <div class="adm-head">
    <div>
      <h1 class="adm-title">Data Bencana</h1>
      <p>Posko hanya bisa dibuat untuk bencana yang masih ditangani.</p>
    </div>
    <button type="button" class="adm-btn is-main" @click="buka()"><Plus :size="16" /> Tambah bencana</button>
  </div>

  <div v-if="galatMuat" class="adm-error" role="alert">{{ galatMuat }}</div>
  <p v-else-if="!bencana" class="adm-empty">Memuat data…</p>

  <section v-else class="adm-card adm-tablewrap">
    <table class="adm-table">
      <thead>
        <tr>
          <th>Bencana</th><th>Mulai</th><th class="num">Posko aktif</th><th class="num">Pengungsi</th>
          <th class="num">Permintaan</th><th class="num">Donasi</th><th>Status</th><th />
        </tr>
      </thead>
      <tbody>
        <tr v-for="b in bencana" :key="b.id_bencana" :class="{ off: b.status === 'selesai' }">
          <td><b>{{ b.nama_bencana }}</b><br /><span class="adm-muted kecil">{{ b.jenis_bencana }}, {{ b.lokasi }}</span></td>
          <td class="rapat">{{ tanggal(b.tgl_mulai) }}</td>
          <td class="num">{{ b.jumlah_posko }}</td>
          <td class="num">{{ angka(b.total_pengungsi) }}</td>
          <td class="num">{{ b.jumlah_permintaan }}</td>
          <td class="num">{{ b.jumlah_donasi }}</td>
          <td><StatusBadge :status="b.status" /></td>
          <td class="rapat"><button type="button" class="adm-btn" @click="buka(b)"><Pencil :size="15" /> Ubah</button></td>
        </tr>
      </tbody>
    </table>
  </section>

  <AppModal v-if="form" :title="form.kode ? 'Ubah bencana' : 'Tambah bencana'" :busy="sibuk" :error="galat" @close="form = null" @submit="simpan">
    <div class="form">
      <div>
        <label class="adm-label" for="nama">Nama bencana</label>
        <input id="nama" v-model.trim="form.nama_bencana" class="adm-input" maxlength="150" placeholder="Contoh: Banjir Sungai Kelay" autofocus />
      </div>
      <div class="dua">
        <div>
          <label class="adm-label" for="jenis">Jenis</label>
          <input id="jenis" v-model.trim="form.jenis_bencana" class="adm-input" maxlength="50" list="jenis-bencana" />
          <datalist id="jenis-bencana"><option>Banjir</option><option>Longsor</option><option>Karhutla</option><option>Gempa</option><option>Angin Kencang</option></datalist>
        </div>
        <div>
          <label class="adm-label" for="mulai">Tanggal mulai</label>
          <input id="mulai" v-model="form.tgl_mulai" type="date" class="adm-input" />
        </div>
      </div>
      <div>
        <label class="adm-label" for="lokasi">Lokasi</label>
        <input id="lokasi" v-model.trim="form.lokasi" class="adm-input" maxlength="200" placeholder="Kabupaten/kota dan provinsi" />
      </div>
      <div>
        <label class="adm-label" for="status">Status penanganan</label>
        <select id="status" v-model="form.status" class="adm-input">
          <option value="aktif">Aktif</option>
          <option value="tanggap darurat">Tanggap darurat</option>
          <option value="pemulihan">Pemulihan</option>
          <option value="selesai">Selesai</option>
        </select>
        <p v-if="form.status === 'selesai'" class="adm-muted kecil catatan">Posko tidak bisa mengajukan permintaan baru untuk bencana yang sudah selesai.</p>
      </div>
    </div>
  </AppModal>
</template>

<style scoped>
b { font-weight: 600; }
.kecil { font-size: 11.5px; }
.rapat { white-space: nowrap; }
.form { display: grid; gap: 14px; }
.dua { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.catatan { margin: 6px 0 0; }
</style>
