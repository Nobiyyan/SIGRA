<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import {
  Boxes, ClipboardList, Truck, Hourglass, BellRing, Gauge,
  ShieldCheck, Warehouse, Tent, HandHeart, Menu, X, Search, ArrowRight, CheckCircle2,
} from 'lucide-vue-next'
import { useAuthStore } from '../stores/auth'
import { fetchSigraOverview } from '../api/sigraApi'
import { KALIMANTAN_HOLES } from '../data/kalimantanGeo'
import SigraLogo from '../components/SigraLogo.vue'

gsap.registerPlugin(ScrollTrigger)

const router = useRouter()
const auth = useAuthStore()
const goMap = () => {
  mobileMenuOpen.value = false
  router.push('/peta')
}
const root = ref(null)
const activePin = ref(1)
const mobileMenuOpen = ref(false)

let lenis = null
let tickerFn = null
let mm = null

function jump(id) {
  mobileMenuOpen.value = false
  const el = document.getElementById(id)
  if (!el) return
  if (lenis) lenis.scrollTo(el, { offset: -60 })
  else el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function onKeydown(e) {
  if (e.key === 'Escape' && mobileMenuOpen.value) {
    mobileMenuOpen.value = false
  }
}

/* ================= DATA (live + fallback) ================= */
const steps = ['Barang masuk', 'Stok per batch', 'Permintaan', 'Persetujuan', 'Distribusi prioritas', 'Diterima', 'Laporan']

const batches = [
  { code: 'BCH-011', left: 'Kedaluwarsa 9 hari lagi', qty: 250, take: 250 },
  { code: 'BCH-014', left: 'Kedaluwarsa 41 hari lagi', qty: 400, take: 350 },
  { code: 'BCH-019', left: 'Kedaluwarsa 118 hari lagi', qty: 500, take: 0 },
]

const poskos = [
  { name: 'Posko Samarinda', score: 87.4, tone: 'kritis', label: 'Kritis' },
  { name: 'Posko Sebangau', score: 81.2, tone: 'kritis', label: 'Kritis' },
  { name: 'Posko Sintang', score: 52.6, tone: 'tinggi', label: 'Tinggi' },
  { name: 'Posko Pontianak', score: 31.9, tone: 'normal', label: 'Normal' },
]
const factors = ['Kekurangan stok', 'Jumlah pengungsi', 'Kelompok rentan', 'Lama menunggu']

const features = [
  { icon: Boxes, t: 'Stok per batch', d: 'Tiap barang masuk tercatat per batch, lengkap dengan tanggal kedaluwarsa.' },
  { icon: ClipboardList, t: 'Permintaan posko', d: 'Posko mengajukan kebutuhan, admin menyetujui atau menolak.' },
  { icon: Truck, t: 'Distribusi & transfer', d: 'Kirim stok ke posko atau antargudang, lengkap dengan surat jalan.' },
  { icon: Hourglass, t: 'Prioritas kedaluwarsa', d: 'Batch yang paling cepat kedaluwarsa otomatis dipilih keluar lebih dulu.' },
  { icon: BellRing, t: 'Peringatan stok', d: 'Notifikasi saat stok menipis atau batch hampir kedaluwarsa.' },
  { icon: Gauge, t: 'Skor prioritas', d: 'Skor 0–100 menentukan posko mana yang dikirimi lebih dulu.' },
]

const actors = [
  { icon: ShieldCheck, t: 'Admin BPBD', d: 'Menyetujui permintaan, menetapkan prioritas, dan mengawasi seluruh data.', to: '/login', cta: 'Masuk portal admin' },
  { icon: Warehouse, t: 'Petugas gudang', d: 'Mencatat stok masuk, memproses distribusi, dan mengelola barang rusak.', to: '/login', cta: 'Masuk portal gudang' },
  { icon: Tent, t: 'Petugas posko', d: 'Mengajukan permintaan, konfirmasi penerimaan, dan data pengungsi.', to: '/login', cta: 'Masuk portal posko' },
  { icon: HandHeart, t: 'Warga & donatur', d: 'Berdonasi, melacak kode donasi, dan memantau transparansi.', to: '/daftar', cta: 'Mulai berdonasi' },
]

const liveCounts = ref({
  posko: 12,
  gudang: 5,
  pengungsi: 2630,
  donasi: 28,
})

const stats = computed(() => [
  { to: liveCounts.value.posko, label: 'Posko aktif terpantau' },
  { to: liveCounts.value.gudang, label: 'Gudang logistik terhubung' },
  { to: liveCounts.value.pengungsi, label: 'Pengungsi terdata' },
  { to: liveCounts.value.donasi, label: 'Donasi warga terlacak' },
])

/* Quick Lacak Donasi (Publik tanpa login) */
const DONATION_STAGES = ['Diajukan', 'Diverifikasi', 'Masuk Gudang', 'Didistribusikan', 'Diterima Posko']
const SAMPLE_DONATIONS = [
  { code: 'DON-2026-001', donorName: 'Hendra Wijaya', commodity: 'Beras Medium', qty: 200, unit: 'kg', target: 'Posko GOR Segiri Samarinda', stageIndex: 4, status: 'diterima posko', updatedAt: '2026-12-12 10:00' },
  { code: 'DON-2026-006', donorName: 'Nadia Putri', commodity: 'Selimut Tebal', qty: 150, unit: 'pcs', target: 'Posko Samarinda Seberang', stageIndex: 3, status: 'didistribusikan', updatedAt: '2026-12-14 09:20' },
  { code: 'DON-2026-024', donorName: 'Hamba Allah (Anonim)', commodity: 'Popok Bayi', qty: 70, unit: 'pak', target: 'Posko Balai Kota Banjarmasin', stageIndex: 0, status: 'diajukan', updatedAt: '2026-12-16 11:30' },
]
const publicDonations = ref([...SAMPLE_DONATIONS])
const trackCode = ref('')
const trackResult = ref(null)
const trackError = ref('')

function cariDonasi(codeArg = null) {
  const query = (typeof codeArg === 'string' ? codeArg : trackCode.value).trim().toUpperCase()
  if (typeof codeArg === 'string') trackCode.value = query
  trackError.value = ''
  if (!query) {
    trackResult.value = null
    trackError.value = 'Masukkan kode donasi terlebih dahulu (contoh: DON-2026-001).'
    return
  }
  const found = publicDonations.value.find((d) => String(d.code || '').toUpperCase() === query)
  if (!found) {
    trackResult.value = null
    trackError.value = `Kode donasi "${query}" tidak ditemukan. Periksa kembali kode atau coba contoh di bawah.`
    return
  }
  trackResult.value = found
}

const fmtNum = (n) => Number(n || 0).toLocaleString('id-ID')

const statement = 'Dari data tersebar ke distribusi yang cepat, tepat, dan transparan.'.split(' ')
const visiMode = ref('sigra') // 'before' | 'sigra'

const comparisons = [
  {
    topic: 'Stok barang',
    before: 'Catatan tersebar di banyak file & batch kedaluwarsa sering terlewat.',
    after: 'Terlacak per batch & keluar otomatis dari masa simpan terdekat.',
  },
  {
    topic: 'Prioritas kirim',
    before: 'Sulit memastikan posko mana yang paling darurat menerima bantuan.',
    after: 'Skor prioritas 0–100 langsung mengurutkan pengiriman wilayah kritis.',
  },
  {
    topic: 'Donasi warga',
    before: 'Donatur tidak mengetahui apakah bantuannya sudah sampai ke posko.',
    after: 'Kode lacak publik memantau status dari gudang hingga diterima posko.',
  },
]

const visiSources = [
  { label: 'Excel gudang', issue: 'Tidak sinkron' },
  { label: 'Chat laporan posko', issue: 'Tertumpuk' },
  { label: 'Catatan kertas', issue: 'Rawan hilang' },
  { label: 'Donasi tanpa kode', issue: 'Sulit dilacak' },
]

const visiOutputs = [
  { label: 'Stok per batch', meta: 'Keluar dari exp terdekat', tone: 'aman' },
  { label: 'Urutan prioritas', meta: 'Posko kritis didahulukan', tone: 'kritis' },
  { label: 'Lacak donasi publik', meta: 'Status 5 tahap real-time', tone: 'menipis' },
]

/* Peta Kalimantan asli (batas provinsi BAKOSURTANAL), diproyeksikan ke viewBox 1000 x 900 */
const r1 = (n) => Math.round(n * 10) / 10
const SCALE = 86
const proj = (lon, lat) => [r1(62 + (lon - 108.8187) * SCALE), r1(40 + (4.401 - lat) * SCALE)]
const islandD = KALIMANTAN_HOLES
  .map((ring) => 'M' + ring.map(([lon, lat]) => proj(lon, lat).join(' ')).join('L') + 'Z')
  .join('')

/* garis lengkung halus melewati titik-titik [lon, lat] */
function curve(points, bend = 0.18) {
  const p = points.map(([lon, lat]) => proj(lon, lat))
  let d = `M${p[0][0]} ${p[0][1]}`
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1], [bx, by] = p[i]
    const cx = r1((ax + bx) / 2 - (by - ay) * bend), cy = r1((ay + by) / 2 + (bx - ax) * bend)
    d += ` Q${cx} ${cy} ${bx} ${by}`
  }
  return d
}

const CITY = {
  samarinda: [117.15, -0.5],
  balikpapan: [116.83, -1.27],
  banjarmasin: [114.59, -3.32],
  palangkaraya: [113.92, -2.21],
  sintang: [111.49, 0.07],
  pontianak: [109.34, -0.02],
}

const pins = [
  { id: 1, at: CITY.samarinda, label: 'Posko Samarinda', value: 'Skor 87.4 · kritis', tone: 'kritis' },
  { id: 2, at: CITY.balikpapan, label: 'Gudang Balikpapan', value: '68% kapasitas', tone: 'aman' },
  { id: 3, at: CITY.banjarmasin, label: 'Gudang Banjarmasin', value: '82% kapasitas', tone: 'aman' },
  { id: 4, at: CITY.palangkaraya, label: 'Posko Sebangau', value: 'Skor 81.2 · kritis', tone: 'kritis' },
  { id: 5, at: CITY.sintang, label: 'Posko Sintang', value: '58% terpenuhi', tone: 'menipis' },
  { id: 6, at: CITY.pontianak, label: 'Gudang Pontianak', value: '79% kapasitas', tone: 'aman' },
].map((p) => {
  const [x, y] = proj(...p.at)
  return { ...p, x, y }
})

/* Jaringan rute logistik terhubung: setiap ujung garis bertemu tepat di titik gudang/posko */
const routes = [
  { d: curve([CITY.balikpapan, CITY.samarinda], 0.22), tone: 'red', dur: '2.4s' },
  { d: curve([CITY.balikpapan, CITY.banjarmasin], 0.14), tone: 'lime', dur: '3.6s' },
  { d: curve([CITY.banjarmasin, CITY.palangkaraya], -0.14), tone: 'red', dur: '2.8s' },
  { d: curve([CITY.palangkaraya, CITY.sintang], 0.1), tone: 'lime', dur: '3.8s' },
  { d: curve([CITY.pontianak, CITY.sintang], -0.12), tone: 'lime', dur: '3.2s' },
]

