import { ref } from 'vue'
import { apiErrorMessage } from '../../api/sigraApi'

/** Pesan singkat di pojok kanan bawah, ditampilkan oleh AppShell. */
export const toast = ref(null)
let timer = null
export function pesan(teks, jenis = 'ok') {
  clearTimeout(timer)
  toast.value = { teks, jenis }
  timer = setTimeout(() => (toast.value = null), 4500)
}

/** Status "sedang menyimpan" + pesan error untuk satu formulir/aksi. */
export function useAksi() {
  const sibuk = ref(false)
  const galat = ref('')
  async function jalankan(fn) {
    if (sibuk.value) return false
    sibuk.value = true
    galat.value = ''
    try {
      await fn()
      return true
    } catch (err) {
      galat.value = apiErrorMessage(err)
      return false
    } finally {
      sibuk.value = false
    }
  }
  return { sibuk, galat, jalankan }
}

export const angka = (n) => Number(n || 0).toLocaleString('id-ID')

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

/** '2026-12-18 09:30:00' -> '18 Des 2026, 09.30' (jam dilewati bila tidak ada). */
export function tanggal(str) {
  if (!str) return '-'
  const [tgl, jam] = String(str).split(/[ T]/)
  const [y, m, d] = tgl.split('-').map(Number)
  return `${d} ${BULAN[m - 1]} ${y}${jam ? `, ${jam.slice(0, 5).replace(':', '.')}` : ''}`
}

/** Selisih hari dari hari ini; negatif berarti sudah lewat. */
export function sisaHari(tgl) {
  if (!tgl) return null
  return Math.round((new Date(`${tgl}T00:00:00`) - new Date().setHours(0, 0, 0, 0)) / 86_400_000)
}

export const teksSisaHari = (n) => (n < 0 ? `Lewat ${-n} hari` : n === 0 ? 'Hari ini' : `${n} hari lagi`)
