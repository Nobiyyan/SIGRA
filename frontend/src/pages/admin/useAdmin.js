import { computed, inject, ref, unref } from 'vue'

export * from '../../components/ui/ui'

/** Disediakan AdminLayout: { dashboard, muatDashboard(), pesan(teks, jenis) } */
export const ADMIN_KEY = Symbol('admin')
export const useAdmin = () => inject(ADMIN_KEY)

/** Bandingkan dua nilai sel: angka secara numerik, teks secara alfabet (kosong selalu di akhir). */
function banding(a, b) {
  const kosongA = a === null || a === undefined || a === ''
  const kosongB = b === null || b === undefined || b === ''
  if (kosongA || kosongB) return kosongA === kosongB ? 0 : kosongA ? 1 : -1
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b), 'id', { numeric: true, sensitivity: 'base' })
}

/**
 * Pengurutan tabel lewat klik judul kolom. `daftar` berupa ref/computed array.
 * Klik kolom yang sama membalik arah; `nilai` opsional untuk kolom turunan: { kunci: (baris) => nilai }.
 */
export function useUrut(daftar, kunciAwal = '', arahAwal = 'asc', nilai = {}) {
  const kunci = ref(kunciAwal)
  const arah = ref(arahAwal)
  function urutkan(k) {
    if (kunci.value === k) arah.value = arah.value === 'asc' ? 'desc' : 'asc'
    else {
      kunci.value = k
      arah.value = 'asc'
    }
  }
  const hasil = computed(() => {
    const list = [...(unref(daftar) || [])]
    if (!kunci.value) return list
    const ambil = nilai[kunci.value] || ((r) => r[kunci.value])
    const f = arah.value === 'asc' ? 1 : -1
    return list.sort((a, b) => f * banding(ambil(a), ambil(b)))
  })
  const tanda = (k) => (kunci.value !== k ? 'none' : arah.value === 'asc' ? 'ascending' : 'descending')
  return { hasil, urutkan, tanda }
}

/** Cocokkan kata kunci pencarian (tanpa beda huruf besar/kecil) dengan beberapa kolom teks. */
export const cocok = (q, ...kolom) => {
  const kata = q.trim().toLowerCase()
  return !kata || kolom.some((v) => String(v ?? '').toLowerCase().includes(kata))
}