/* Alur sungai utama dibuat sangat tipis & lembut agar tidak tertukar dengan rute logistik */
const rivers = [
  { d: curve([[114.9, 0.75], [116.0, -0.1], [117.25, -0.55]], 0.1), w: 2.2, c: '#a7d8e0' }, // Mahakam
  { d: curve([[113.3, 1.0], [111.5, 0.15], [109.35, -0.05]], 0.08), w: 2.4, c: '#a7d8e0' }, // Kapuas
  { d: curve([[114.95, 0.3], [114.85, -1.5], [114.55, -3.3]], -0.06), w: 2.2, c: '#a7d8e0' }, // Barito
  { d: curve([[113.6, -0.6], [113.9, -2.0], [114.1, -3.25]], 0.06), w: 1.8, c: '#a7d8e0' }, // Kahayan
]
const mix = (a, b, t) => Math.round(a + (b - a) * t)
/* 5 lapis tebing (cukup tebal & solid, jauh lebih ringan dari 14 salinan poligon GeoJSON) */
const cliff = Array.from({ length: 5 }, (_, i) => {
  const t = i / 4
  return { y: (i + 1) * 10, c: `rgb(${mix(44, 14, t)},${mix(68, 27, t)},${mix(52, 19, t)})` }
}).reverse()
/* petak hutan/vegetasi: [lon, lat, rx, ry, warna, opasitas] */
const blobs = [
  [110.9, 0.4, 110, 60, '#84a842', 0.32], [112.8, -0.6, 130, 70, '#a9dd3a', 0.22], [115.0, 1.8, 90, 60, '#84a842', 0.3],
  [116.8, 1.1, 120, 70, '#a9dd3a', 0.2], [113.4, -2.5, 140, 60, '#84a842', 0.28], [117.4, 2.8, 80, 60, '#1f3a1c', 0.3],
  [111.6, -1.9, 90, 50, '#1f3a1c', 0.28], [115.6, -1.9, 90, 50, '#1f3a1c', 0.25],
].map(([lon, lat, ...rest]) => [...proj(lon, lat), ...rest])

/* Pakis tropis Kalimantan berlapis (3 bidang kedalaman, helai runcing organik mengikuti kurva batang) */
function buildFrond({ x, y = 468, r, len, arch, count, maxW, grad, layer, swayD, swayDelay, swayDeg = 2.2 }) {
  const cpx = arch
  const cpy = -len * 0.54
  const ex = arch * 1.45
  const ey = -len
  const stem = `M0 0 Q${r1(cpx)} ${r1(cpy)} ${r1(ex)} ${r1(ey)}`
  const pt = (t) => {
    const u = 1 - t
    const px = 2 * u * t * cpx + t * t * ex
    const py = 2 * u * t * cpy + t * t * ey
    const tx = 2 * u * cpx + 2 * t * (ex - cpx)
    const ty = 2 * u * cpy + 2 * t * (ey - cpy)
    const ang = (Math.atan2(ty, tx) * 180) / Math.PI + 90
    return { px: r1(px), py: r1(py), ang: r1(ang) }
  }
  const leafPath = (w, h, dir) => {
    const s = dir
    return `M0 0 C${r1(s * w * 0.24)} ${r1(-h * 1.1)} ${r1(s * w * 0.72)} ${r1(-h * 0.85)} ${r1(s * w)} ${r1(-h * 0.18)} C${r1(s * w * 0.68)} ${r1(h * 0.62)} ${r1(s * w * 0.26)} ${r1(h * 0.62)} 0 ${r1(h * 0.16)} Z`
  }
  const leaves = []
  for (let i = 0; i < count; i++) {
    const baseT = 0.12 + (i / (count - 1)) * 0.82
    const env = Math.sin(Math.pow(baseT, 0.76) * Math.PI)
    const w = Math.max(12, maxW * (0.32 + 0.78 * env))
    const h = Math.max(3.8, w * 0.175)
    for (const dir of [-1, 1]) {
      const t = Math.min(0.96, baseT + (dir === 1 ? 0.014 : 0))
      const { px, py, ang } = pt(t)
      const spread = dir * (28 + (1 - baseT) * 12)
      leaves.push({
        x: px,
        y: py,
        rot: r1(ang + spread),
        d: leafPath(w, h, dir),
        vein: `M0 0 Q${r1(dir * w * 0.48)} ${r1(-h * 0.28)} ${r1(dir * w * 0.88)} ${r1(-h * 0.15)}`,
        alt: i % 2 === 1,
      })
    }
  }
  const tip = pt(0.985)
  const tipPath = `M0 0 C-7 -10 -4 -22 0 -30 C4 -22 7 -10 0 0 Z`
  return { x, y, r, stem, leaves, tip, tipPath, grad, layer, swayD, swayDelay, swayDeg }
}

const fronds = [
  // Lapisan belakang (kedalaman tanpa SVG blur agar 60 FPS)
  buildFrond({ x: 110, r: -34, len: 390, arch: -52, count: 11, maxW: 78, grad: 'url(#fg-back)', layer: 'back', swayD: 7.4, swayDelay: -2.1, swayDeg: 1.5 }),
  buildFrond({ x: 560, r: 28, len: 365, arch: 46, count: 11, maxW: 74, grad: 'url(#fg-back)', layer: 'back', swayD: 6.8, swayDelay: -4.2, swayDeg: 1.6 }),
  // Lapisan tengah (pakis utama kaya gradasi lumut)
  buildFrond({ x: 225, r: -20, len: 360, arch: -36, count: 13, maxW: 72, grad: 'url(#fg-mid)', layer: 'mid', swayD: 5.8, swayDelay: -1.1, swayDeg: 2.2 }),
  buildFrond({ x: 455, r: 16, len: 335, arch: 38, count: 12, maxW: 68, grad: 'url(#fg-mid)', layer: 'mid', swayD: 6.2, swayDelay: -3.0, swayDeg: 2.1 }),
  // Lapisan depan (ramping, ujung diterpa cahaya lime)
  buildFrond({ x: 340, r: -4, len: 295, arch: -18, count: 12, maxW: 58, grad: 'url(#fg-front)', layer: 'front', swayD: 4.9, swayDelay: -0.6, swayDeg: 2.6 }),
  buildFrond({ x: 635, r: 36, len: 270, arch: 30, count: 10, maxW: 54, grad: 'url(#fg-front)', layer: 'front', swayD: 5.3, swayDelay: -2.5, swayDeg: 2.4 }),
]

/* ================= ANIMASI =================
 * Tanpa JS atau dengan "reduce motion", semua elemen tampil di keadaan akhirnya:
 * GSAP hanya menyetel keadaan awal saat animasi benar-benar dijalankan. */
function countUp(el, vars = {}) {
  const o = { v: 0 }
  el.textContent = '0'
  return gsap.to(o, {
    v: Number(el.dataset.to),
    duration: 1.4,
    ease: 'power2.out',
    ...vars,
    onUpdate: () => { el.textContent = fmtNum(Math.round(o.v)) },
  })
}

function buildCommon(q) {
  // Hero masuk (GPU-accelerated force3D agar mulus saat refresh)
  gsap.timeline({ defaults: { ease: 'expo.out', duration: 0.9, force3D: true } })
    .from(q('.hero .chip'), { autoAlpha: 0, y: 14, duration: 0.65 })
    .from(q('.hero .ln > span'), { yPercent: 110, stagger: 0.08 }, 0.05)
    .from(q('.hero .hl'), { backgroundSize: '0% 100%', duration: 0.9, ease: 'power3.inOut' }, 0.5)
    .from(q('.hero .lead, .hero-cta, .hud, .scroll-cue'), { autoAlpha: 0, y: 16, stagger: 0.06, duration: 0.75 }, 0.35)
    .from(q('.island'), { autoAlpha: 0, scale: 0.94, y: 28, duration: 1.0 }, 0.1)
    .from(q('.fern'), { yPercent: 25, autoAlpha: 0, duration: 1.0 }, 0.25)
    .fromTo(q('.route'), { strokeDasharray: 1, strokeDashoffset: 1 },
      { strokeDashoffset: 0, duration: 1.0, ease: 'power2.inOut', stagger: 0.18 }, 0.65)
    .from(q('.pin'), { scale: 0, autoAlpha: 0, duration: 0.5, ease: 'back.out(2.2)', stagger: 0.08 }, 0.8)

  gsap.to(q('.float'), { y: -12, duration: 3.4, ease: 'sine.inOut', yoyo: true, repeat: -1, force3D: true })

  // Progres baca di navbar
  gsap.to(q('.progress'), {
    scaleX: 1, ease: 'none',
    scrollTrigger: { trigger: document.documentElement, start: 0, end: 'max', scrub: 0.3 },
  })

  // Muncul umum
  const rv = q('[data-rv]')
  gsap.set(rv, { autoAlpha: 0, y: 32 })
  ScrollTrigger.batch(rv, {
    start: 'top 88%',
    once: true,
    onEnter: (b) => gsap.to(b, { autoAlpha: 1, y: 0, stagger: 0.08, duration: 0.9, ease: 'expo.out', overwrite: true }),
  })

  // Angka statistik
  q('.strip .cnt').forEach((el) => {
    countUp(el, { scrollTrigger: { trigger: el, start: 'top 90%' } })
  })

  // Kalimat visi menyala per kata mengikuti scroll
  gsap.fromTo(q('.word'), { opacity: 0.14 }, {
    opacity: 1, stagger: 0.1, ease: 'none',
    scrollTrigger: { trigger: q('.statement h2')[0], start: 'top 80%', end: 'bottom 45%', scrub: true },
  })

  // Prioritas: grafik tergambar, bar skor terisi
  const tele = q('.tele-in')[0]
  const teleTl = gsap.timeline({ scrollTrigger: { trigger: tele, start: 'top 60%' } })
  teleTl
    .fromTo(q('.spark'), { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut' })
    .from(q('.prow .sbar i'), { scaleX: 0, stagger: 0.14, duration: 1.2, ease: 'expo.out' }, 0.2)
  q('.gnum .cnt').forEach((el) => countUp(el, { scrollTrigger: { trigger: tele, start: 'top 60%' } }))

  // Judul penutup
  gsap.from(q('.end .ln > span'), {
    yPercent: 115, stagger: 0.1, duration: 1.1, ease: 'expo.out',
    scrollTrigger: { trigger: q('.end-in')[0], start: 'top 75%' },
  })
}

function buildDesktop(q) {
  // Parallax hero: teks memudar, pulau turun lebih lambat, pakis naik lebih cepat
  const heroST = { trigger: q('.hero')[0], start: 'top top', end: 'bottom top', scrub: true }
  gsap.to(q('.hero-copy'), { y: -90, autoAlpha: 0, ease: 'none', scrollTrigger: { ...heroST, end: 'bottom 25%' } })
  gsap.to(q('.hero-art'), { y: 120, ease: 'none', scrollTrigger: heroST })
  gsap.to(q('.fern'), { y: -160, ease: 'none', scrollTrigger: heroST })

  // FEFO: section menempel, alur berjalan, batch terisi sesuai scroll
  const stepEls = q('.step')
  const bars = q('.batch .bar i')
  const chips = q('.batch .chip')
  const skip = q('.batch.skip')
  const big = q('.fefo-big .cnt')[0]
  const fill = q('.steps-fill')[0]
  const n = stepEls.length
  const counter = { v: 0 }
  const show = () => { big.textContent = Math.round(counter.v) }

  gsap.set(stepEls, { opacity: 0.25 })
  gsap.set(bars, { scaleX: 0 })
  gsap.set(chips, { scale: 0, autoAlpha: 0 })
  gsap.set(fill, { scaleX: 0 })
  gsap.set(skip, { opacity: 1 })
  big.textContent = '0'

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: q('.fefo-sec')[0], start: 'top top', end: '+=760', pin: true, scrub: 0.5, anticipatePin: 1 },
  })
  // langkah 1–5 menyala sampai "Distribusi FEFO"
  tl.to(fill, { scaleX: 4 / n, duration: 4 }, 0)
  stepEls.slice(0, 5).forEach((s, i) => tl.to(s, { opacity: 1, duration: 0.3 }, i))
  // batch terdekat kedaluwarsa diambil lebih dulu
  tl.to(bars[0], { scaleX: 1, duration: 1.5 }, 4.3)
    .to(counter, { v: batches[0].take, duration: 1.5, onUpdate: show }, 4.3)
    .to(chips[0], { scale: 1, autoAlpha: 1, duration: 0.4, ease: 'back.out(3)' }, 5.6)
    .to(bars[1], { scaleX: 1, duration: 1.5 }, 6)
    .to(counter, { v: batches[0].take + batches[1].take, duration: 1.5, onUpdate: show }, 6)
    .to(chips[1], { scale: 1, autoAlpha: 1, duration: 0.4, ease: 'back.out(3)' }, 7.3)
    .to(skip, { opacity: 0.45, duration: 0.5 }, 7.6)
  // lanjut ke langkah 6–7
  tl.to(fill, { scaleX: 1, duration: 2 }, 8)
  stepEls.slice(5).forEach((s, i) => tl.to(s, { opacity: 1, duration: 0.3 }, 8.6 + i))
  tl.to({}, { duration: 0.6 }) // jeda kecil sebelum lepas

  // Panel prioritas "membuka" saat masuk layar
  gsap.fromTo(q('.tele-in'), { clipPath: 'inset(7% 5% 7% 5% round 48px)' }, {
    clipPath: 'inset(0% 0% 0% 0% round 22px)', ease: 'none',
    scrollTrigger: { trigger: q('.tele')[0], start: 'top 95%', end: 'top 30%', scrub: true },
  })
}

