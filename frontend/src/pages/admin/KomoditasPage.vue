<script setup>
import { ref, computed, onMounted } from 'vue'
import { Pencil, Plus, Trash2 } from 'lucide-vue-next'
import AppModal from '../../components/ui/AppModal.vue'
import KolomUrut from '../../components/ui/KolomUrut.vue'
import { fetchKomoditas, hapusReferensi, simpanReferensi } from '../../api/adminApi'
import { apiErrorMessage } from '../../api/sigraApi'
import { angka, cocok, useAdmin, useAksi, useUrut } from './useAdmin'

const { pesan } = useAdmin()
const { sibuk, galat, jalankan } = useAksi()

const data = ref(null)
const galatMuat = ref('')
const jenis = ref('komoditas')
const cari = ref('')
const kategori = ref('')
const kedaluwarsa = ref('')
const form = ref(null)
const hapus = ref(null)

async function muat() {
  try {
    data.value = await fetchKomoditas()
    galatMuat.value = ''
  } catch (err) {
    galatMuat.value = apiErrorMessage(err, 'Gagal memuat data komoditas.')
  }
}
onMounted(muat)

const LABEL = { komoditas: 'komoditas', kategori: 'kategori', satuan: 'satuan' }
const ID = { komoditas: 'id_komoditas', kategori: 'id_kategori', satuan: 'id_satuan' }
const NAMA = { komoditas: 'nama_komoditas', kategori: 'nama_kategori', satuan: 'nama_satuan' }

const komoditas = computed(() =>
  (data.value?.komoditas || []).filter(
    (k) =>
      (!kategori.value || k.id_kategori === kategori.value) &&
      (!kedaluwarsa.value || String(k.punya_kedaluwarsa) === kedaluwarsa.value) &&
      cocok(cari.value, k.nama_komoditas, k.id_komoditas, k.nama_kategori, k.nama_satuan)
  )
)
const referensi = computed(() =>
  (data.value?.[jenis.value] || []).filter((r) => cocok(cari.value, r[NAMA[jenis.value]], r[ID[jenis.value]]))
)
const urutKomoditas = useUrut(komoditas, 'id_komoditas')
const urutReferensi = useUrut(referensi)

function gantiJenis(j) {
  jenis.value = j
  cari.value = ''
}

function buka(item = null) {
  galat.value = ''
  if (jenis.value === 'komoditas') {
    form.value = {
      jenis: 'komoditas',
      kode: item?.id_komoditas || null,
      nama_komoditas: item?.nama_komoditas || '',
      id_kategori: item?.id_kategori || '',
      id_satuan: item?.id_satuan || '',
      punya_kedaluwarsa: item ? item.punya_kedaluwarsa : true,
      ambang_menipis: item?.ambang_menipis ?? 50,
      terkunci: Boolean(item?.total_stok || item?.jumlah_pemakaian),
    }
  } else {
    form.value = { jenis: jenis.value, kode: item?.[ID[jenis.value]] || null, nama: item?.[NAMA[jenis.value]] || '' }
  }
}

async function simpan() {
  const { jenis: j, kode, terkunci, ...f } = form.value
  const payload = j === 'komoditas' ? { ...f, ambang_menipis: Number(f.ambang_menipis) } : { nama: f.nama }
  if (j === 'komoditas' && (f.ambang_menipis === '' || !Number.isInteger(payload.ambang_menipis))) {
    galat.value = 'Ambang menipis wajib berupa bilangan bulat.'
    return
  }
  if (!(await jalankan(() => simpanReferensi(j, kode, payload)))) return
  form.value = null
  const nama = j === 'komoditas' ? f.nama_komoditas : f.nama
  pesan(`${LABEL[j][0].toUpperCase()}${LABEL[j].slice(1)} ${nama} ${kode ? 'diperbarui' : 'ditambahkan'}.`)
  muat()
}

function mintaHapus(item) {
  galat.value = ''
  hapus.value = { jenis: jenis.value, kode: item[ID[jenis.value]], nama: item[NAMA[jenis.value]] }
}

async function lakukanHapus() {
  const h = hapus.value
  if (!(await jalankan(() => hapusReferensi(h.jenis, h.kode)))) return
  hapus.value = null
  pesan(`${h.nama} dihapus.`)
  muat()
}

// Komoditas yang sudah dipakai hanya bisa diubah, tidak dihapus; begitu juga kategori/satuan yang masih dipakai komoditas.
const bisaHapus = (item) => (jenis.value === 'komoditas' ? !item.jumlah_pemakaian : !item.jumlah_komoditas)
</script>

