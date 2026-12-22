<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { Pencil, Plus, Power } from 'lucide-vue-next'
import AppModal from '../../components/ui/AppModal.vue'
import LocationPicker from '../../components/admin/LocationPicker.vue'
import KolomUrut from '../../components/ui/KolomUrut.vue'
import StatusBadge from '../../components/ui/StatusBadge.vue'
import { fetchMaster, setStatusMaster, simpanMaster } from '../../api/adminApi'
import { apiErrorMessage } from '../../api/sigraApi'
import { angka, cocok, useAdmin, useAksi, useUrut } from './useAdmin'

const { muatDashboard, pesan } = useAdmin()
const { sibuk, galat, jalankan } = useAksi()

const jenis = ref('gudang')
const gudang = ref([])
const posko = ref([])
const bencana = ref([])
const galatMuat = ref('')
const siap = ref(false)
const form = ref(null)
const konfirmasi = ref(null)

async function muat() {
  try {
    ;[gudang.value, posko.value, bencana.value] = await Promise.all([
      fetchMaster('gudang'), fetchMaster('posko'), fetchMaster('bencana'),
    ])
    galatMuat.value = ''
    siap.value = true
  } catch (err) {
    galatMuat.value = apiErrorMessage(err, 'Gagal memuat data lokasi.')
  }
}
onMounted(muat)

// Pencarian, saringan, dan urutan tabel
const cari = ref('')
const status = ref('')
const saringBencana = ref('')
watch(jenis, () => {
  cari.value = ''
  status.value = ''
  saringBencana.value = ''
})
const lolosStatus = (x) => !status.value || (status.value === 'aktif') === Boolean(x.is_aktif)
const gudangTampil = computed(() =>
  gudang.value.filter((g) => lolosStatus(g) && cocok(cari.value, g.nama_gudang, g.id_gudang, g.alamat))
)
const poskoTampil = computed(() =>
  posko.value.filter(
    (p) =>
      lolosStatus(p) &&
      (!saringBencana.value || p.id_bencana === saringBencana.value) &&
      cocok(cari.value, p.nama_posko, p.id_posko, p.alamat, p.nama_bencana)
  )
)
const urutGudang = useUrut(gudangTampil)
const urutPosko = useUrut(poskoTampil)
const bencanaPosko = computed(() => bencana.value.filter((b) => posko.value.some((p) => p.id_bencana === b.id_bencana)))

const semuaTitik = computed(() => [
  ...gudang.value.filter((g) => g.is_aktif).map((g) => ({ ...g, id: g.id_gudang, nama: g.nama_gudang, jenis: 'gudang' })),
  ...posko.value.filter((p) => p.is_aktif).map((p) => ({ ...p, id: p.id_posko, nama: p.nama_posko, jenis: 'posko' })),
])
const titikLain = computed(() => semuaTitik.value.filter((t) => t.id !== form.value?.kode))
// Posko hanya bisa dibuat untuk bencana yang masih ditangani; yang sedang dipakai tetap ditampilkan saat edit.
const pilihanBencana = computed(() =>
  bencana.value.filter((b) => b.status !== 'selesai' || b.id_bencana === form.value?.id_bencana)
)

function buka(item = null) {
  galat.value = ''
  const g = jenis.value === 'gudang'
  form.value = {
    jenis: jenis.value,
    kode: item ? (g ? item.id_gudang : item.id_posko) : null,
    nama: (g ? item?.nama_gudang : item?.nama_posko) || '',
    alamat: item?.alamat || '',
    latitude: item?.latitude ?? '',
    longitude: item?.longitude ?? '',
    kapasitas: (g ? item?.kapasitas_unit : item?.kapasitas_pengungsi) || '',
    id_bencana: item?.id_bencana || '',
  }
}

// Pesan "tentukan titik" tidak relevan lagi begitu titiknya dipilih.
watch(() => [form.value?.latitude, form.value?.longitude], () => (galat.value = ''))

async function simpan() {
  const f = form.value
  if (f.latitude === '' || f.longitude === '') {
    galat.value = 'Klik peta untuk menentukan titik lokasi.'
    return
  }
  const umum = { alamat: f.alamat, latitude: Number(f.latitude), longitude: Number(f.longitude) }
  const payload =
    f.jenis === 'gudang'
      ? { ...umum, nama_gudang: f.nama, kapasitas_unit: f.kapasitas }
      : { ...umum, nama_posko: f.nama, kapasitas_pengungsi: f.kapasitas, id_bencana: f.id_bencana }
  if (!(await jalankan(() => simpanMaster(f.jenis, f.kode, payload)))) return
  form.value = null
  pesan(f.kode ? `${f.nama} diperbarui.` : `${f.nama} ditambahkan dan sudah tampil di peta.`)
  muat()
  muatDashboard()
}

function mintaStatus(item) {
  galat.value = ''
  konfirmasi.value = {
    jenis: jenis.value,
    kode: item.id_gudang || item.id_posko,
    nama: item.nama_gudang || item.nama_posko,
    aktifkan: !item.is_aktif,
    petugas: item.jumlah_petugas,
  }
}