function buildMobile(q) {
  gsap.from(q('.step'), {
    autoAlpha: 0, x: -16, stagger: 0.06, duration: 0.7, ease: 'expo.out',
    scrollTrigger: { trigger: q('.steps')[0], start: 'top 85%' },
  })
  const batchesEl = q('.batches')[0]
  gsap.timeline({ scrollTrigger: { trigger: batchesEl, start: 'top 80%' } })
    .from(q('.batch'), { autoAlpha: 0, y: 28, stagger: 0.12, duration: 0.8, ease: 'expo.out' })
    .from(q('.batch .bar i'), { scaleX: 0, stagger: 0.25, duration: 1, ease: 'power2.out' }, 0.3)
  q('.fefo-big .cnt').forEach((el) => countUp(el, { scrollTrigger: { trigger: el, start: 'top 85%' } }))
}

onMounted(() => {
  // Muat angka publik & daftar donasi terbaru dari backend (non-blocking, fallback jika offline)
  fetchSigraOverview()
    .then((ov) => {
      if (!ov) return
      const locs = ov.locations || []
      const poskoCount = locs.filter((l) => l.type === 'posko').length
      const gudangCount = locs.filter((l) => l.type === 'gudang').length
      const totalPengungsi = locs.reduce((s, l) => s + Number(l.refugees?.total || 0), 0)
      const dons = ov.donations || []
      if (poskoCount > 0) {
        liveCounts.value = {
          posko: poskoCount,
          gudang: gudangCount,
          pengungsi: totalPengungsi,
          donasi: dons.length,
        }
      }
      if (dons.length) publicDonations.value = dons
    })
    .catch(() => { /* fallback angka & sampel tetap tampil */ })

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!reduce) {
    lenis = new Lenis({ duration: 1.1 })
    lenis.on('scroll', ScrollTrigger.update)
    tickerFn = (t) => lenis.raf(t * 1000)
    gsap.ticker.add(tickerFn)
    gsap.ticker.lagSmoothing(0)
  }

  const q = gsap.utils.selector(root.value)
  mm = gsap.matchMedia(root.value)
  mm.add(
    {
      desktop: '(min-width: 901px) and (min-height: 700px)',
      motion: '(prefers-reduced-motion: no-preference)',
    },
    (ctx) => {
      const { desktop, motion } = ctx.conditions
      if (!motion) return
      buildCommon(q)
      if (desktop) buildDesktop(q)
      else buildMobile(q)
    }
  )
  document.fonts?.ready.then(() => ScrollTrigger.refresh())
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  mm?.revert()
  if (lenis) {
    gsap.ticker.remove(tickerFn)
    gsap.ticker.lagSmoothing(500, 33)
    lenis.destroy()
    lenis = null
  }
})
</script>

<template>
  <div ref="root" class="ml">
    <a href="#main-content" class="skip-link">Lewati ke konten utama</a>

    <!-- NAV -->
    <nav class="nav" aria-label="Navigasi utama">
      <a class="logo" href="#top" @click.prevent="jump('top')">
        <SigraLogo :size="26" />
        <span>SIGRA</span>
      </a>
      <div class="menu">
        <a href="#alur" @click.prevent="jump('alur')">Alur Distribusi</a>
        <a href="#prioritas" @click.prevent="jump('prioritas')">Prioritas</a>
        <a href="#fitur" @click.prevent="jump('fitur')">Fitur</a>
        <a href="#peran" @click.prevent="jump('peran')">Peran</a>
        <a href="#lacak" @click.prevent="jump('lacak')">Lacak Donasi</a>
      </div>
      <div class="nav-actions">
        <RouterLink v-if="auth.isLoggedIn" to="/dashboard" class="login-btn">Dashboard</RouterLink>
        <RouterLink v-else to="/login" class="login-btn">Masuk</RouterLink>
        <RouterLink to="/peta" class="cta" @click="mobileMenuOpen = false">
          <span>Peta 3D</span><span class="cta-box" aria-hidden="true">›</span>
        </RouterLink>
        <button
          type="button"
          class="menu-toggle"
          aria-controls="mobile-nav"
          :aria-expanded="mobileMenuOpen"
          :aria-label="mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'"
          @click="mobileMenuOpen = !mobileMenuOpen"
        >
          <X v-if="mobileMenuOpen" :size="20" aria-hidden="true" />
          <Menu v-else :size="20" aria-hidden="true" />
        </button>
      </div>
      <i class="progress" aria-hidden="true"></i>
    </nav>

    <!-- MOBILE DRAWER NAV -->
    <div
      v-show="mobileMenuOpen"
      id="mobile-nav"
      class="mobile-nav"
      role="region"
      aria-label="Menu navigasi seluler"
    >
      <a href="#alur" @click.prevent="jump('alur')">Alur Distribusi</a>
      <a href="#prioritas" @click.prevent="jump('prioritas')">Prioritas</a>
      <a href="#fitur" @click.prevent="jump('fitur')">Fitur</a>
      <a href="#peran" @click.prevent="jump('peran')">Peran</a>
      <a href="#lacak" @click.prevent="jump('lacak')">Lacak Donasi</a>
      <div class="mobile-nav-cta">
        <RouterLink v-if="auth.isLoggedIn" to="/dashboard" class="login-btn" @click="mobileMenuOpen = false">Dashboard</RouterLink>
        <RouterLink v-else to="/login" class="login-btn" @click="mobileMenuOpen = false">Masuk</RouterLink>
        <button type="button" class="cta solid" @click="goMap">
          <span>Buka peta 3D</span><span class="cta-box" aria-hidden="true">›</span>
        </button>
      </div>
    </div>

    <main id="main-content">
    <!-- HERO -->
    <header id="top" class="hero">
      <div class="hero-copy">
        <span class="chip">Siaga Segera · Indonesia</span>
        <h1>
          <span class="ln"><span>Logistik</span></span>
          <span class="ln"><span>bencana,</span></span>
          <span class="ln"><span class="hl">tepat sasaran.</span></span>
        </h1>
        <p class="lead">Stok, distribusi, dan donasi bencana Indonesia dalam satu platform terpadu.</p>
        <div class="hero-cta">
          <button type="button" class="cta solid" @click="goMap">
            <span>Buka peta 3D</span><span class="cta-box" aria-hidden="true">›</span>
          </button>
          <RouterLink v-if="auth.isLoggedIn" to="/dashboard" class="cta quiet">Dashboard {{ auth.firstName }}</RouterLink>
          <RouterLink v-else to="/daftar" class="cta quiet">Daftar donatur</RouterLink>
          <a href="#lacak" class="cta quiet" @click.prevent="jump('lacak')">Lacak donasi</a>
        </div>
        <div class="hud">
          <pre class="mono">CAKUPAN · INDONESIA