<template>
  <div class="adm-head">
    <div>
      <h1 class="adm-title">Komoditas</h1>
      <p>Daftar barang bantuan yang bisa dicatat gudang, diminta posko, dan didonasikan warga.</p>
    </div>
    <div class="kanan">
      <div class="adm-seg">
        <button type="button" :aria-pressed="jenis === 'komoditas'" @click="gantiJenis('komoditas')">Komoditas ({{ data?.komoditas.length ?? 0 }})</button>
        <button type="button" :aria-pressed="jenis === 'kategori'" @click="gantiJenis('kategori')">Kategori ({{ data?.kategori.length ?? 0 }})</button>
        <button type="button" :aria-pressed="jenis === 'satuan'" @click="gantiJenis('satuan')">Satuan ({{ data?.satuan.length ?? 0 }})</button>
      </div>
      <button type="button" class="adm-btn is-main" :disabled="!data" @click="buka()"><Plus :size="16" /> Tambah {{ LABEL[jenis] }}</button>
    </div>
  </div>

  <div class="adm-saring">
    <input v-model="cari" type="search" class="adm-input" :placeholder="`Cari ${LABEL[jenis]}`" :aria-label="`Cari ${LABEL[jenis]}`" />
    <template v-if="jenis === 'komoditas'">
      <select v-model="kategori" class="adm-input" aria-label="Saring kategori">
        <option value="">Semua kategori</option>
        <option v-for="k in data?.kategori || []" :key="k.id_kategori" :value="k.id_kategori">{{ k.nama_kategori }}</option>
      </select>
      <select v-model="kedaluwarsa" class="adm-input" aria-label="Saring kedaluwarsa">
        <option value="">Semua jenis barang</option>
        <option value="true">Punya kedaluwarsa</option>
        <option value="false">Tanpa kedaluwarsa</option>
      </select>
    </template>
  </div>

  <div v-if="galatMuat" class="adm-error" role="alert">{{ galatMuat }}</div>
  <p v-else-if="!data" class="adm-empty">Memuat data…</p>

  <section v-else-if="jenis === 'komoditas'" class="adm-card adm-tablewrap">
    <table class="adm-table">
      <thead>
        <tr>
          <KolomUrut label="Komoditas" kolom="nama_komoditas" :urut="urutKomoditas" />
          <KolomUrut label="Kategori" kolom="nama_kategori" :urut="urutKomoditas" />
          <KolomUrut label="Satuan" kolom="nama_satuan" :urut="urutKomoditas" />
          <th>Kedaluwarsa</th>
          <KolomUrut label="Ambang menipis" kolom="ambang_menipis" :urut="urutKomoditas" num />
          <KolomUrut label="Stok semua gudang" kolom="total_stok" :urut="urutKomoditas" num />
          <th />
        </tr>
      </thead>
      <tbody>
        <tr v-for="k in urutKomoditas.hasil.value" :key="k.id_komoditas">
          <td><b>{{ k.nama_komoditas }}</b><br /><span class="adm-muted kecil">{{ k.id_komoditas }}</span></td>
          <td class="kapital">{{ k.nama_kategori }}</td>
          <td>{{ k.nama_satuan }}</td>
          <td>{{ k.punya_kedaluwarsa ? 'Ada' : 'Tidak ada' }}</td>
          <td class="num">{{ angka(k.ambang_menipis) }}</td>
          <td class="num">{{ angka(k.total_stok) }}</td>
          <td class="aksi">
            <button type="button" class="adm-btn" @click="buka(k)"><Pencil :size="15" /> Ubah</button>
            <button
              type="button" class="adm-btn is-danger" :disabled="!bisaHapus(k)"
              :title="bisaHapus(k) ? '' : 'Sudah dipakai di data stok, permintaan, atau donasi'" @click="mintaHapus(k)"
            >
              <Trash2 :size="15" /> Hapus
            </button>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-if="!komoditas.length" class="adm-empty">Tidak ada komoditas yang cocok.</p>
  </section>

  <section v-else class="adm-card adm-tablewrap sempit">
    <table class="adm-table">
      <thead>
        <tr>
          <KolomUrut :label="jenis === 'kategori' ? 'Kategori' : 'Satuan'" :kolom="NAMA[jenis]" :urut="urutReferensi" />
          <KolomUrut label="Dipakai komoditas" kolom="jumlah_komoditas" :urut="urutReferensi" num />
          <th />
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in urutReferensi.hasil.value" :key="r[ID[jenis]]">
          <td class="kapital"><b>{{ r[NAMA[jenis]] }}</b><br /><span class="adm-muted kecil">{{ r[ID[jenis]] }}</span></td>
          <td class="num">{{ r.jumlah_komoditas }}</td>
          <td class="aksi">
            <button type="button" class="adm-btn" @click="buka(r)"><Pencil :size="15" /> Ubah</button>
            <button
              type="button" class="adm-btn is-danger" :disabled="!bisaHapus(r)"
              :title="bisaHapus(r) ? '' : 'Masih dipakai komoditas'" @click="mintaHapus(r)"
            >
              <Trash2 :size="15" /> Hapus
            </button>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-if="!referensi.length" class="adm-empty">Tidak ada {{ LABEL[jenis] }} yang cocok.</p>
  </section>

  <AppModal
    v-if="form" :title="`${form.kode ? 'Ubah' : 'Tambah'} ${LABEL[form.jenis]}`" :busy="sibuk" :error="galat"
    @close="form = null" @submit="simpan"
  >
    <div v-if="form.jenis === 'komoditas'" class="form">
      <div>
        <label class="adm-label" for="nama">Nama komoditas</label>
        <input id="nama" v-model.trim="form.nama_komoditas" class="adm-input" maxlength="150" placeholder="Contoh: Minyak Goreng" autofocus />
      </div>
      <div class="dua">
        <div>
          <label class="adm-label" for="kat">Kategori</label>
          <select id="kat" v-model="form.id_kategori" class="adm-input">
            <option value="" disabled>Pilih kategori</option>
            <option v-for="k in data.kategori" :key="k.id_kategori" :value="k.id_kategori">{{ k.nama_kategori }}</option>
          </select>
        </div>
        <div>
          <label class="adm-label" for="sat">Satuan</label>
          <select id="sat" v-model="form.id_satuan" class="adm-input" :disabled="form.terkunci">
            <option value="" disabled>Pilih satuan</option>
            <option v-for="s in data.satuan" :key="s.id_satuan" :value="s.id_satuan">{{ s.nama_satuan }}</option>
          </select>
        </div>
      </div>
      <div>
        <span class="adm-label">Tanggal kedaluwarsa</span>
        <div class="adm-seg">
          <button type="button" :aria-pressed="form.punya_kedaluwarsa" :disabled="form.terkunci" @click="form.punya_kedaluwarsa = true">Ada (FEFO)</button>
          <button type="button" :aria-pressed="!form.punya_kedaluwarsa" :disabled="form.terkunci" @click="form.punya_kedaluwarsa = false">Tidak ada (FIFO)</button>
        </div>
      </div>
      <p v-if="form.terkunci" class="adm-muted kecil catatan">Satuan dan jenis kedaluwarsa dikunci karena komoditas ini sudah punya stok tercatat.</p>
      <div>
        <label class="adm-label" for="ambang">Ambang stok menipis (per gudang)</label>
        <input id="ambang" v-model.number="form.ambang_menipis" type="number" min="0" step="1" class="adm-input" />
      </div>
    </div>
    <div v-else class="form">
      <div>
        <label class="adm-label" for="nama-ref">Nama {{ LABEL[form.jenis] }}</label>
        <input
          id="nama-ref" v-model.trim="form.nama" class="adm-input" :maxlength="form.jenis === 'kategori' ? 60 : 30"
          :placeholder="form.jenis === 'kategori' ? 'Contoh: perlengkapan bayi' : 'Contoh: botol'" autofocus
        />
      </div>
    </div>
  </AppModal>

  <AppModal
    v-if="hapus" :title="`Hapus ${LABEL[hapus.jenis]}`" submit-label="Hapus" submit-class="is-danger"
    :busy="sibuk" :error="galat" @close="hapus = null" @submit="lakukanHapus"
  >
    <p class="teks">{{ hapus.nama }} ({{ hapus.kode }}) akan dihapus permanen. Penghapusan tercatat di audit log.</p>
  </AppModal>
</template>

<style scoped>
.kanan { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
b { font-weight: 600; }
.kecil { font-size: 11.5px; }
.kapital { text-transform: capitalize; }
.aksi { white-space: nowrap; text-align: right; }
.aksi .adm-btn + .adm-btn { margin-left: 6px; }
.sempit { max-width: 720px; }
.form { display: grid; gap: 14px; }
.dua { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.catatan { margin: -6px 0 0; }
.adm-seg button:disabled { opacity: 0.5; cursor: not-allowed; }
.teks { margin: 0; font-size: 13px; line-height: 1.5; }
</style>