async function ubahStatus() {
  const k = konfirmasi.value
  if (!(await jalankan(() => setStatusMaster(k.jenis, k.kode, k.aktifkan)))) return
  konfirmasi.value = null
  pesan(`${k.nama} ${k.aktifkan ? 'diaktifkan' : 'dinonaktifkan'}.`)
  muat()
  muatDashboard()
}

const label = computed(() => (jenis.value === 'gudang' ? 'gudang' : 'posko'))
</script>

<template>
  <div class="adm-head">
    <div>
      <h1 class="adm-title">Gudang &amp; Posko</h1>
      <p>Lokasi yang aktif otomatis tampil di peta.</p>
    </div>
    <div class="kanan">
      <div class="adm-seg">
        <button type="button" :aria-pressed="jenis === 'gudang'" @click="jenis = 'gudang'">Gudang ({{ gudang.length }})</button>
        <button type="button" :aria-pressed="jenis === 'posko'" @click="jenis = 'posko'">Posko ({{ posko.length }})</button>
      </div>
      <button type="button" class="adm-btn is-main" :disabled="!siap" @click="buka()"><Plus :size="16" /> Tambah {{ label }}</button>
    </div>
  </div>

  <div class="adm-saring">
    <input v-model="cari" type="search" class="adm-input" :placeholder="`Cari nama, kode, atau alamat ${label}`" :aria-label="`Cari ${label}`" />
    <select v-model="status" class="adm-input" aria-label="Saring status">
      <option value="">Semua status</option>
      <option value="aktif">{{ jenis === 'gudang' ? 'Beroperasi' : 'Aktif' }}</option>
      <option value="nonaktif">Nonaktif</option>
    </select>
    <select v-if="jenis === 'posko'" v-model="saringBencana" class="adm-input" aria-label="Saring bencana">
      <option value="">Semua bencana</option>
      <option v-for="b in bencanaPosko" :key="b.id_bencana" :value="b.id_bencana">{{ b.nama_bencana }}</option>
    </select>
  </div>

  <div v-if="galatMuat" class="adm-error" role="alert">{{ galatMuat }}</div>
  <p v-else-if="!siap" class="adm-empty">Memuat data…</p>

  <section v-else class="adm-card adm-tablewrap">
    <table v-if="jenis === 'gudang'" class="adm-table">
      <thead>
        <tr>
          <KolomUrut label="Gudang" kolom="nama_gudang" :urut="urutGudang" />
          <KolomUrut label="Kapasitas terpakai" kolom="persen_terpakai" :urut="urutGudang" />
          <KolomUrut label="Petugas" kolom="jumlah_petugas" :urut="urutGudang" num />
          <KolomUrut label="Status" kolom="is_aktif" :urut="urutGudang" />
          <th />
        </tr>
      </thead>
      <tbody>
        <tr v-for="g in urutGudang.hasil.value" :key="g.id_gudang" :class="{ off: !g.is_aktif }">
          <td><b>{{ g.nama_gudang }}</b><br /><span class="adm-muted kecil">{{ g.id_gudang }}, {{ g.alamat }}</span></td>
          <td>
            <div class="isi-gudang">
              <div class="adm-meter"><i :class="{ kritis: g.persen_terpakai > 90 }" :style="{ width: Math.min(100, g.persen_terpakai) + '%' }" /></div>
              <span class="kecil">{{ angka(g.total_stok) }} dari {{ angka(g.kapasitas_unit) }} unit</span>
            </div>
          </td>
          <td class="num">{{ g.jumlah_petugas }}</td>
          <td><StatusBadge :status="g.is_aktif ? 'Beroperasi' : 'Nonaktif'" /></td>
          <td class="aksi">
            <button type="button" class="adm-btn" @click="buka(g)"><Pencil :size="15" /> Ubah</button>
            <button type="button" class="adm-btn" :class="{ 'is-danger': g.is_aktif }" @click="mintaStatus(g)"><Power :size="15" /> {{ g.is_aktif ? 'Nonaktifkan' : 'Aktifkan' }}</button>
          </td>
        </tr>
      </tbody>
    </table>

    <table v-else class="adm-table">
      <thead>
        <tr>
          <KolomUrut label="Posko" kolom="nama_posko" :urut="urutPosko" />
          <KolomUrut label="Bencana" kolom="nama_bencana" :urut="urutPosko" />
          <KolomUrut label="Pengungsi" kolom="total_pengungsi" :urut="urutPosko" num />
          <KolomUrut label="Petugas" kolom="jumlah_petugas" :urut="urutPosko" num />
          <KolomUrut label="Status" kolom="status_posko" :urut="urutPosko" />
          <th />
        </tr>
      </thead>
      <tbody>
        <tr v-for="p in urutPosko.hasil.value" :key="p.id_posko" :class="{ off: !p.is_aktif }">
          <td><b>{{ p.nama_posko }}</b><br /><span class="adm-muted kecil">{{ p.id_posko }}, {{ p.alamat }}</span></td>
          <td>{{ p.nama_bencana }}</td>
          <td class="num">{{ angka(p.total_pengungsi) }} / {{ angka(p.kapasitas_pengungsi) }}</td>
          <td class="num">{{ p.jumlah_petugas }}</td>
          <td><StatusBadge :status="p.is_aktif ? p.status_posko : 'Nonaktif'" /></td>
          <td class="aksi">
            <button type="button" class="adm-btn" @click="buka(p)"><Pencil :size="15" /> Ubah</button>
            <button type="button" class="adm-btn" :class="{ 'is-danger': p.is_aktif }" @click="mintaStatus(p)"><Power :size="15" /> {{ p.is_aktif ? 'Nonaktifkan' : 'Aktifkan' }}</button>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-if="!(jenis === 'gudang' ? gudangTampil : poskoTampil).length" class="adm-empty">Tidak ada {{ label }} yang cocok.</p>
  </section>

  <AppModal
    v-if="form" wide :title="`${form.kode ? 'Ubah' : 'Tambah'} ${form.jenis}`" :busy="sibuk" :error="galat"
    @close="form = null" @submit="simpan"
  >
    <div class="form">
      <div class="kolom">
        <div>
          <label class="adm-label" for="nama">Nama {{ form.jenis }}</label>
          <input id="nama" v-model.trim="form.nama" class="adm-input" maxlength="150" autofocus />
        </div>
        <div v-if="form.jenis === 'posko'">
          <label class="adm-label" for="bencana">Bencana yang ditangani</label>
          <select id="bencana" v-model="form.id_bencana" class="adm-input">
            <option value="" disabled>Pilih bencana</option>
            <option v-for="b in pilihanBencana" :key="b.id_bencana" :value="b.id_bencana">{{ b.nama_bencana }}</option>
          </select>
        </div>
        <div>
          <label class="adm-label" for="alamat">Alamat</label>
          <textarea id="alamat" v-model.trim="form.alamat" class="adm-input" maxlength="500" />
        </div>
        <div>
          <label class="adm-label" for="kapasitas">{{ form.jenis === 'gudang' ? 'Kapasitas (unit barang)' : 'Kapasitas (orang)' }}</label>
          <input id="kapasitas" v-model="form.kapasitas" type="number" min="1" class="adm-input" />
        </div>
        <div class="dua">
          <div>
            <label class="adm-label" for="lat">Latitude</label>
            <input id="lat" v-model="form.latitude" type="number" step="any" class="adm-input" />
          </div>
          <div>
            <label class="adm-label" for="lng">Longitude</label>
            <input id="lng" v-model="form.longitude" type="number" step="any" class="adm-input" />
          </div>
        </div>
      </div>
      <div class="peta">
        <span class="adm-label">Klik peta untuk memilih titik, atau geser pin</span>
        <LocationPicker v-model:latitude="form.latitude" v-model:longitude="form.longitude" :others="titikLain" />
        <p class="legenda adm-muted"><i class="g" /> Gudang <i class="p" /> Posko</p>
      </div>
    </div>
  </AppModal>

  <AppModal
    v-if="konfirmasi" :title="`${konfirmasi.aktifkan ? 'Aktifkan' : 'Nonaktifkan'} ${konfirmasi.jenis}`"
    :submit-label="konfirmasi.aktifkan ? 'Aktifkan' : 'Nonaktifkan'" :submit-class="konfirmasi.aktifkan ? 'is-ok' : 'is-danger'"
    :busy="sibuk" :error="galat" @close="konfirmasi = null" @submit="ubahStatus"
  >
    <p class="teks">
      <template v-if="konfirmasi.aktifkan">{{ konfirmasi.nama }} akan tampil lagi di peta dan bisa dipakai.</template>
      <template v-else>
        {{ konfirmasi.nama }} tidak akan tampil di peta<template v-if="konfirmasi.petugas"> dan {{ konfirmasi.petugas }} petugasnya tidak bisa bekerja di sistem</template>. Riwayat datanya tetap tersimpan.
      </template>
    </p>
  </AppModal>
</template>

<style scoped>
.kanan { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
b { font-weight: 600; }
.kecil { font-size: 11.5px; }
.aksi { white-space: nowrap; text-align: right; }
.aksi .adm-btn + .adm-btn { margin-left: 6px; }
.isi-gudang { display: grid; gap: 5px; min-width: 170px; max-width: 220px; font-variant-numeric: tabular-nums; }
.form { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); gap: 20px; }
.kolom { display: grid; gap: 14px; align-content: start; }
.dua { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.peta { display: grid; grid-template-rows: auto minmax(340px, 1fr) auto; }
.legenda { display: flex; align-items: center; gap: 6px; margin: 8px 0 0; font-size: 13px; }
.legenda i { width: 10px; height: 10px; border-radius: 50%; }
.legenda .g { background: #10291a; }
.legenda .p { margin-left: 10px; background: #d97706; }
.teks { margin: 0; font-size: 13px; line-height: 1.5; }
@media (max-width: 760px) {
  .form { grid-template-columns: minmax(0, 1fr); }
}
</style>