SISTEM LOGISTIK NASIONAL
LAT 0.5170° S · LON 117.145° E</pre>
        </div>
      </div>

      <div class="hero-art">
        <div class="island">
          <div class="float">
            <svg viewBox="0 0 1000 900" aria-hidden="true">
              <defs>
                <linearGradient id="sg-moss" x1="0" y1="0" x2="0.4" y2="1">
                  <stop offset="0" stop-color="#84a842" />
                  <stop offset="0.55" stop-color="#567530" />
                  <stop offset="1" stop-color="#2d4a26" />
                </linearGradient>
                <radialGradient id="sg-shadow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stop-color="#10291a" stop-opacity="0.24" />
                  <stop offset="60%" stop-color="#10291a" stop-opacity="0.1" />
                  <stop offset="100%" stop-color="#10291a" stop-opacity="0" />
                </radialGradient>
                <clipPath id="sg-clip"><path :d="islandD" /></clipPath>
              </defs>
              <ellipse class="shadow" cx="500" cy="852" rx="400" ry="54" fill="url(#sg-shadow)" />
              <path v-for="(c, i) in cliff" :key="i" :d="islandD" :fill="c.c" :transform="`translate(0 ${c.y})`" />
              <path :d="islandD" fill="url(#sg-moss)" />
              <g clip-path="url(#sg-clip)">
                <ellipse v-for="(b, i) in blobs" :key="i" :cx="b[0]" :cy="b[1]" :rx="b[2]" :ry="b[3]" :fill="b[4]" :opacity="b[5]" />
                <path v-for="(rv, i) in rivers" :key="i" :d="rv.d" :stroke="rv.c" :stroke-width="rv.w" fill="none" stroke-linecap="round" opacity="0.26" />
              </g>
              <path :d="islandD" fill="none" stroke="#c6f35c" stroke-opacity="0.55" stroke-width="2" />
              <template v-for="r in routes" :key="r.d">
                <path class="route-glow" :class="r.tone" :d="r.d" />
                <path class="route" :class="r.tone" :d="r.d" pathLength="1" />
                <circle class="truck" :class="r.tone" r="6.5" opacity="0">
                  <set attributeName="opacity" to="1" begin="2.4s" />
                  <animateMotion :path="r.d" :dur="r.dur" begin="2.4s" repeatCount="indefinite" calcMode="spline"
                    keyTimes="0;1" keySplines="0.45 0 0.55 1" />
                </circle>
              </template>
            </svg>
            <button
              v-for="p in pins"
              :key="p.id"
              type="button"
              class="pin"
              :class="[p.tone, { on: activePin === p.id, flip: p.x > 660 }]"
              :style="{ left: p.x / 10 + '%', top: p.y / 9 + '%' }"
              :aria-label="`${p.label}: ${p.value}`"
              :aria-pressed="activePin === p.id"
              @click="activePin = activePin === p.id ? null : p.id"
            >
              <span class="dot">+</span>
              <span class="tip"><b>{{ p.label }}</b><em class="mono">{{ p.value }}</em></span>
            </button>
          </div>
        </div>
        <svg class="fern" viewBox="0 0 720 460" aria-hidden="true">
          <defs>
            <linearGradient id="fg-back" x1="0" y1="1" x2="0.3" y2="0">
              <stop offset="0%" stop-color="#0f2317" />
              <stop offset="60%" stop-color="#1b3a25" />
              <stop offset="100%" stop-color="#2c5330" />
            </linearGradient>
            <linearGradient id="fg-mid" x1="0" y1="1" x2="0.4" y2="0">
              <stop offset="0%" stop-color="#16301f" />
              <stop offset="52%" stop-color="#2f5b2c" />
              <stop offset="100%" stop-color="#6b9637" />
            </linearGradient>
            <linearGradient id="fg-front" x1="0" y1="1" x2="0.5" y2="0">
              <stop offset="0%" stop-color="#1e4226" />
              <stop offset="55%" stop-color="#4e7e30" />
              <stop offset="100%" stop-color="#b4e64c" />
            </linearGradient>
          </defs>

          <g v-for="(f, i) in fronds" :key="i" :transform="`translate(${f.x} ${f.y}) rotate(${f.r})`"
            :opacity="f.layer === 'back' ? 0.42 : f.layer === 'mid' ? 0.9 : 1"
          >
            <g class="frond" :style="{ '--sway-d': f.swayD + 's', '--sway-delay': f.swayDelay + 's', '--sway-deg': f.swayDeg + 'deg' }">
              <path :d="f.stem" stroke="#142b1c" :stroke-width="f.layer === 'front' ? 2.8 : 3.6" fill="none" stroke-linecap="round" />
              <g v-for="(l, j) in f.leaves" :key="j" :transform="`translate(${l.x} ${l.y}) rotate(${l.rot})`">
                <path :d="l.d" :fill="f.grad" :opacity="l.alt ? 0.92 : 1" />
                <path v-if="f.layer === 'front'" :d="l.vein" stroke="#d8fa82" stroke-opacity="0.28" stroke-width="0.9" fill="none" stroke-linecap="round" />
              </g>
              <g :transform="`translate(${f.tip.px} ${f.tip.py}) rotate(${f.tip.ang})`">
                <path :d="f.tipPath" :fill="f.grad" />
              </g>
            </g>
          </g>
        </svg>
      </div>

      <button type="button" class="scroll-cue mono" @click="jump('angka')">
        <span>Scroll</span><i aria-hidden="true"></i>
      </button>
    </header>

    <!-- ANGKA -->
    <section id="angka" class="strip">
      <div v-for="s in stats" :key="s.label" class="strip-i" data-rv>
        <div class="strip-n"><span class="cnt" :data-to="s.to">{{ fmtNum(s.to) }}</span></div>
        <div class="strip-l">{{ s.label }}</div>
      </div>
    </section>

    <!-- VISI -->
    <section class="statement">
      <div class="visi-top">
        <div class="statement-copy">
          <span class="chip" data-rv>Visi SIGRA</span>
          <h2>
            <span v-for="(w, i) in statement" :key="i" class="word">{{ w }}&nbsp;</span>
          </h2>
        </div>

        <div class="visi-side" data-rv>
          <p class="visi-desc">
            Saat bencana terjadi, informasi stok, kebutuhan posko, dan donasi warga sering terpecah di banyak tempat. SIGRA menyatukannya dalam satu aliran data yang langsung bisa ditindaklanjuti.
          </p>
          <div class="visi-toggle" role="tablist" aria-label="Bandingkan alur kerja">
            <button
              type="button"
              role="tab"
              :aria-selected="visiMode === 'before'"
              :class="{ active: visiMode === 'before' }"
              @click="visiMode = 'before'"
            >
              Sebelum · Data tersebar
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="visiMode === 'sigra'"
              :class="{ active: visiMode === 'sigra' }"
              @click="visiMode = 'sigra'"
            >
              Dengan SIGRA
            </button>
          </div>
        </div>
      </div>

      <div class="visi-bento" data-rv>
        <!-- KIRI: DIAGRAM ALIRAN INTERAKTIF -->
        <article class="flow-card" :class="{ 'is-chaos': visiMode === 'before' }">
          <div class="flow-card-head">
            <span class="mono flow-tag">
              {{ visiMode === 'before' ? 'KONDISI LAMA · TERPECAH & LAMBAT' : 'ALIRAN TERPADU · REAL-TIME SIGRA' }}
            </span>
            <span class="flow-pill mono">
              {{ visiMode === 'before' ? '4 sumber terpisah' : '1 sumber kebenaran' }}
            </span>
          </div>

          <div class="flow-stage">
            <!-- Sumber kiri -->
            <div class="flow-col">
              <div v-for="src in visiSources" :key="src.label" class="flow-node is-src">
                <b>{{ src.label }}</b>
                <span class="mono">{{ visiMode === 'before' ? src.issue : 'Tersinkron' }}</span>
              </div>
            </div>

            <!-- Penghubung SVG + Hub SIGRA -->
            <div class="flow-mid">
              <svg class="flow-svg" viewBox="0 0 260 220" preserveAspectRatio="none" aria-hidden="true">
                <!-- Kiri ke tengah -->
                <path d="M0 28 C65 28, 75 110, 130 110" class="f-line" />
                <path d="M0 82 C65 82, 75 110, 130 110" class="f-line" />
                <path d="M0 138 C65 138, 75 110, 130 110" class="f-line" />
                <path d="M0 192 C65 192, 75 110, 130 110" class="f-line" />
                <!-- Tengah ke kanan -->
                <path d="M130 110 C185 110, 195 44, 260 44" class="f-line out" />
                <path d="M130 110 C185 110, 195 110, 260 110" class="f-line out" />
                <path d="M130 110 C185 110, 195 176, 260 176" class="f-line out" />
              </svg>
              <div class="flow-hub">
                <template v-if="visiMode === 'sigra'">
                  <SigraLogo :size="26" variant="on-dark" />
                  <span class="mono">SIGRA</span>
                </template>
                <template v-else>
                  <X :size="22" aria-hidden="true" />
                  <span class="mono">TERPUTUS</span>
                </template>
              </div>
            </div>

            <!-- Output kanan -->
            <div class="flow-col">
              <div v-for="out in visiOutputs" :key="out.label" class="flow-node is-out">
                <div class="flow-out-top">
                  <i class="flow-dot" :class="visiMode === 'before' ? 'warn' : out.tone" aria-hidden="true"></i>
                  <b>{{ out.label }}</b>
                </div>
                <span class="mono">{{ visiMode === 'before' ? 'Menunggu rekap manual' : out.meta }}</span>
              </div>
            </div>
          </div>

          <div class="flow-foot">
            <div class="flow-metric">
              <b>{{ visiMode === 'before' ? '6–12 jam' : '< 5 menit' }}</b>
              <span class="mono">Rekap stok &amp; kirim</span>
            </div>
            <div class="flow-metric">
              <b>{{ visiMode === 'before' ? 'Manual' : 'Otomatis' }}</b>
              <span class="mono">Urutan kedaluwarsa</span>
            </div>
            <div class="flow-metric">
              <b>{{ visiMode === 'before' ? 'Tertutup' : 'Publik' }}</b>
              <span class="mono">Pelacakan donasi</span>
            </div>
          </div>
        </article>

        <!-- KANAN: BENTO PERBANDINGAN + AKTIVITAS NYATA -->
        <div class="visi-right">
          <article class="ba-dark">
            <div class="ba-dark-head">
              <span class="chip">{{ visiMode === 'before' ? 'Masalah lapangan' : 'Solusi SIGRA' }}</span>
              <span class="mono ba-dark-sub">3 dampak utama</span>
            </div>
            <ul class="ba-list">
              <li v-for="c in comparisons" :key="c.topic">
                <X v-if="visiMode === 'before'" :size="15" :stroke-width="2" class="ba-ic is-warn" aria-hidden="true" />
                <CheckCircle2 v-else :size="16" :stroke-width="2" class="ba-ic is-ok" aria-hidden="true" />
                <div>
                  <strong>{{ c.topic }}</strong>
                  <p>{{ visiMode === 'before' ? c.before : c.after }}</p>
                </div>
              </li>
            </ul>
          </article>

          <article class="live-mini">
            <div class="live-mini-head">
              <span class="mono live-mini-lbl">Cuplikan transparansi terkini</span>
              <button type="button" class="live-mini-go mono" @click="jump('lacak')">Lacak ›</button>
            </div>
            <ul class="live-mini-list">
              <li v-for="d in publicDonations.slice(0, 3)" :key="d.code">
                <div>
                  <b>{{ fmtNum(d.qty) }} {{ d.unit }} {{ d.commodity }}</b>
                  <span>{{ d.target }}</span>
                </div>
                <span class="mono live-badge">{{ d.status }}</span>
              </li>
            </ul>
          </article>
        </div>
      </div>
    </section>

    <!-- ALUR DISTRIBUSI -->
    <section id="alur" class="sec fefo-sec">
      <div class="sec-head">
        <span class="chip" data-rv>Prioritas kedaluwarsa</span>
        <h2 data-rv>Yang cepat kedaluwarsa, keluar duluan.</h2>
      </div>

      <div class="steps-wrap">
        <i class="steps-fill" aria-hidden="true"></i>
        <ol class="steps">
          <li v-for="(s, i) in steps" :key="s" class="step">
            <span class="mono step-n">0{{ i + 1 }}</span>
            <span class="step-t">{{ s }}</span>
          </li>
        </ol>
      </div>

      <div class="fefo">
        <div class="fefo-info">
          <div class="fefo-big"><span class="cnt" data-to="600">600</span><small>dus air mineral</small></div>
          <span class="mono muted">Diambil otomatis dari batch terdekat kedaluwarsa · data contoh</span>
        </div>
        <div class="batches">
          <article v-for="b in batches" :key="b.code" class="batch" :class="{ pick: b.take > 0, skip: !b.take }">
            <div class="batch-top">
              <span class="mono">{{ b.code }}</span>
              <span v-if="b.take > 0" class="chip">Dipilih</span>
              <span v-else class="mono muted">Masih lama</span>
            </div>
            <div class="batch-exp">{{ b.left }}</div>
            <div class="bar"><i :style="{ width: (b.take / b.qty) * 100 + '%' }"></i></div>
            <div class="batch-n mono">{{ b.take }} / {{ b.qty }} dus</div>
          </article>
        </div>
      </div>
    </section>

    <!-- PRIORITAS -->
    <section id="prioritas" class="tele">
      <div class="tele-in">
        <div class="tele-l">
          <span class="chip" data-rv>Prioritas wilayah</span>
          <h2 data-rv>Yang paling butuh, dikirim lebih dulu.</h2>
          <ul class="factors" data-rv>
            <li v-for="f in factors" :key="f" class="mono">{{ f }}</li>
          </ul>
          <div class="gcard" data-rv>
            <span class="mono gnote">Pemenuhan logistik · 7 hari</span>
            <div class="gnum"><span class="cnt" data-to="84">84</span><small>% tersalur</small></div>
            <svg viewBox="0 0 220 70" aria-hidden="true">
              <polyline class="spark" pathLength="1" fill="none" stroke="#c6f35c" stroke-width="1.8" points="0,60 30,55 60,57 90,44 120,46 150,30 180,24 214,10" />
              <circle cx="214" cy="10" r="3.6" fill="#c6f35c" />
            </svg>
          </div>
        </div>

        <div class="tele-r">
          <div v-for="p in poskos" :key="p.name" class="prow" data-rv>
            <div class="prow-top">
              <span>{{ p.name }}</span>
              <span class="tag mono" :class="p.tone">{{ p.label }}</span>
            </div>
            <div class="sbar"><i :class="p.tone" :style="{ width: p.score + '%' }"></i></div>
            <div class="mono score">Skor {{ p.score.toFixed(1) }}</div>
          </div>
          <p class="mono gnote">Data contoh</p>
        </div>
      </div>
    </section>

    <!-- FITUR -->
    <section id="fitur" class="sec">
      <div class="sec-head">
        <span class="chip" data-rv>6 fitur</span>
        <h2 data-rv>Satu basis data, dari gudang sampai posko.</h2>
      </div>
      <div class="cards">
        <article v-for="f in features" :key="f.t" class="card" data-rv>
          <span class="card-ic" aria-hidden="true"><component :is="f.icon" :size="22" :stroke-width="1.8" /></span>
          <h3 class="card-t">{{ f.t }}</h3>
          <p class="card-d">{{ f.d }}</p>
        </article>
      </div>
    </section>

    <!-- PERAN -->
    <section id="peran" class="sec peran">
      <div class="sec-head">
        <span class="chip" data-rv>4 peran</span>
        <h2 data-rv>Tiap peran, datanya sendiri.</h2>
      </div>
      <div class="cards four">
        <RouterLink v-for="a in actors" :key="a.t" :to="a.to" class="card alt card-link" data-rv>
          <span class="card-ic" aria-hidden="true"><component :is="a.icon" :size="22" :stroke-width="1.8" /></span>
          <h3 class="card-t">{{ a.t }}</h3>
          <p class="card-d">{{ a.d }}</p>
          <span class="card-cta mono">
            <span>{{ a.cta }}</span>
            <ArrowRight :size="14" aria-hidden="true" />
          </span>
        </RouterLink>
      </div>
    </section>

    <!-- LACAK DONASI CEPAT (PUBLIK TANPA LOGIN) -->
    <section id="lacak" class="sec track-sec">
      <div class="track-box" data-rv>
        <div class="track-head">
          <span class="chip">Transparansi publik</span>
          <h2>Lacak kode donasi tanpa perlu masuk.</h2>
          <p class="track-sub">Masukkan kode donasi untuk memantau status bantuan secara real-time dari pengajuan hingga diterima posko.</p>
        </div>

        <form class="track-form" @submit.prevent="cariDonasi()">
          <label for="track-input" class="sr-only">Kode donasi</label>
          <div class="track-input-wrap">
            <Search :size="18" class="track-ic" aria-hidden="true" />
            <input
              id="track-input"
              v-model="trackCode"
              type="text"
              class="track-input"
              placeholder="Contoh: DON-2026-001"
              autocomplete="off"
            />
          </div>
          <button type="submit" class="cta solid">
            <span>Lacak sekarang</span><span class="cta-box" aria-hidden="true">›</span>
          </button>
        </form>

        <div class="track-samples">
          <span class="mono muted">Coba kode:</span>
          <button
            v-for="s in publicDonations.slice(0, 3)"
            :key="s.code"
            type="button"
            class="sample-pill mono"
            @click="cariDonasi(s.code)"
          >
            {{ s.code }}
          </button>
        </div>

        <p v-if="trackError" class="track-err" role="alert">{{ trackError }}</p>

        <div v-if="trackResult" class="track-card" role="status" aria-live="polite">
          <div class="track-card-top">
            <div>
              <span class="mono track-code">{{ trackResult.code }}</span>
              <h3>{{ fmtNum(trackResult.qty) }} {{ trackResult.unit }} {{ trackResult.commodity }}</h3>
              <p class="muted">Donatur: <b>{{ trackResult.donorName }}</b> · Tujuan: <b>{{ trackResult.target }}</b></p>
            </div>
            <span class="chip">{{ trackResult.status }}</span>
          </div>
          <ol class="track-steps" aria-label="Tahapan donasi">
            <li
              v-for="(lbl, idx) in DONATION_STAGES"
              :key="lbl"
              class="track-step"
              :class="{ done: idx <= (trackResult.stageIndex ?? 0), cur: idx === (trackResult.stageIndex ?? 0) }"
            >
              <CheckCircle2 :size="15" aria-hidden="true" />
              <span class="mono">{{ lbl }}</span>
            </li>
          </ol>
          <p v-if="trackResult.updatedAt" class="mono muted track-time">Terakhir diperbarui: {{ trackResult.updatedAt }}</p>
        </div>
      </div>
    </section>

    <!-- PENUTUP -->
    <section class="end">
      <div class="end-in">
        <span class="chip" data-rv>Peta diorama 3D</span>
        <h2>
          <span class="ln"><span>Pantau Indonesia</span></span>
          <span class="ln"><span>dari atas.</span></span>
        </h2>
        <button type="button" class="cta solid" data-rv @click="goMap">
          <span>Buka peta 3D</span><span class="cta-box" aria-hidden="true">›</span>
        </button>
      </div>
    </section>
    </main>

    <footer class="foot">
      <div class="foot-in">
        <div class="foot-top">
          <div class="foot-brand">
            <a class="logo foot-logo" href="#top" @click.prevent="jump('top')">
              <SigraLogo :size="36" />
              <span>SIGRA</span>
            </a>
            <p>
              Siaga Segera — Platform manajemen stok logistik, distribusi prioritas wilayah, dan transparansi donasi bencana di seluruh Indonesia.
            </p>
            <span class="foot-campus">Kampus UPI di Cibiru</span>
          </div>

          <div class="foot-team">
            <h3 class="foot-group">KELOMPOK 1 (RPL-3B)</h3>
            <ol class="foot-members">
              <li>Azka Athallah Asadul Usud</li>
              <li>Aurel Arta Ghani</li>
              <li>Muhammad Rayyan Firmansyah</li>
            </ol>
            <div class="foot-lecturer">
              Dosen Pengampu: <strong>DIAN ANGGRAINI, S.ST., M.T.</strong>
            </div>
          </div>
        </div>

        <div class="foot-bot">
          <p class="foot-disclaimer">
            Disclaimer Akademis: SIGRA dikembangkan semata-mata untuk memenuhi tugas proyek mata kuliah Basis Data (RL315), Program Studi Rekayasa Perangkat Lunak, Kampus UPI di Cibiru, Universitas Pendidikan Indonesia. Seluruh data bencana, stok gudang, posko, pengungsi, alur distribusi, dan donasi yang ditampilkan bersifat simulasi (data dummy) untuk keperluan akademis Kelompok 1 RPL-3B (2026).
          </p>
          <span class="foot-copy">© 2026 SIGRA</span>
        </div>
      </div>
    </footer>
  </div>
