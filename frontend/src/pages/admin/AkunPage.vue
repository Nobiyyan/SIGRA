<script setup>
import { ref, computed, onMounted } from 'vue'
import { Pencil, Plus, Power } from 'lucide-vue-next'
import AppModal from '../../components/ui/AppModal.vue'
import StatusBadge from '../../components/ui/StatusBadge.vue'
import { fetchMaster, setStatusMaster, simpanMaster } from '../../api/adminApi'
import { apiErrorMessage } from '../../api/sigraApi'
import { ROLE_LABELS, useAuthStore } from '../../stores/auth'
import { useAdmin, useAksi } from './useAdmin'

const { pesan } = useAdmin()
const auth = useAuthStore()
const { sibuk, galat, jalankan } = useAksi()

const akun = ref([])
const unit = ref({ petugas_gudang: [], petugas_posko: [] })
const siap = ref(false)
const galatMuat = ref('')
const cari = ref('')
const peran = ref('')
const form = ref(null)
const konfirmasi = ref(null)

async function muat() {
  try {
    const [a, g, p] = await Promise.all([fetchMaster('akun'), fetchMaster('gudang'), fetchMaster('posko')])
    akun.value = a
    unit.value = {
      petugas_gudang: g.filter((x) => x.is_aktif).map((x) => ({ id: x.id_gudang, nama: x.nama_gudang })),
      petugas_posko: p.filter((x) => x.is_aktif).map((x) => ({ id: x.id_posko, nama: x.nama_posko })),
    }
    galatMuat.value = ''
    siap.value = true
  } catch (err) {
    galatMuat.value = apiErrorMessage(err, 'Gagal memuat data akun.')
  }
}
onMounted(muat)

const tampil = computed(() => {
  const q = cari.value.trim().toLowerCase()
  return akun.value.filter(
    (a) =>
      (!peran.value || a.peran === peran.value) &&
      (!q || [a.nama_lengkap, a.email, a.tempat_tugas].some((v) => (v || '').toLowerCase().includes(q)))
  )
})

// Saat mengubah petugas di unit yang sudah nonaktif, unit lamanya tetap harus terlihat di pilihan.
const pilihanUnit = computed(() => {
  const f = form.value
  const daftar = unit.value[f?.peran] || []
  if (!f?.unitLama || daftar.some((u) => u.id === f.unitLama.id)) return daftar
  return [{ ...f.unitLama, nama: `${f.unitLama.nama} (nonaktif)` }, ...daftar]
})

function buka(a = null) {
  galat.value = ''
  const idUnit = a?.id_gudang || a?.id_posko || ''
  form.value = {
    kode: a?.id_akun || null,
    nama_lengkap: a?.nama_lengkap || '',
    email: a?.email || '',
    no_telepon: a?.no_telepon || '',
    peran: a?.peran || 'petugas_posko',
    id_unit: idUnit,
    unitLama: idUnit ? { id: idUnit, nama: a.tempat_tugas } : null,
    password: '',
  }
}

async function simpan() {
  const { kode, unitLama, ...f } = form.value
  const payload = { ...f, id_unit: f.id_unit || null }
  if (!(await jalankan(() => simpanMaster('akun', kode, payload)))) return
  form.value = null
  pesan(kode ? `Akun ${f.nama_lengkap} diperbarui.` : `Akun ${f.nama_lengkap} dibuat dan sudah bisa login.`)
  muat()
}

async function ubahStatus() {
  const a = konfirmasi.value
  if (!(await jalankan(() => setStatusMaster('akun', a.id_akun, !a.is_aktif)))) return
  konfirmasi.value = null
  pesan(`Akun ${a.nama_lengkap} ${a.is_aktif ? 'dinonaktifkan' : 'diaktifkan'}.`)
  muat()
}

function mintaStatus(a) {
  galat.value = ''
  konfirmasi.value = a
}
</script>

<template>
  <div class="adm-head">
    <div>
      <h1 class="adm-title">Akun Pengguna</h1>
      <p>Buat akun petugas dan atur tempat tugasnya.</p>
    </div>
    <button type="button" class="adm-btn is-main" :disabled="!siap" @click="buka()"><Plus :size="16" /> Tambah petugas</button>
  </div>

  <div class="saring">
    <input v-model="cari" type="search" class="adm-input" placeholder="Cari nama, email, atau tempat tugas" aria-label="Cari akun" />
    <select v-model="peran" class="adm-input" aria-label="Saring peran">
      <option value="">Semua peran</option>
      <option v-for="(label, id) in ROLE_LABELS" :key="id" :value="id">{{ label }}</option>
    </select>
  </div>

  <div v-if="galatMuat" class="adm-error" role="alert">{{ galatMuat }}</div>
  <p v-else-if="!siap" class="adm-empty">Memuat data…</p>

  <section v-else class="adm-card adm-tablewrap">
    <table class="adm-table">
      <thead><tr><th>Nama</th><th>Peran</th><th>Tempat tugas</th><th>Telepon</th><th>Status</th><th /></tr></thead>
      <tbody>
        <tr v-for="a in tampil" :key="a.id_akun" :class="{ off: !a.is_aktif }">
          <td><b>{{ a.nama_lengkap }}</b><br /><span class="adm-muted kecil">{{ a.email }}</span></td>
          <td>{{ ROLE_LABELS[a.peran] }}</td>
          <td>{{ a.tempat_tugas || '-' }}</td>
          <td class="telp">{{ a.no_telepon || '-' }}</td>
          <td><StatusBadge :status="a.is_aktif ? 'Bisa login' : 'Nonaktif'" /></td>
          <td class="aksi">
            <button v-if="a.peran !== 'warga_donatur'" type="button" class="adm-btn" @click="buka(a)"><Pencil :size="15" /> Ubah</button>
            <button
              v-if="a.id_akun !== auth.user?.idAkun" type="button" class="adm-btn" :class="{ 'is-danger': a.is_aktif }"
              @click="mintaStatus(a)"
            >
              <Power :size="15" /> {{ a.is_aktif ? 'Nonaktifkan' : 'Aktifkan' }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-if="!tampil.length" class="adm-empty">Tidak ada akun yang cocok.</p>
  </section>

  <AppModal v-if="form" :title="form.kode ? 'Ubah akun' : 'Tambah petugas'" :busy="sibuk" :error="galat" @close="form = null" @submit="simpan">
    <div class="form">
      <div v-if="!form.kode">
        <span class="adm-label">Peran</span>
        <div class="adm-seg">
          <button
            v-for="p in ['petugas_posko', 'petugas_gudang', 'admin']" :key="p" type="button" :aria-pressed="form.peran === p"
            @click="form.peran = p; form.id_unit = ''"
          >
            {{ p === 'admin' ? 'Admin' : ROLE_LABELS[p] }}
          </button>
        </div>
      </div>
      <div v-if="form.peran !== 'admin'">
        <label class="adm-label" for="unit">{{ form.peran === 'petugas_gudang' ? 'Gudang' : 'Posko' }} tempat bertugas</label>
        <select id="unit" v-model="form.id_unit" class="adm-input">
          <option value="" disabled>Pilih {{ form.peran === 'petugas_gudang' ? 'gudang' : 'posko' }}</option>
          <option v-for="u in pilihanUnit" :key="u.id" :value="u.id">{{ u.nama }}</option>
        </select>
      </div>
      <div>
        <label class="adm-label" for="nama">Nama lengkap</label>
        <input id="nama" v-model.trim="form.nama_lengkap" class="adm-input" maxlength="150" autocomplete="off" />
      </div>
      <div>
        <label class="adm-label" for="email">Email untuk login</label>
        <input id="email" v-model.trim="form.email" type="email" class="adm-input" maxlength="150" autocomplete="off" />
      </div>
      <div>
        <label class="adm-label" for="telp">Nomor telepon (opsional)</label>
        <input id="telp" v-model.trim="form.no_telepon" type="tel" class="adm-input" placeholder="081234567890" autocomplete="off" />
      </div>
      <div>
        <label class="adm-label" for="sandi">{{ form.kode ? 'Kata sandi baru (kosongkan jika tidak diganti)' : 'Kata sandi awal' }}</label>
        <input id="sandi" v-model="form.password" type="password" class="adm-input" placeholder="Minimal 8 karakter" autocomplete="new-password" />
      </div>
    </div>
  </AppModal>

  <AppModal
    v-if="konfirmasi" :title="konfirmasi.is_aktif ? 'Nonaktifkan akun' : 'Aktifkan akun'"
    :submit-label="konfirmasi.is_aktif ? 'Nonaktifkan' : 'Aktifkan'" :submit-class="konfirmasi.is_aktif ? 'is-danger' : 'is-ok'"
    :busy="sibuk" :error="galat" @close="konfirmasi = null" @submit="ubahStatus"
  >
    <p class="teks">
      {{ konfirmasi.nama_lengkap }} {{ konfirmasi.is_aktif ? 'tidak akan bisa login lagi. Riwayat kerjanya tetap tersimpan.' : 'akan bisa login lagi.' }}
    </p>
  </AppModal>
</template>

<style scoped>
.saring { display: grid; grid-template-columns: minmax(0, 360px) 220px; gap: 10px; }
.saring .adm-input { background: #fff; }
b { font-weight: 600; }
.kecil { font-size: 11.5px; }
.telp { white-space: nowrap; font-variant-numeric: tabular-nums; }
.aksi { white-space: nowrap; text-align: right; }
.aksi .adm-btn + .adm-btn { margin-left: 6px; }
.form { display: grid; gap: 14px; }
.teks { margin: 0; font-size: 13px; line-height: 1.5; }
@media (max-width: 600px) {
  .saring { grid-template-columns: minmax(0, 1fr); }
}
</style>