</template>

<style>
/* Offset sticky navbar agar fokus keyboard & anchor tidak tertutup (WCAG 2.2 AA) */
html { scroll-padding-top: 76px; }

/* Lenis smooth scroll */
html.lenis, html.lenis body { height: auto; }
.lenis.lenis-smooth { scroll-behavior: auto !important; }
.lenis.lenis-stopped { overflow: hidden; }
</style>

<style scoped>
.ml {
  --ink: #10291a; --ink2: #2c4434; --muted: #4b5d52;
  --mist: #e7ebe8; --stage: #dfe3e0; --paper: #f6f7f4;
  --lime: #c6f35c; --lime2: #a9dd3a; --lime-ink: #3d6e0d;
  --line: rgba(16, 41, 26, 0.12);
  --kritis: #d93829; --menipis: #b45309; --aman: #3d6e0d;
  --ease: cubic-bezier(0.2, 0.8, 0.2, 1);
  font-family: 'Inter Tight', system-ui, sans-serif;
  color: var(--ink); background: var(--mist);
  -webkit-font-smoothing: antialiased; overflow-x: clip;
}
.skip-link {
  position: fixed; left: 16px; top: -64px; z-index: 100;
  padding: 10px 16px; border-radius: 6px; background: var(--ink); color: #fff;
  font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 12px;
  text-decoration: none; transition: top 0.2s var(--ease);
}
.skip-link:focus { top: 12px; outline: 2px solid var(--lime); outline-offset: 2px; }
.ml *, .ml *::before, .ml *::after { box-sizing: border-box; }
.mono, .chip, .menu a, .cta, .tag, .login-btn {
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  text-transform: uppercase; letter-spacing: 0.14em; font-variant-numeric: tabular-nums;
}
.chip { display: inline-flex; align-items: center; height: 24px; padding: 0 10px; width: fit-content; background: var(--lime); color: var(--ink); border-radius: 3px; font-size: 11px; letter-spacing: 0.14em; }
.muted { color: var(--muted); }
h1, h2, h3, h4, p, ul { margin: 0; }

/* baris judul bertopeng untuk animasi naik */
.ln { display: block; overflow: hidden; padding-bottom: 0.08em; margin-bottom: -0.08em; }
.ln > span { display: inline-block; }
.word { display: inline-block; }

/* NAV */
.nav { position: fixed; top: 0; left: 0; right: 0; z-index: 50; height: 60px; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 0 clamp(16px, 3vw, 40px); background: rgba(246, 248, 245, 0.78); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); border-bottom: 1px solid var(--line); }
.progress { position: absolute; left: 0; right: 0; bottom: -1px; height: 2px; background: var(--lime2); transform: scaleX(0); transform-origin: left; }
.logo { display: flex; align-items: center; gap: 9px; color: var(--ink); text-decoration: none; font-weight: 500; letter-spacing: -0.02em; font-size: 18px; }
.menu { display: flex; gap: clamp(14px, 2.4vw, 34px); }
.menu a { position: relative; color: var(--ink); text-decoration: none; font-size: 11px; }
.menu a::after { content: ''; position: absolute; left: 0; right: 0; bottom: -5px; height: 2px; background: var(--lime2); transform: scaleX(0); transform-origin: right; transition: transform 0.35s var(--ease); }
.menu a:hover::after { transform: scaleX(1); transform-origin: left; }
.nav-actions { display: flex; align-items: center; gap: 14px; }
.login-btn { display: inline-flex; align-items: center; justify-content: center; min-height: 38px; padding: 0 16px; border: 1px solid var(--ink); border-radius: 5px; color: var(--ink); text-decoration: none; font-size: 11px; transition: background 0.25s, color 0.25s; }
.login-btn:hover { background: var(--ink); color: #fff; }
.menu-toggle {
  display: none; align-items: center; justify-content: center;
  width: 44px; height: 44px; padding: 0; border: 1px solid var(--line); border-radius: 6px;
  background: rgba(246, 248, 245, 0.9); color: var(--ink); cursor: pointer;
}
.mobile-nav {
  position: fixed; top: 60px; left: 0; right: 0; z-index: 49;
  display: grid; gap: 4px; padding: 14px clamp(16px, 4vw, 32px) 20px;
  background: rgba(246, 248, 245, 0.96); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
  border-bottom: 1px solid var(--line); box-shadow: 0 18px 40px rgba(16, 41, 26, 0.12);
}
.mobile-nav > a {
  display: flex; align-items: center; min-height: 44px; padding: 0 4px;
  font-family: 'JetBrains Mono', ui-monospace, monospace; text-transform: uppercase;
  letter-spacing: 0.14em; font-size: 12px; color: var(--ink); text-decoration: none;
  border-bottom: 1px solid var(--line);
}
.mobile-nav-cta { display: grid; gap: 10px; margin-top: 12px; }
.mobile-nav-cta .login-btn, .mobile-nav-cta .cta.solid { width: 100%; min-height: 44px; justify-content: space-between; padding: 0 12px 0 18px; }
.mobile-nav-cta .login-btn { justify-content: center; }

.cta { display: inline-flex; align-items: center; gap: 12px; padding: 0; border: 0; background: none; cursor: pointer; color: var(--ink); text-decoration: none; font-size: 11.5px; }
.cta-box { width: 20px; height: 20px; display: grid; place-items: center; border-radius: 3px; background: var(--lime); color: var(--ink); font-size: 15px; line-height: 1; transition: transform 0.3s var(--ease); }
.cta:hover .cta-box { transform: translateX(4px); }
.cta.solid { height: 48px; padding: 0 10px 0 20px; border-radius: 6px; background: var(--ink); color: #fff; transition: background 0.3s, transform 0.3s var(--ease); }
.cta.solid .cta-box { width: 28px; height: 28px; }
.cta.solid:hover { background: var(--ink2); transform: translateY(-2px); }
.cta.quiet { color: var(--ink2); background: linear-gradient(var(--lime2), var(--lime2)) left bottom / 100% 2px no-repeat; padding-bottom: 4px; transition: background-size 0.35s var(--ease); }
.cta.quiet:hover { background-size: 0% 2px; background-position: right bottom; }

/* HERO */
.hero {
  position: relative; min-height: 100vh; display: grid; grid-template-columns: 1fr 1.05fr; align-items: center; gap: clamp(16px, 3vw, 56px);
  padding: 96px clamp(20px, 5vw, 80px) 72px;
  background: repeating-radial-gradient(ellipse at 78% 46%, rgba(16, 41, 26, 0.045) 0 1px, transparent 1px 22px), radial-gradient(80% 70% at 70% 40%, #eef1ee, var(--stage) 75%);
}
.hero-copy { display: grid; gap: 26px; justify-items: start; position: relative; z-index: 2; will-change: transform, opacity; }
.hero h1 { font-weight: 500; font-size: clamp(52px, 7.4vw, 112px); line-height: 0.9; letter-spacing: -0.05em; }
.hl { padding: 0 0.04em; background: linear-gradient(transparent 60%, var(--lime) 60% 90%, transparent 90%) left / 100% 100% no-repeat; }
.lead { max-width: 34ch; font-size: clamp(16px, 1.45vw, 20px); line-height: 1.35; letter-spacing: -0.01em; color: var(--ink2); }
.hero-cta { display: flex; align-items: center; gap: 24px; flex-wrap: wrap; }
.hud { padding: 10px 14px; border-left: 2px solid var(--lime2); border-top: 2px solid var(--lime2); }
.hud pre { margin: 0; font-size: 11px; line-height: 1.7; color: var(--ink2); }

.hero-art { position: relative; will-change: transform; }
.island { position: relative; width: 100%; aspect-ratio: 10 / 9; contain: layout style; }
.float { position: absolute; inset: 0; will-change: transform; }
.float svg { width: 100%; height: 100%; display: block; overflow: visible; }
.route-glow { fill: none; stroke-width: 9; stroke-linecap: round; opacity: 0.16; }
.route-glow.red { stroke: var(--kritis); }
.route-glow.lime { stroke: var(--lime); }
.route { fill: none; stroke-width: 3.2; stroke-linecap: round; opacity: 0.95; }
.route.red { stroke: var(--kritis); }
.route.lime { stroke: var(--lime); }
.truck { stroke: #fff; stroke-width: 2.4; }
.truck.red { fill: var(--kritis); }
.truck.lime { fill: var(--lime); }
.fern {
  position: absolute;
  right: -6%;
  bottom: -9%;
  width: 54%;
  pointer-events: none;
  z-index: 3;
  overflow: visible;
  will-change: transform;
}
.frond {
  transform-box: fill-box;
  transform-origin: 50% 100%;
  animation: sway var(--sway-d, 5.5s) ease-in-out var(--sway-delay, 0s) infinite alternate;
}
@keyframes sway {
  from { transform: rotate(calc(var(--sway-deg, 2.2deg) * -1)); }
  to { transform: rotate(var(--sway-deg, 2.2deg)); }
}

.pin { position: absolute; width: 44px; height: 44px; margin: -22px 0 0 -22px; padding: 0; border: 0; background: none; display: grid; place-items: center; cursor: pointer; z-index: 2; }
.dot { position: relative; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--lime); color: var(--ink); font-size: 14px; line-height: 1; animation: ping 2.4s infinite; transition: transform 0.3s var(--ease); }
.pin:hover .dot, .pin.on .dot { transform: scale(1.2) rotate(90deg); }
.pin.kritis .dot { background: var(--kritis); color: #fff; animation-name: pingR; }
.pin.menipis .dot { background: var(--menipis); color: #fff; animation-name: pingA; }
.tip { position: absolute; left: 42px; top: 50%; transform: translate(-6px, -50%) scale(0.96); transform-origin: left; white-space: nowrap; padding: 8px 12px; border-radius: 10px; background: var(--paper); border: 1px solid var(--line); display: grid; gap: 2px; text-align: left; opacity: 0; pointer-events: none; transition: opacity 0.25s, transform 0.35s var(--ease); box-shadow: 0 10px 30px rgba(16, 41, 26, 0.12); }
.tip b { font-weight: 500; font-size: 13px; }
.tip em { font-style: normal; font-size: 11px; color: var(--lime-ink); }
.pin.flip .tip { left: auto; right: 42px; transform: translate(6px, -50%) scale(0.96); transform-origin: right; text-align: right; }
.pin.on, .pin:hover { z-index: 5; }
.pin.on .tip, .pin:hover .tip, .pin:focus-visible .tip { opacity: 1; transform: translate(0, -50%) scale(1); }
.pin.flip.on .tip, .pin.flip:hover .tip, .pin.flip:focus-visible .tip { transform: translate(0, -50%) scale(1); }
@keyframes ping { 0% { box-shadow: 0 0 0 0 rgba(198, 243, 92, 0.75); } 70%, 100% { box-shadow: 0 0 0 16px rgba(198, 243, 92, 0); } }
@keyframes pingR { 0% { box-shadow: 0 0 0 0 rgba(217, 56, 41, 0.55); } 70%, 100% { box-shadow: 0 0 0 16px rgba(217, 56, 41, 0); } }
@keyframes pingA { 0% { box-shadow: 0 0 0 0 rgba(217, 119, 6, 0.55); } 70%, 100% { box-shadow: 0 0 0 16px rgba(217, 119, 6, 0); } }

.scroll-cue { position: absolute; left: 0; right: 0; bottom: 22px; width: fit-content; margin: 0 auto; display: grid; justify-items: center; gap: 8px; padding: 0; border: 0; background: none; cursor: pointer; color: var(--muted); font-size: 11px; }
.scroll-cue i { position: relative; width: 1px; height: 38px; background: var(--line); overflow: hidden; }
.scroll-cue i::after { content: ''; position: absolute; left: 0; top: 0; width: 1px; height: 14px; background: var(--ink); animation: cue 1.8s var(--ease) infinite; }
@keyframes cue { from { transform: translateY(-14px); } to { transform: translateY(38px); } }

/* ANGKA */
.strip { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; padding: 44px clamp(20px, 5vw, 80px); background: var(--paper); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.strip-n { font-size: clamp(44px, 5.4vw, 80px); line-height: 1; font-weight: 500; letter-spacing: -0.05em; font-variant-numeric: tabular-nums; }
.strip-l { margin-top: 8px; font-size: 13px; color: var(--muted); }

/* VISI (BENTO INTERAKTIF) */
.statement {
  display: grid;
  gap: clamp(28px, 3.6vw, 48px);
  padding: clamp(64px, 7vw, 108px) clamp(20px, 5vw, 80px);
}
.visi-top {
  display: grid;
  grid-template-columns: 1.25fr 1fr;
  align-items: end;
  gap: clamp(24px, 4vw, 56px);
}
.statement-copy { display: grid; gap: 18px; justify-items: start; }
.statement h2 { font-weight: 500; font-size: clamp(34px, 4.4vw, 66px); line-height: 1.02; letter-spacing: -0.045em; max-width: 17ch; }

.visi-side { display: grid; gap: 18px; justify-items: start; }
.visi-desc { font-size: 15.5px; line-height: 1.55; color: var(--ink2); max-width: 48ch; }
.visi-toggle {
  display: inline-flex; padding: 4px; border-radius: 10px;
  background: rgba(16, 41, 26, 0.07); border: 1px solid var(--line); gap: 4px;
}
.visi-toggle button {
  height: 36px; padding: 0 14px; border: 0; border-radius: 7px; background: transparent;
  color: var(--ink2); font-family: inherit; font-size: 13px; font-weight: 500; cursor: pointer;
  transition: background 0.2s var(--ease), color 0.2s var(--ease);
}
.visi-toggle button.active { background: var(--ink); color: #fff; }

.visi-bento {
  display: grid;
  grid-template-columns: 1.38fr 1fr;
  gap: 16px;
  align-items: stretch;
}

/* Kiri: Diagram aliran interaktif */
.flow-card {
  display: grid;
  grid-template-rows: auto 1fr auto;
  gap: 24px;
  padding: 26px;
  border-radius: 22px;
  background: #fff;
  border: 1px solid var(--line);
  box-shadow: 0 14px 36px rgba(16, 41, 26, 0.05);
  transition: border-color 0.25s var(--ease), background 0.25s var(--ease);
}
.flow-card.is-chaos { background: #f4f5f3; border-color: rgba(217, 56, 41, 0.25); }
.flow-card-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; }
.flow-tag { font-size: 10.5px; color: var(--lime-ink); }
.flow-card.is-chaos .flow-tag { color: var(--kritis); }
.flow-pill {
  padding: 4px 10px; border-radius: 999px; font-size: 10px;
  background: var(--paper); border: 1px solid var(--line); color: var(--ink2);
}

.flow-stage {
  display: grid;
  grid-template-columns: minmax(135px, 1fr) minmax(130px, 1.15fr) minmax(160px, 1.15fr);
  align-items: center;
  gap: 0;
  min-height: 230px;
}
.flow-col { display: grid; gap: 10px; z-index: 2; }
.flow-node {
  padding: 10px 12px; border-radius: 12px; background: var(--paper);
  border: 1px solid var(--line); display: grid; gap: 3px;
  transition: border-color 0.25s, background 0.25s;
}
.flow-node b { font-size: 13px; font-weight: 500; color: var(--ink); line-height: 1.2; }
.flow-node span { font-size: 9.5px; color: var(--muted); letter-spacing: 0.08em; }
.flow-card:not(.is-chaos) .flow-node.is-out { background: #f7fce9; border-color: rgba(79, 138, 18, 0.3); }
.flow-card.is-chaos .flow-node.is-src { border-color: rgba(217, 56, 41, 0.28); }
.flow-card.is-chaos .flow-node span { color: var(--kritis); }
.flow-out-top { display: flex; align-items: center; gap: 7px; }
.flow-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.flow-dot.aman { background: var(--lime2); }
.flow-dot.kritis { background: var(--kritis); }
.flow-dot.menipis { background: var(--menipis); }
.flow-dot.warn { background: var(--kritis); opacity: 0.65; }

.flow-mid { position: relative; height: 100%; min-height: 210px; display: grid; place-items: center; }
.flow-svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.f-line { fill: none; stroke: rgba(47, 92, 10, 0.38); stroke-width: 2; stroke-linecap: round; transition: stroke 0.25s; }
.f-line.out { stroke: var(--lime-ink); stroke-width: 2.2; }
.flow-card.is-chaos .f-line { stroke: rgba(217, 56, 41, 0.45); stroke-dasharray: 5 5; }
.flow-hub {
  position: relative; z-index: 2; width: 84px; height: 84px; border-radius: 20px;
  background: var(--ink); color: #fff; border: 2px solid var(--lime);
  display: grid; place-content: center; justify-items: center; gap: 5px;
  box-shadow: 0 12px 28px rgba(16, 41, 26, 0.18);
  transition: background 0.25s, border-color 0.25s;
}
.flow-hub span { font-size: 9.5px; letter-spacing: 0.12em; color: var(--lime); }
.flow-card.is-chaos .flow-hub { background: #fff; color: var(--kritis); border-color: rgba(217, 56, 41, 0.45); box-shadow: none; }
.flow-card.is-chaos .flow-hub span { color: var(--kritis); }

.flow-foot {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;
  padding-top: 18px; border-top: 1px solid var(--line);
}
.flow-metric { display: grid; gap: 3px; }
.flow-metric b { font-size: clamp(18px, 1.8vw, 24px); font-weight: 500; letter-spacing: -0.03em; color: var(--ink); }
.flow-metric span { font-size: 10px; color: var(--muted); }

/* Kanan: Bento perbandingan gelap + cuplikan live */
.visi-right { display: grid; gap: 16px; }
.ba-dark {
  display: grid; gap: 18px; padding: 24px; border-radius: 22px;
  background: var(--ink); color: #fff;
}
.ba-dark-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.ba-dark-sub { font-size: 10px; color: rgba(255, 255, 255, 0.6); }
.ba-list { list-style: none; padding: 0; margin: 0; display: grid; gap: 14px; }
.ba-list li { display: grid; grid-template-columns: 18px 1fr; gap: 10px; align-items: start; }
.ba-ic { margin-top: 2px; flex-shrink: 0; }
.ba-ic.is-ok { color: var(--lime); }
.ba-ic.is-warn { color: #fca5a5; }
.ba-list strong { display: block; font-size: 14px; font-weight: 500; margin-bottom: 3px; color: #fff; }
.ba-list p { font-size: 13px; line-height: 1.45; color: rgba(255, 255, 255, 0.75); }

.live-mini {
  display: grid; gap: 14px; padding: 20px 22px; border-radius: 22px;
  background: var(--paper); border: 1px solid var(--line);
}
.live-mini-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.live-mini-lbl { font-size: 10px; color: var(--muted); }
.live-mini-go {
  border: 0; background: none; padding: 0; cursor: pointer;
  font-size: 10.5px; color: var(--lime-ink);
}
.live-mini-go:hover { text-decoration: underline; }
.live-mini-list { list-style: none; padding: 0; margin: 0; display: grid; gap: 10px; }
.live-mini-list li {
  display: flex; justify-content: space-between; align-items: center; gap: 12px;
  padding-top: 10px; border-top: 1px solid var(--line);
}
.live-mini-list li:first-child { padding-top: 0; border-top: 0; }
.live-mini-list b { display: block; font-size: 13.5px; font-weight: 500; color: var(--ink); }
.live-mini-list span { font-size: 12px; color: var(--muted); }
.live-badge {
  flex-shrink: 0; padding: 3px 8px; border-radius: 5px; font-size: 9.5px;
  background: #fff; border: 1px solid var(--line); color: var(--ink2);
}

/* SECTION UMUM */
.sec { padding: clamp(56px, 8vw, 120px) clamp(20px, 5vw, 80px); }
.sec-head { display: grid; gap: 18px; justify-items: start; margin-bottom: clamp(28px, 4vw, 52px); }
.sec-head h2, .tele h2, .end h2 { font-weight: 500; font-size: clamp(32px, 4.2vw, 62px); line-height: 1; letter-spacing: -0.045em; max-width: 18ch; }

/* ALUR FEFO */
.fefo-sec { min-height: 100vh; display: flex; flex-direction: column; justify-content: center; padding-top: 96px; padding-bottom: 48px; }
.fefo-sec .sec-head { margin-bottom: 28px; }
.fefo-sec .sec-head h2 { max-width: none; font-size: clamp(30px, 3.4vw, 52px); }
.steps-wrap { position: relative; margin-bottom: clamp(28px, 4vw, 48px); border-top: 1px solid var(--line); }
.steps-fill { position: absolute; left: 0; right: 0; top: -1px; height: 2px; background: var(--lime-ink); transform-origin: left; }
.steps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(7, 1fr); }
.step { display: grid; gap: 6px; padding: 16px 12px 0 0; position: relative; }
.step::before { content: ''; position: absolute; top: -4px; left: 0; width: 7px; height: 7px; border-radius: 50%; background: var(--lime-ink); }
.step-n { font-size: 11px; color: var(--lime-ink); }
.step-t { font-size: clamp(14px, 1.2vw, 17px); letter-spacing: -0.01em; line-height: 1.15; }

.fefo { display: grid; grid-template-columns: 1fr 1.2fr; gap: clamp(24px, 5vw, 80px); align-items: center; }
.fefo-info { display: grid; gap: 14px; }
.fefo-info .mono { font-size: 11px; max-width: 36ch; line-height: 1.6; }
.fefo-big { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; }
.fefo-big span { font-size: clamp(72px, 10vw, 160px); line-height: 0.9; font-weight: 500; letter-spacing: -0.06em; font-variant-numeric: tabular-nums; }
.fefo-big small { font-size: 15px; color: var(--muted); }
.batches { display: grid; gap: 10px; }
.batch { padding: 14px 18px; border-radius: 18px; background: var(--paper); border: 1px solid var(--line); display: grid; gap: 8px; }
.batch.pick { border-color: rgba(79, 138, 18, 0.45); }
.batch.skip { opacity: 0.45; }
.batch-top { display: flex; justify-content: space-between; align-items: center; font-size: 11px; }
.batch-exp { font-size: 16px; letter-spacing: -0.02em; }
.bar, .sbar { height: 6px; border-radius: 3px; background: rgba(16, 41, 26, 0.1); overflow: hidden; }
.bar i, .sbar i { display: block; height: 100%; border-radius: 3px; background: var(--lime2); transform-origin: left; }
.batch-n { font-size: 11px; color: var(--ink2); }

/* PRIORITAS (satu-satunya blok gelap) */
.tele { padding: 0 clamp(12px, 2vw, 32px); }
.tele-in { display: grid; grid-template-columns: 1fr 1fr; gap: clamp(28px, 5vw, 80px); padding: clamp(44px, 6vw, 96px) clamp(20px, 4vw, 64px); border-radius: 22px; color: #fff; background: radial-gradient(70% 60% at 20% 0%, #2c4434, transparent 70%), var(--ink); }
.tele-l { display: grid; gap: 22px; align-content: start; justify-items: start; }
.tele h2 { color: #fff; }
.factors { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
.factors li { padding: 6px 11px; border: 1px solid rgba(255, 255, 255, 0.22); border-radius: 999px; font-size: 11px; color: rgba(255, 255, 255, 0.85); }
.gcard { width: min(100%, 340px); padding: 20px; border-radius: 22px; display: grid; gap: 10px; background: rgba(246, 248, 245, 0.08); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); border: 1px solid rgba(255, 255, 255, 0.22); }
.gnote { font-size: 11px; color: rgba(255, 255, 255, 0.72); }
.gnum { display: flex; align-items: baseline; gap: 8px; }
.gnum span { font-size: 76px; line-height: 1; font-weight: 500; letter-spacing: -0.05em; color: var(--lime); font-variant-numeric: tabular-nums; }
.gnum small { font-size: 13px; color: rgba(255, 255, 255, 0.85); }
.gcard svg { width: 100%; height: 70px; overflow: visible; }
.tele-r { display: grid; gap: 22px; align-content: center; }
.prow { display: grid; gap: 8px; padding-top: 16px; border-top: 1px solid rgba(255, 255, 255, 0.16); }
.prow-top { display: flex; justify-content: space-between; align-items: center; font-size: 19px; letter-spacing: -0.02em; }
.tag { font-size: 11px; padding: 3px 9px; border-radius: 3px; color: #fff; }
.tag.kritis { background: var(--kritis); }
.tag.tinggi { background: var(--menipis); }
.tag.normal { background: var(--aman); }
.prow .sbar { background: rgba(255, 255, 255, 0.14); }
.sbar i.kritis { background: var(--kritis); }
.sbar i.tinggi { background: var(--menipis); }
.sbar i.normal { background: var(--lime2); }
.score { font-size: 11px; color: rgba(255, 255, 255, 0.78); }

/* KARTU FITUR & PERAN: selalu terbaca sekilas (scannable), hover memberi aksen visual */
.cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.cards.four { grid-template-columns: repeat(4, 1fr); }
.card {
  position: relative; display: flex; flex-direction: column; justify-content: flex-end; gap: 10px;
  min-height: clamp(210px, 18vw, 250px); padding: 84px 22px 22px; border: 1px solid var(--line); border-radius: 22px;
  background: var(--paper); color: var(--ink); text-align: left; overflow: hidden;
  transition: background 0.4s var(--ease), color 0.4s var(--ease), border-color 0.4s, transform 0.35s var(--ease);
}
.card.alt { background: #fff; }
.card-link { text-decoration: none; cursor: pointer; }
.card-cta {
  display: inline-flex; align-items: center; gap: 6px; margin-top: 6px;
  font-size: 10.5px; color: var(--lime-ink); transition: color 0.3s, gap 0.3s var(--ease);
}
.card-ic { position: absolute; top: 22px; left: 22px; width: 46px; height: 46px; display: grid; place-items: center; border-radius: 12px; background: var(--lime); color: var(--ink); transition: transform 0.5s cubic-bezier(0.3, 1.6, 0.5, 1); }
.card-t { font-size: clamp(20px, 1.8vw, 25px); font-weight: 500; line-height: 1.08; letter-spacing: -0.03em; }
.card-d { font-size: 14px; line-height: 1.45; color: var(--ink2); transition: color 0.35s var(--ease); }
@media (hover: hover) {
  .card:hover { background: var(--ink); color: #fff; border-color: transparent; transform: translateY(-2px); }
  .card:hover .card-d { color: rgba(255, 255, 255, 0.82); }
  .card:hover .card-cta { color: var(--lime); gap: 10px; }
  .card:hover .card-ic { transform: rotate(-8deg) scale(1.06); }
}

/* PERAN */
.peran { background: var(--paper); border-radius: 22px 22px 0 0; }

/* LACAK DONASI CEPAT */
.track-sec { background: var(--paper); padding-top: 12px; padding-bottom: clamp(44px, 6vw, 84px); }
.track-box {
  display: grid; gap: 20px; padding: clamp(24px, 4vw, 48px);
  border-radius: 22px; background: #fff; border: 1px solid var(--line);
  box-shadow: 0 14px 40px rgba(16, 41, 26, 0.05);
}
.track-head { display: grid; gap: 12px; justify-items: start; }
.track-head h2 { font-weight: 500; font-size: clamp(26px, 3vw, 42px); line-height: 1.05; letter-spacing: -0.04em; }
.track-sub { max-width: 56ch; font-size: 15px; line-height: 1.5; color: var(--ink2); }
.track-form { display: flex; flex-wrap: wrap; gap: 12px; align-items: stretch; }
.track-input-wrap { position: relative; flex: 1 1 280px; max-width: 440px; }
.track-ic { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); color: var(--muted); pointer-events: none; }
.track-input {
  width: 100%; height: 48px; padding: 0 16px 0 42px; border-radius: 6px;
  border: 1px solid var(--line); background: var(--paper); color: var(--ink);
  font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 13px; letter-spacing: 0.06em;
}
.track-input:focus { outline: 2px solid var(--lime-ink); outline-offset: 2px; background: #fff; }
.track-samples { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 11px; }
.sample-pill {
  min-height: 32px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--line);
  background: var(--paper); color: var(--ink); font-size: 10.5px; cursor: pointer;
  transition: background 0.2s, border-color 0.2s;
}
.sample-pill:hover { background: var(--lime); border-color: var(--lime2); }
.track-err { padding: 10px 14px; border-radius: 8px; background: #fee2e2; color: #991b1b; font-size: 13.5px; }
.track-card {
  display: grid; gap: 16px; padding: 20px; border-radius: 16px;
  background: var(--paper); border: 1px solid rgba(79, 138, 18, 0.35);
}
.track-card-top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 12px; }
.track-code { font-size: 11px; color: var(--lime-ink); }
.track-card-top h3 { font-size: 20px; font-weight: 500; margin: 4px 0; letter-spacing: -0.02em; }
.track-card-top p { font-size: 13.5px; }
.track-steps {
  list-style: none; margin: 0; padding: 0;
  display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px;
}
.track-step {
  display: flex; align-items: center; gap: 6px; padding: 8px 10px; border-radius: 8px;
  background: #fff; border: 1px solid var(--line); color: var(--muted); font-size: 10px;
}
.track-step.done { border-color: rgba(79, 138, 18, 0.45); color: var(--ink); background: #f2fce2; }
.track-step.cur { background: var(--lime); color: var(--ink); font-weight: 600; }
.track-time { font-size: 10.5px; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); border: 0; }

/* PENUTUP */
.end { background: var(--paper); padding: 0 clamp(12px, 2vw, 32px) 24px; }
.end-in { position: relative; overflow: hidden; display: grid; gap: 28px; justify-items: start; padding: clamp(56px, 8vw, 120px) clamp(20px, 4vw, 64px); border-radius: 22px; background: var(--mist); border: 1px solid var(--line); isolation: isolate; }
.end-in::before { content: ''; position: absolute; z-index: -1; width: 70%; aspect-ratio: 1; right: -15%; top: -40%; border-radius: 50%; background: radial-gradient(closest-side, rgba(198, 243, 92, 0.75), transparent); animation: drift 12s ease-in-out infinite alternate; }
@keyframes drift { from { transform: translate(0, 0) scale(1); } to { transform: translate(-30%, 25%) scale(1.15); } }
.end h2 { font-size: clamp(40px, 6vw, 96px); max-width: none; }

/* FOOTER AKADEMIS */
.foot {
  background: var(--paper);
  border-top: 1px solid var(--line);
  padding: 52px clamp(20px, 5vw, 80px) 36px;
  color: var(--ink2);
}
.foot-in { width: 100%; display: grid; gap: 36px; }
.foot-top {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 32px 64px;
}
.foot-brand { display: grid; gap: 14px; justify-items: start; align-content: start; }
.foot-logo { font-size: 22px; font-weight: 600; gap: 10px; }
.foot-brand p { max-width: 44ch; font-size: 15.5px; line-height: 1.6; color: var(--ink2); }
.foot-campus {
  display: inline-flex; align-items: center; height: 34px; padding: 0 16px;
  border-radius: 999px; background: rgba(16, 41, 26, 0.08);
  color: var(--ink); font-size: 13.5px; font-weight: 600;
}
.foot-team { display: grid; gap: 14px; align-content: start; min-width: min(100%, 480px); }
.foot-group {
  margin: 0; font-size: 14.5px; font-weight: 600; letter-spacing: 0.04em; color: var(--ink);
}
.foot-members {
  list-style: none; margin: 0; padding: 0;
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 32px;
  font-size: 15.5px; line-height: 1.5; color: var(--ink2);
}
.foot-lecturer {
  padding-top: 14px; border-top: 1px solid var(--line);
  font-size: 15px; color: var(--ink2);
}
.foot-lecturer strong { color: var(--ink); font-weight: 600; }

.foot-bot {
  display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 16px 32px;
  padding-top: 24px; border-top: 1px solid var(--line);
}
.foot-disclaimer {
  max-width: 82ch; font-size: 13.5px; line-height: 1.65; color: var(--muted);
}
.foot-copy { font-size: 14px; font-weight: 600; color: var(--muted); white-space: nowrap; }

@media (max-width: 900px) {
  .menu { display: none; }
  .menu-toggle { display: inline-flex; }
  .hero { grid-template-columns: 1fr; min-height: auto; padding-top: 88px; }
  .hero-art { max-width: 520px; width: 100%; margin: 0 auto; }
  .fern { width: 46%; right: -4%; bottom: -6%; }
  .scroll-cue { display: none; }
  .strip { grid-template-columns: repeat(2, 1fr); }
  .fefo-sec { min-height: 0; }
  .steps-fill { display: none; }
  .steps-wrap { border-top: 0; border-left: 1px solid var(--line); }
  .steps { grid-template-columns: 1fr; gap: 14px; }
  .step { grid-template-columns: 34px 1fr; padding: 0 0 0 16px; }
  .step::before { top: 5px; left: -4px; }
  .fefo, .tele-in, .visi-top, .visi-bento { grid-template-columns: 1fr; }
  .flow-stage { grid-template-columns: 1fr; gap: 16px; }
  .flow-mid { min-height: 92px; }
  .flow-svg { display: none; }
  .cards, .cards.four { grid-template-columns: repeat(2, 1fr); }
  .track-steps { grid-template-columns: repeat(2, 1fr); }
  .foot-top { grid-template-columns: 1fr; gap: 28px; }
  .foot-members { grid-template-columns: 1fr; }
}
@media (max-width: 520px) {
  .nav-actions .cta, .nav-actions .login-btn { display: none; }
  .cards, .cards.four, .flow-foot { grid-template-columns: 1fr; }
  .card { min-height: 176px; padding-top: 84px; }
}
@media (prefers-reduced-motion: reduce) {
  .dot, .frond, .end-in::before, .scroll-cue i::after { animation: none; }
  .truck { display: none; }
}
.cta:focus-visible, .pin:focus-visible, .menu a:focus-visible, .login-btn:focus-visible, .menu-toggle:focus-visible, .mobile-nav a:focus-visible, .scroll-cue:focus-visible, .card-link:focus-visible, .sample-pill:focus-visible, .foot a:focus-visible { outline: 2px solid var(--lime-ink); outline-offset: 3px; }
</style>
