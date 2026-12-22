<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import {
  Boxes, ClipboardList, Truck, Hourglass, BellRing, Gauge,
  ShieldCheck, Warehouse, Tent, HandHeart, Menu, X, Search, ArrowRight, CheckCircle2,
} from 'lucide-vue-next'
import { useAuthStore } from '../stores/auth'
import { fetchSigraOverview } from '../api/sigraApi'
import { KALIMANTAN_HOLES } from '../data/kalimantanGeo'
import SigraLogo from '../components/SigraLogo.vue'

const router = useRouter()
const auth = useAuthStore()
const activePin = ref(1)
const mobileMenuOpen = ref(false)
const entered = ref(false)

const goMap = () => {
  mobileMenuOpen.value = false
  router.push('/peta')
}

function jump(id) {
  mobileMenuOpen.value = false
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function onKeydown(e) {
  if (e.key === 'Escape' && mobileMenuOpen.value) mobileMenuOpen.value = false
}

/* ================= DATA ================= */
const steps = [
  'Barang masuk',
  'Stok per batch',
  'Permintaan posko',
  'Persetujuan admin',
  'Distribusi prioritas',
  'Konfirmasi terima',
  'Laporan audit',
]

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
  { icon: Boxes, t: 'Stok per batch', d: 'Setiap barang masuk dicatat per batch beserta tanggal kedaluwarsanya.' },
  { icon: ClipboardList, t: 'Permintaan posko', d: 'Posko mengajukan kebutuhan komoditas dan admin memverifikasi persetujuannya.' },
  { icon: Truck, t: 'Distribusi & transfer', d: 'Pengiriman stok ke posko atau antargudang tercatat dengan surat jalan resmi.' },
  { icon: Hourglass, t: 'Prioritas kedaluwarsa', d: 'Batch yang paling cepat kedaluwarsa otomatis dipilih keluar lebih dulu.' },
  { icon: BellRing, t: 'Peringatan stok', d: 'Notifikasi otomatis saat stok menipis atau mendekati batas kedaluwarsa.' },
  { icon: Gauge, t: 'Skor prioritas', d: 'Skor 0–100 membantu menentukan wilayah kritis yang dikirim lebih dulu.' },
]

const actors = [
  { icon: ShieldCheck, t: 'Admin BPBD', d: 'Menyetujui permintaan, menetapkan urutan prioritas, dan mengawasi seluruh data.', to: '/login', cta: 'Masuk portal admin' },
  { icon: Warehouse, t: 'Petugas gudang', d: 'Mencatat stok masuk, memproses distribusi, dan mengelola barang rusak.', to: '/login', cta: 'Masuk portal gudang' },
  { icon: Tent, t: 'Petugas posko', d: 'Mengajukan kebutuhan, konfirmasi penerimaan, dan pendataan pengungsi.', to: '/login', cta: 'Masuk portal posko' },
  { icon: HandHeart, t: 'Warga & donatur', d: 'Mengajukan donasi, melacak kode donasi, dan memantau penyaluran.', to: '/daftar', cta: 'Daftar donatur' },
]

const liveCounts = ref({
  posko: 12,
  gudang: 5,
  pengungsi: 2630,
  donasi: 28,
})

const stats = computed(() => [
  { value: liveCounts.value.posko, label: 'Posko aktif terpantau' },
  { value: liveCounts.value.gudang, label: 'Gudang logistik terhubung' },
  { value: liveCounts.value.pengungsi, label: 'Pengungsi terdata' },
  { value: liveCounts.value.donasi, label: 'Donasi warga terlacak' },
])

/* Lacak Donasi Cepat (publik tanpa login) */
const DONATION_STAGES = ['Diajukan', 'Diverifikasi', 'Masuk gudang', 'Didistribusikan', 'Diterima posko']
const SAMPLE_DONATIONS = [
  { code: 'DON-2026-001', donorName: 'Hendra Wijaya', commodity: 'Beras Medium', qty: 200, unit: 'kg', target: 'Posko GOR Segiri Samarinda', stageIndex: 4, status: 'Diterima posko', updatedAt: '2026-12-12 10:00' },
  { code: 'DON-2026-006', donorName: 'Nadia Putri', commodity: 'Selimut Tebal', qty: 150, unit: 'pcs', target: 'Posko Samarinda Seberang', stageIndex: 3, status: 'Didistribusikan', updatedAt: '2026-12-14 09:20' },
  { code: 'DON-2026-024', donorName: 'Hamba Allah (Anonim)', commodity: 'Popok Bayi', qty: 70, unit: 'pak', target: 'Posko Balai Kota Banjarmasin', stageIndex: 0, status: 'Diajukan', updatedAt: '2026-12-16 11:30' },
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
    trackError.value = 'Masukkan kode donasi terlebih dahulu.'
    return
  }
  const found = publicDonations.value.find((d) => String(d.code || '').toUpperCase() === query)
  if (!found) {
    trackResult.value = null
    trackError.value = `Kode donasi "${query}" tidak ditemukan.`
    return
  }
  trackResult.value = found
}

const fmtNum = (n) => Number(n || 0).toLocaleString('id-ID')

/* ================= PETA KALIMANTAN (HERO VISUAL) ================= */
const r1 = (n) => Math.round(n * 10) / 10
const SCALE = 86
const proj = (lon, lat) => [r1(62 + (lon - 108.8187) * SCALE), r1(40 + (4.401 - lat) * SCALE)]
const islandD = KALIMANTAN_HOLES
  .map((ring) => 'M' + ring.map(([lon, lat]) => proj(lon, lat).join(' ')).join('L') + 'Z')
  .join('')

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
  { id: 1, at: CITY.samarinda, label: 'Posko Samarinda', value: 'Skor 87.4 · Kritis', tone: 'kritis' },
  { id: 2, at: CITY.balikpapan, label: 'Gudang Balikpapan', value: '68% kapasitas', tone: 'aman' },
  { id: 3, at: CITY.banjarmasin, label: 'Gudang Banjarmasin', value: '82% kapasitas', tone: 'aman' },
  { id: 4, at: CITY.palangkaraya, label: 'Posko Sebangau', value: 'Skor 81.2 · Kritis', tone: 'kritis' },
  { id: 5, at: CITY.sintang, label: 'Posko Sintang', value: '58% terpenuhi', tone: 'menipis' },
  { id: 6, at: CITY.pontianak, label: 'Gudang Pontianak', value: '79% kapasitas', tone: 'aman' },
].map((p) => {
  const [x, y] = proj(...p.at)
  return { ...p, x, y }
})

const routes = [
  { d: curve([CITY.balikpapan, CITY.samarinda], 0.22), tone: 'red' },
  { d: curve([CITY.balikpapan, CITY.banjarmasin], 0.14), tone: 'lime' },
  { d: curve([CITY.banjarmasin, CITY.palangkaraya], -0.14), tone: 'red' },
  { d: curve([CITY.palangkaraya, CITY.sintang], 0.1), tone: 'lime' },
  { d: curve([CITY.pontianak, CITY.sintang], -0.12), tone: 'lime' },
]

const rivers = [
  { d: curve([[114.9, 0.75], [116.0, -0.1], [117.25, -0.55]], 0.1), w: 2 },
  { d: curve([[113.3, 1.0], [111.5, 0.15], [109.35, -0.05]], 0.08), w: 2.2 },
  { d: curve([[114.95, 0.3], [114.85, -1.5], [114.55, -3.3]], -0.06), w: 2 },
  { d: curve([[113.6, -0.6], [113.9, -2.0], [114.1, -3.25]], 0.06), w: 1.6 },
]

const mix = (a, b, t) => Math.round(a + (b - a) * t)
const cliff = Array.from({ length: 5 }, (_, i) => {
  const t = i / 4
  return { y: (i + 1) * 10, c: `rgb(${mix(44, 16, t)},${mix(68, 29, t)},${mix(52, 20, t)})` }
}).reverse()

const blobs = [
  [110.9, 0.4, 110, 60, '#84a842', 0.26], [112.8, -0.6, 130, 70, '#a9dd3a', 0.18], [115.0, 1.8, 90, 60, '#84a842', 0.24],
  [116.8, 1.1, 120, 70, '#a9dd3a', 0.16], [113.4, -2.5, 140, 60, '#84a842', 0.22], [117.4, 2.8, 80, 60, '#1f3a1c', 0.26],
  [111.6, -1.9, 90, 50, '#1f3a1c', 0.24], [115.6, -1.9, 90, 50, '#1f3a1c', 0.2],
].map(([lon, lat, ...rest]) => [...proj(lon, lat), ...rest])

function buildFrond({ x, y = 468, r, len, arch, count, maxW, grad, layer }) {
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
  const tipPath = 'M0 0 C-7 -10 -4 -22 0 -30 C4 -22 7 -10 0 0 Z'
  return { x, y, r, stem, leaves, tip, tipPath, grad, layer }
}

const fronds = [
  buildFrond({ x: 110, r: -34, len: 390, arch: -52, count: 11, maxW: 76, grad: 'url(#fg-back)', layer: 'back' }),
  buildFrond({ x: 560, r: 28, len: 365, arch: 46, count: 11, maxW: 72, grad: 'url(#fg-back)', layer: 'back' }),
  buildFrond({ x: 225, r: -20, len: 360, arch: -36, count: 13, maxW: 70, grad: 'url(#fg-mid)', layer: 'mid' }),
  buildFrond({ x: 455, r: 16, len: 335, arch: 38, count: 12, maxW: 66, grad: 'url(#fg-mid)', layer: 'mid' }),
  buildFrond({ x: 340, r: -4, len: 295, arch: -18, count: 12, maxW: 56, grad: 'url(#fg-front)', layer: 'front' }),
  buildFrond({ x: 635, r: 36, len: 270, arch: 30, count: 10, maxW: 52, grad: 'url(#fg-front)', layer: 'front' }),
]

onMounted(() => {
  requestAnimationFrame(() => { entered.value = true })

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
    .catch(() => {})

  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="lp" :class="{ ready: entered }">
    <a href="#main-content" class="skip-link">Lewati ke konten utama</a>

    <!-- NAVIGASI -->
    <nav class="nav" aria-label="Navigasi utama">
      <div class="nav-in">
        <a class="logo" href="#top" @click.prevent="jump('top')">
          <SigraLogo :size="24" />
          <span>SIGRA</span>
        </a>

        <div class="menu">
          <a href="#alur" @click.prevent="jump('alur')">Alur distribusi</a>
          <a href="#prioritas" @click.prevent="jump('prioritas')">Prioritas</a>
          <a href="#fitur" @click.prevent="jump('fitur')">Fitur</a>
          <a href="#peran" @click.prevent="jump('peran')">Peran</a>
          <a href="#lacak" @click.prevent="jump('lacak')">Lacak donasi</a>
        </div>

        <div class="nav-actions">
          <RouterLink v-if="auth.isLoggedIn" to="/dashboard" class="nav-quiet">Dashboard</RouterLink>
          <RouterLink v-else to="/login" class="nav-quiet">Masuk</RouterLink>
          <RouterLink to="/peta" class="btn-nav" @click="mobileMenuOpen = false">
            <span>Peta 3D</span>
            <ArrowRight :size="15" :stroke-width="1.5" aria-hidden="true" />
          </RouterLink>
          <button
            type="button"
            class="menu-toggle"
            aria-controls="mobile-nav"
            :aria-expanded="mobileMenuOpen"
            :aria-label="mobileMenuOpen ? 'Tutup menu' : 'Buka menu'"
            @click="mobileMenuOpen = !mobileMenuOpen"
          >
            <X v-if="mobileMenuOpen" :size="18" :stroke-width="1.5" aria-hidden="true" />
            <Menu v-else :size="18" :stroke-width="1.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </nav>

    <!-- MENU SELULER -->
    <div v-show="mobileMenuOpen" id="mobile-nav" class="mobile-nav" role="region" aria-label="Menu seluler">
      <a href="#alur" @click.prevent="jump('alur')">Alur distribusi</a>
      <a href="#prioritas" @click.prevent="jump('prioritas')">Prioritas</a>
      <a href="#fitur" @click.prevent="jump('fitur')">Fitur</a>
      <a href="#peran" @click.prevent="jump('peran')">Peran</a>
      <a href="#lacak" @click.prevent="jump('lacak')">Lacak donasi</a>
      <div class="mobile-nav-cta">
        <RouterLink v-if="auth.isLoggedIn" to="/dashboard" class="btn-secondary" @click="mobileMenuOpen = false">Dashboard</RouterLink>
        <RouterLink v-else to="/login" class="btn-secondary" @click="mobileMenuOpen = false">Masuk</RouterLink>
        <button type="button" class="btn-primary" @click="goMap">
          <span>Buka peta 3D</span>
          <ArrowRight :size="16" :stroke-width="1.5" aria-hidden="true" />
        </button>
      </div>
    </div>

    <main id="main-content">
      <!-- HERO -->
      <header id="top" class="hero">
        <div class="hero-in">
          <div class="hero-copy enter-1">
            <p class="eyebrow mono">Siaga Segera · Indonesia</p>
            <h1>Logistik bencana, tepat sasaran</h1>
            <p class="lead">Koordinasi stok gudang, pengiriman prioritas wilayah, dan pelacakan donasi bencana Indonesia dalam satu platform terpadu.</p>
            <div class="hero-cta">
              <button type="button" class="btn-primary" @click="goMap">
                <span>Buka peta 3D</span>
                <ArrowRight :size="16" :stroke-width="1.5" aria-hidden="true" />
              </button>
              <RouterLink v-if="auth.isLoggedIn" to="/dashboard" class="btn-secondary">Dashboard {{ auth.firstName }}</RouterLink>
              <RouterLink v-else to="/daftar" class="btn-secondary">Daftar donatur</RouterLink>
            </div>
            <div class="hero-meta mono">
              <span>Cakupan: Indonesia</span>
              <span>Koordinat aktif: 0.5170° S, 117.145° E</span>
            </div>
          </div>

          <div class="hero-art enter-2">
            <div class="island">
              <svg viewBox="0 0 1000 900" aria-hidden="true">
                <defs>
                  <linearGradient id="sg-moss" x1="0" y1="0" x2="0.4" y2="1">
                    <stop offset="0" stop-color="#84a842" />
                    <stop offset="0.55" stop-color="#567530" />
                    <stop offset="1" stop-color="#2d4a26" />
                  </linearGradient>
                  <radialGradient id="sg-shadow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stop-color="#10291a" stop-opacity="0.2" />
                    <stop offset="65%" stop-color="#10291a" stop-opacity="0.08" />
                    <stop offset="100%" stop-color="#10291a" stop-opacity="0" />
                  </radialGradient>
                  <clipPath id="sg-clip"><path :d="islandD" /></clipPath>
                </defs>
                <ellipse cx="500" cy="852" rx="390" ry="52" fill="url(#sg-shadow)" />
                <path v-for="(c, i) in cliff" :key="i" :d="islandD" :fill="c.c" :transform="`translate(0 ${c.y})`" />
                <path :d="islandD" fill="url(#sg-moss)" />
                <g clip-path="url(#sg-clip)">
                  <ellipse v-for="(b, i) in blobs" :key="i" :cx="b[0]" :cy="b[1]" :rx="b[2]" :ry="b[3]" :fill="b[4]" :opacity="b[5]" />
                  <path v-for="(rv, i) in rivers" :key="i" :d="rv.d" stroke="#a7d8e0" :stroke-width="rv.w" fill="none" stroke-linecap="round" opacity="0.24" />
                </g>
                <path :d="islandD" fill="none" stroke="#c6f35c" stroke-opacity="0.45" stroke-width="1.5" />
                <path v-for="r in routes" :key="r.d" class="route" :class="r.tone" :d="r.d" />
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
                <span class="dot" aria-hidden="true"></span>
                <span class="tip">
                  <b>{{ p.label }}</b>
                  <span class="tip-val mono">{{ p.value }}</span>
                </span>
              </button>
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
              <g
                v-for="(f, i) in fronds"
                :key="i"
                :transform="`translate(${f.x} ${f.y}) rotate(${f.r})`"
                :opacity="f.layer === 'back' ? 0.36 : f.layer === 'mid' ? 0.88 : 0.98"
              >
                <path :d="f.stem" stroke="#142b1c" :stroke-width="f.layer === 'front' ? 2.4 : 3.2" fill="none" stroke-linecap="round" />
                <g v-for="(l, j) in f.leaves" :key="j" :transform="`translate(${l.x} ${l.y}) rotate(${l.rot})`">
                  <path :d="l.d" :fill="f.grad" :opacity="l.alt ? 0.92 : 1" />
                  <path v-if="f.layer === 'front'" :d="l.vein" stroke="#d8fa82" stroke-opacity="0.24" stroke-width="0.9" fill="none" stroke-linecap="round" />
                </g>
                <g :transform="`translate(${f.tip.px} ${f.tip.py}) rotate(${f.tip.ang})`">
                  <path :d="f.tipPath" :fill="f.grad" />
                </g>
              </g>
            </svg>
          </div>
        </div>
      </header>

      <!-- ANGKA RINGKASAN -->
      <section id="angka" class="strip">
        <div class="wrap strip-grid">
          <div v-for="s in stats" :key="s.label" class="strip-item">
            <div class="strip-n">{{ fmtNum(s.value) }}</div>
            <div class="strip-l">{{ s.label }}</div>
          </div>
        </div>
      </section>

      <!-- VISI -->
      <section class="sec">
        <div class="wrap statement">
          <p class="eyebrow">Visi SIGRA</p>
          <h2>Dari data tersebar ke distribusi yang cepat, tepat, dan transparan</h2>
        </div>
      </section>

      <!-- ALUR DISTRIBUSI & PRIORITAS KEDALUWARSA -->
      <section id="alur" class="sec surface-paper">
        <div class="wrap">
          <div class="sec-head">
            <p class="eyebrow">Prioritas kedaluwarsa</p>
            <h2>Yang cepat kedaluwarsa, keluar duluan</h2>
          </div>

          <ol class="steps">
            <li v-for="(s, i) in steps" :key="s" class="step">
              <span class="step-n mono">0{{ i + 1 }}</span>
              <span class="step-t">{{ s }}</span>
            </li>
          </ol>

          <div class="fefo">
            <div class="fefo-info">
              <div class="fefo-big">
                <span>600</span>
                <small>dus air mineral</small>
              </div>
              <p class="muted">Sistem mengambil otomatis dari batch terdekat kedaluwarsa sebelum menyentuh stok yang masa simpannya masih panjang.</p>
            </div>

            <div class="batches">
              <article v-for="b in batches" :key="b.code" class="batch" :class="{ pick: b.take > 0, skip: !b.take }">
                <div class="batch-top">
                  <span class="mono batch-code">{{ b.code }}</span>
                  <span v-if="b.take > 0" class="status-pill pick">Dipilih</span>
                  <span v-else class="status-pill">Masih lama</span>
                </div>
                <div class="batch-exp">{{ b.left }}</div>
                <div class="bar"><i :style="{ width: (b.take / b.qty) * 100 + '%' }"></i></div>
                <div class="batch-n mono">{{ b.take }} / {{ b.qty }} dus</div>
              </article>
            </div>
          </div>
        </div>
      </section>

      <!-- PRIORITAS WILAYAH -->
      <section id="prioritas" class="sec">
        <div class="wrap">
          <div class="tele-in">
            <div class="tele-l">
              <p class="eyebrow on-dark">Prioritas wilayah</p>
              <h2>Yang paling butuh, dikirim lebih dulu</h2>
              <ul class="factors">
                <li v-for="f in factors" :key="f">{{ f }}</li>
              </ul>

              <div class="stat-dark">
                <span class="stat-dark-lbl">Pemenuhan logistik · 7 hari terakhir</span>
                <div class="stat-dark-num">
                  <span>84%</span>
                  <small>tersalur ke posko</small>
                </div>
                <svg viewBox="0 0 220 56" aria-hidden="true">
                  <line x1="0" y1="48" x2="220" y2="48" stroke="rgba(255,255,255,0.08)" stroke-width="1" />
                  <line x1="0" y1="24" x2="220" y2="24" stroke="rgba(255,255,255,0.08)" stroke-width="1" />
                  <polyline fill="none" stroke="#c6f35c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="0,48 30,44 60,46 90,34 120,36 150,22 180,18 214,8" />
                  <circle cx="214" cy="8" r="3.5" fill="#c6f35c" />
                </svg>
              </div>
            </div>

            <div class="tele-r">
              <div v-for="p in poskos" :key="p.name" class="prow">
                <div class="prow-top">
                  <span class="prow-name">{{ p.name }}</span>
                  <span class="tag" :class="p.tone">{{ p.label }}</span>
                </div>
                <div class="sbar"><i :class="p.tone" :style="{ width: p.score + '%' }"></i></div>
                <div class="score mono">Skor {{ p.score.toFixed(1) }} / 100</div>
              </div>
              <p class="tele-note">Contoh perhitungan skor prioritas wilayah aktif</p>
            </div>
          </div>
        </div>
      </section>

      <!-- FITUR -->
      <section id="fitur" class="sec">
        <div class="wrap">
          <div class="sec-head">
            <p class="eyebrow">Kemampuan utama</p>
            <h2>Satu sistem, dari gudang sampai posko</h2>
          </div>
          <div class="cards">
            <article v-for="f in features" :key="f.t" class="card">
              <span class="card-ic" aria-hidden="true">
                <component :is="f.icon" :size="18" :stroke-width="1.5" />
              </span>
              <h3 class="card-t">{{ f.t }}</h3>
              <p class="card-d">{{ f.d }}</p>
            </article>
          </div>
        </div>
      </section>

      <!-- PERAN -->
      <section id="peran" class="sec surface-paper">
        <div class="wrap">
          <div class="sec-head">
            <p class="eyebrow">Akses berbasis peran</p>
            <h2>Setiap peran memiliki ruang kerjanya sendiri</h2>
          </div>
          <div class="cards four">
            <RouterLink v-for="a in actors" :key="a.t" :to="a.to" class="card card-link">
              <span class="card-ic" aria-hidden="true">
                <component :is="a.icon" :size="18" :stroke-width="1.5" />
              </span>
              <h3 class="card-t">{{ a.t }}</h3>
              <p class="card-d">{{ a.d }}</p>
              <span class="card-cta">
                <span>{{ a.cta }}</span>
                <ArrowRight :size="15" :stroke-width="1.5" aria-hidden="true" />
              </span>
            </RouterLink>
          </div>
        </div>
      </section>

      <!-- LACAK DONASI -->
      <section id="lacak" class="sec surface-paper track-sec">
        <div class="wrap">
          <div class="track-box">
            <div class="track-head">
              <p class="eyebrow">Transparansi publik</p>
              <h2>Lacak kode donasi tanpa perlu masuk</h2>
              <p class="track-sub">Masukkan kode donasi untuk memantau status bantuan dari pengajuan hingga diterima posko.</p>
            </div>

            <form class="track-form" @submit.prevent="cariDonasi()">
              <label for="track-input" class="sr-only">Kode donasi</label>
              <div class="track-input-wrap">
                <Search :size="16" :stroke-width="1.5" class="track-ic" aria-hidden="true" />
                <input
                  id="track-input"
                  v-model="trackCode"
                  type="text"
                  class="track-input mono"
                  placeholder="DON-2026-001"
                  autocomplete="off"
                />
              </div>
              <button type="submit" class="btn-primary">
                <span>Lacak donasi</span>
                <ArrowRight :size="16" :stroke-width="1.5" aria-hidden="true" />
              </button>
            </form>

            <div class="track-samples">
              <span class="muted">Contoh kode:</span>
              <button
                v-for="s in publicDonations.slice(0, 3)"
                :key="s.code"
                type="button"
                class="sample-btn mono"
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
                <span class="status-pill pick">{{ trackResult.status }}</span>
              </div>
              <ol class="track-steps" aria-label="Tahapan donasi">
                <li
                  v-for="(lbl, idx) in DONATION_STAGES"
                  :key="lbl"
                  class="track-step"
                  :class="{ done: idx <= (trackResult.stageIndex ?? 0), cur: idx === (trackResult.stageIndex ?? 0) }"
                >
                  <CheckCircle2 :size="15" :stroke-width="1.5" aria-hidden="true" />
                  <span>{{ lbl }}</span>
                </li>
              </ol>
              <p v-if="trackResult.updatedAt" class="mono muted track-time">Diperbarui {{ trackResult.updatedAt }}</p>
            </div>
          </div>
        </div>
      </section>

      <!-- PENUTUP -->
      <section class="sec surface-paper end-sec">
        <div class="wrap">
          <div class="end-in">
            <div class="end-copy">
              <p class="eyebrow">Peta interaktif 3D</p>
              <h2>Pantau logistik Indonesia dari atas</h2>
            </div>
            <button type="button" class="btn-primary" @click="goMap">
              <span>Buka peta 3D</span>
              <ArrowRight :size="16" :stroke-width="1.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </main>

    <!-- FOOTER -->
    <footer class="foot">
      <div class="wrap">
        <div class="foot-grid">
          <div class="foot-brand">
            <a class="logo" href="#top" @click.prevent="jump('top')">
              <SigraLogo :size="22" />
              <span>SIGRA</span>
            </a>
            <p>Siaga Segera — Sistem koordinasi stok, distribusi prioritas, dan pelacakan donasi bencana di Indonesia.</p>
          </div>
          <div class="foot-col">
            <span class="foot-h">Navigasi</span>
            <a href="#alur" @click.prevent="jump('alur')">Alur distribusi</a>
            <a href="#prioritas" @click.prevent="jump('prioritas')">Prioritas wilayah</a>
            <a href="#lacak" @click.prevent="jump('lacak')">Lacak donasi</a>
            <RouterLink to="/peta">Peta interaktif 3D</RouterLink>
          </div>
          <div class="foot-col">
            <span class="foot-h">Portal akses</span>
            <RouterLink to="/login">Masuk petugas &amp; admin</RouterLink>
            <RouterLink to="/daftar">Daftar sebagai donatur</RouterLink>
          </div>
        </div>
        <div class="foot-bot">SIGRA · Siaga Segera · Manajemen Logistik Tanggap Darurat Indonesia</div>
      </div>
    </footer>
  </div>
</template>

<style>
html { scroll-behavior: smooth; scroll-padding-top: 72px; }
</style>

<style scoped>
.lp {
  --bg: #eff2ef;
  --paper: #f8faf8;
  --card: #ffffff;
  --raised: #e6ebe6;
  --ink: #10291a;
  --ink2: #33473a;
  --muted: #5a6d61;
  --line: rgba(16, 41, 26, 0.09);
  --line-strong: rgba(16, 41, 26, 0.16);
  --lime: #c6f35c;
  --lime2: #a9dd3a;
  --lime-ink: #2f5c0a;
  --kritis: #dc2626;
  --menipis: #b45309;
  --aman: #2f5c0a;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);

  font-family: 'Inter Tight', system-ui, sans-serif;
  color: var(--ink);
  background: var(--bg);
  -webkit-font-smoothing: antialiased;
  overflow-x: clip;
}
.lp *, .lp *::before, .lp *::after { box-sizing: border-box; }
h1, h2, h3, p, ul, ol { margin: 0; }
.mono { font-family: 'JetBrains Mono', ui-monospace, monospace; font-variant-numeric: tabular-nums; }
.muted { color: var(--muted); }
.wrap { max-width: 1200px; margin: 0 auto; padding: 0 24px; }
.surface-paper { background: var(--paper); }

/* Satu entrance halus pada load */
.enter-1, .enter-2 {
  opacity: 0;
  transform: translateY(10px);
  transition: opacity 0.4s var(--ease), transform 0.4s var(--ease);
}
.enter-2 { transition-delay: 0.06s; }
.lp.ready .enter-1, .lp.ready .enter-2 { opacity: 1; transform: translateY(0); }

.skip-link {
  position: fixed; left: 16px; top: -64px; z-index: 100;
  padding: 8px 16px; border-radius: 8px; background: var(--ink); color: #fff;
  font-size: 13px; text-decoration: none; transition: top 0.16s var(--ease);
}
.skip-link:focus { top: 12px; outline: 2px solid var(--lime); outline-offset: 2px; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); border: 0; }

/* NAVIGASI */
.nav {
  position: fixed; top: 0; left: 0; right: 0; z-index: 50; height: 64px;
  background: rgba(239, 242, 239, 0.92);
  border-bottom: 1px solid var(--line);
}
.nav-in {
  max-width: 1200px; height: 100%; margin: 0 auto; padding: 0 24px;
  display: flex; align-items: center; justify-content: space-between; gap: 24px;
}
.logo {
  display: inline-flex; align-items: center; gap: 8px;
  color: var(--ink); text-decoration: none; font-weight: 600; font-size: 16px; letter-spacing: -0.01em;
}
.menu { display: flex; align-items: center; gap: 28px; }
.menu a {
  color: var(--ink2); text-decoration: none; font-size: 14px; font-weight: 400;
  transition: color 0.15s var(--ease);
}
.menu a:hover { color: var(--ink); }
.nav-actions { display: flex; align-items: center; gap: 20px; }
.nav-quiet {
  color: var(--ink2); text-decoration: none; font-size: 14px; font-weight: 500;
  transition: color 0.15s var(--ease);
}
.nav-quiet:hover { color: var(--ink); }

.btn-nav {
  display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px;
  border-radius: 8px; background: var(--ink); color: #fff; text-decoration: none;
  font-size: 13px; font-weight: 500;
  transition: background-color 0.15s var(--ease), transform 0.12s var(--ease);
}
.btn-nav:hover { background: #1a3b27; }
.btn-nav:active { transform: scale(0.98); }

.menu-toggle {
  display: none; align-items: center; justify-content: center;
  width: 40px; height: 40px; padding: 0; border: 1px solid var(--line-strong); border-radius: 8px;
  background: var(--card); color: var(--ink); cursor: pointer;
}

.mobile-nav {
  position: fixed; top: 64px; left: 0; right: 0; z-index: 49;
  display: grid; gap: 4px; padding: 16px 24px 24px;
  background: var(--paper); border-bottom: 1px solid var(--line);
  box-shadow: 0 8px 24px rgba(16, 41, 26, 0.08);
}
.mobile-nav > a {
  display: flex; align-items: center; height: 40px;
  font-size: 14px; color: var(--ink); text-decoration: none;
  border-bottom: 1px solid var(--line);
}
.mobile-nav-cta { display: grid; gap: 8px; margin-top: 12px; }

/* TOMBOL */
.btn-primary, .btn-secondary {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  height: 44px; padding: 0 20px; border-radius: 8px; font-family: inherit;
  font-size: 14px; font-weight: 500; text-decoration: none; cursor: pointer;
  transition: background-color 0.15s var(--ease), border-color 0.15s var(--ease), transform 0.12s var(--ease);
}
.btn-primary { border: 1px solid transparent; background: var(--ink); color: #fff; }
.btn-primary:hover { background: #1a3b27; }
.btn-primary:active { transform: scale(0.98); }
.btn-secondary { border: 1px solid var(--line-strong); background: var(--card); color: var(--ink); }
.btn-secondary:hover { background: var(--raised); }
.btn-secondary:active { transform: scale(0.98); }

/* EYEBROW & TIPOGRAFI */
.eyebrow { font-size: 13px; font-weight: 500; color: var(--muted); line-height: 1.4; }
.eyebrow.on-dark { color: rgba(255, 255, 255, 0.65); }

/* HERO */
.hero { padding: 96px 0 64px; }
.hero-in {
  max-width: 1200px; margin: 0 auto; padding: 0 24px;
  display: grid; grid-template-columns: 1fr 1.12fr; align-items: center; gap: 48px;
  min-height: calc(100vh - 160px);
}
.hero-copy { display: grid; gap: 20px; justify-items: start; }
.hero h1 {
  font-size: clamp(44px, 5.4vw, 68px); line-height: 1.04;
  font-weight: 500; letter-spacing: -0.03em; max-width: 12ch;
}
.lead { max-width: 44ch; font-size: 18px; line-height: 1.5; color: var(--ink2); font-weight: 400; }
.hero-cta { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 4px; }
.hero-meta {
  display: flex; flex-wrap: wrap; gap: 8px 20px; margin-top: 12px; padding-top: 16px;
  border-top: 1px solid var(--line); font-size: 12px; color: var(--muted);
}

.hero-art { position: relative; }
.island { position: relative; width: 100%; aspect-ratio: 10 / 9; }
.island svg { width: 100%; height: 100%; display: block; overflow: visible; }
.route { fill: none; stroke-width: 2.8; stroke-linecap: round; }
.route.red { stroke: var(--kritis); }
.route.lime { stroke: var(--lime); }

.fern {
  position: absolute; right: -4%; bottom: -6%; width: 48%;
  pointer-events: none; z-index: 2; overflow: visible;
}

.pin {
  position: absolute; width: 40px; height: 40px; margin: -20px 0 0 -20px;
  padding: 0; border: 0; background: none; display: grid; place-items: center; cursor: pointer; z-index: 3;
}
.dot {
  width: 14px; height: 14px; border-radius: 50%; border: 2px solid #fff;
  background: var(--lime2); box-shadow: 0 2px 6px rgba(16, 41, 26, 0.25);
  transition: transform 0.15s var(--ease);
}
.pin.kritis .dot { background: var(--kritis); }
.pin.menipis .dot { background: var(--menipis); }
.pin:hover .dot, .pin.on .dot { transform: scale(1.25); }

.tip {
  position: absolute; left: 36px; top: 50%; transform: translateY(-50%);
  white-space: nowrap; padding: 8px 12px; border-radius: 8px;
  background: var(--card); border: 1px solid var(--line-strong);
  box-shadow: 0 8px 24px rgba(16, 41, 26, 0.08);
  display: grid; gap: 2px; text-align: left;
  opacity: 0; pointer-events: none; transition: opacity 0.16s var(--ease);
}
.tip b { font-weight: 500; font-size: 13px; color: var(--ink); }
.tip-val { font-size: 11px; color: var(--muted); }
.pin.flip .tip { left: auto; right: 36px; text-align: right; }
.pin.on, .pin:hover { z-index: 5; }
.pin.on .tip, .pin:hover .tip, .pin:focus-visible .tip { opacity: 1; }

/* STRIP ANGKA */
.strip { background: var(--paper); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); padding: 40px 0; }
.strip-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 24px; }
.strip-n { font-size: clamp(32px, 3.6vw, 44px); line-height: 1; font-weight: 500; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
.strip-l { margin-top: 8px; font-size: 13px; color: var(--muted); }

/* SEKSI UMUM */
.sec { padding: 80px 0; }
.sec-head { display: grid; gap: 8px; margin-bottom: 32px; }
.sec-head h2 { font-size: clamp(28px, 3.2vw, 40px); line-height: 1.12; font-weight: 500; letter-spacing: -0.025em; max-width: 24ch; }

.statement { display: grid; gap: 16px; }
.statement h2 { font-size: clamp(32px, 4.2vw, 52px); line-height: 1.08; font-weight: 500; letter-spacing: -0.03em; max-width: 20ch; }

/* ALUR DISTRIBUSI */
.steps {
  list-style: none; padding: 0; margin-bottom: 40px;
  display: grid; grid-template-columns: repeat(7, 1fr); gap: 12px;
  border-top: 1px solid var(--line); padding-top: 20px;
}
.step { display: grid; gap: 4px; align-content: start; }
.step-n { font-size: 12px; color: var(--lime-ink); }
.step-t { font-size: 14px; font-weight: 500; line-height: 1.3; color: var(--ink); }

.fefo { display: grid; grid-template-columns: 1fr 1.35fr; gap: 40px; align-items: center; }
.fefo-info { display: grid; gap: 12px; }
.fefo-info p { font-size: 15px; line-height: 1.55; max-width: 40ch; }
.fefo-big { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; }
.fefo-big span { font-size: clamp(56px, 6.4vw, 84px); line-height: 1; font-weight: 500; letter-spacing: -0.04em; font-variant-numeric: tabular-nums; }
.fefo-big small { font-size: 15px; color: var(--muted); }

.batches { display: grid; gap: 12px; }
.batch {
  padding: 16px 20px; border-radius: 12px; background: var(--card);
  border: 1px solid var(--line); display: grid; gap: 8px;
}
.batch.pick { border-color: rgba(47, 92, 10, 0.35); }
.batch.skip { opacity: 0.6; }
.batch-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.batch-code { font-size: 12px; color: var(--muted); }
.batch-exp { font-size: 15px; font-weight: 500; color: var(--ink); }
.batch-n { font-size: 12px; color: var(--ink2); }

.status-pill {
  display: inline-flex; align-items: center; height: 24px; padding: 0 8px;
  border-radius: 6px; font-size: 12px; font-weight: 500;
  background: var(--raised); color: var(--ink2);
}
.status-pill.pick { background: var(--lime); color: var(--ink); }

.bar, .sbar { height: 6px; border-radius: 4px; background: rgba(16, 41, 26, 0.08); overflow: hidden; }
.bar i, .sbar i { display: block; height: 100%; border-radius: 4px; background: var(--lime2); }

/* PRIORITAS WILAYAH (PANEL GELAP) */
.tele-in {
  display: grid; grid-template-columns: 1fr 1.1fr; gap: 48px;
  padding: 48px; border-radius: 16px; background: var(--ink); color: #f3f6f4;
}
.tele-l { display: grid; gap: 20px; align-content: start; justify-items: start; }
.tele-l h2 { font-size: clamp(28px, 3.2vw, 40px); line-height: 1.12; font-weight: 500; letter-spacing: -0.025em; color: #fff; max-width: 18ch; }
.factors { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
.factors li {
  padding: 4px 12px; border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 6px;
  font-size: 12px; color: rgba(255, 255, 255, 0.82);
}
.stat-dark {
  width: min(100%, 360px); padding: 20px; border-radius: 12px;
  background: #173423; border: 1px solid rgba(255, 255, 255, 0.1);
  display: grid; gap: 12px;
}
.stat-dark-lbl { font-size: 12px; color: rgba(255, 255, 255, 0.68); }
.stat-dark-num { display: flex; align-items: baseline; gap: 8px; }
.stat-dark-num span { font-size: 40px; line-height: 1; font-weight: 500; letter-spacing: -0.03em; color: var(--lime); font-variant-numeric: tabular-nums; }
.stat-dark-num small { font-size: 13px; color: rgba(255, 255, 255, 0.78); }
.stat-dark svg { width: 100%; height: 56px; overflow: visible; }

.tele-r { display: grid; gap: 16px; align-content: center; }
.prow { display: grid; gap: 8px; padding-top: 16px; border-top: 1px solid rgba(255, 255, 255, 0.1); }
.prow:first-child { padding-top: 0; border-top: 0; }
.prow-top { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.prow-name { font-size: 16px; font-weight: 500; color: #fff; }
.tag { font-size: 12px; font-weight: 500; padding: 2px 8px; border-radius: 6px; }
.tag.kritis { background: rgba(220, 38, 38, 0.22); color: #fca5a5; }
.tag.tinggi { background: rgba(217, 119, 6, 0.24); color: #fcd34d; }
.tag.normal { background: rgba(198, 243, 92, 0.18); color: var(--lime); }
.prow .sbar { background: rgba(255, 255, 255, 0.12); }
.sbar i.kritis { background: #ef4444; }
.sbar i.tinggi { background: #f59e0b; }
.sbar i.normal { background: var(--lime); }
.score { font-size: 12px; color: rgba(255, 255, 255, 0.68); }
.tele-note { font-size: 12px; color: rgba(255, 255, 255, 0.52); }

/* KARTU FITUR & PERAN */
.cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
.cards.four { grid-template-columns: repeat(4, 1fr); }
.card {
  display: flex; flex-direction: column; gap: 12px; padding: 24px;
  border-radius: 12px; background: var(--card); border: 1px solid var(--line);
  color: var(--ink); text-decoration: none;
  transition: border-color 0.15s var(--ease), background-color 0.15s var(--ease);
}
.card-ic {
  width: 36px; height: 36px; display: grid; place-items: center;
  border-radius: 8px; background: var(--bg); border: 1px solid var(--line); color: var(--ink2);
}
.card-t { font-size: 18px; font-weight: 500; line-height: 1.25; letter-spacing: -0.015em; }
.card-d { font-size: 14px; line-height: 1.5; color: var(--ink2); flex: 1; }
.card-link:hover { border-color: var(--line-strong); background: #fcfdfc; }
.card-cta {
  display: inline-flex; align-items: center; gap: 6px; margin-top: 4px;
  font-size: 13px; font-weight: 500; color: var(--lime-ink);
}

/* LACAK DONASI */
.track-sec { padding-top: 0; }
.track-box {
  display: grid; gap: 20px; padding: 32px; border-radius: 16px;
  background: var(--card); border: 1px solid var(--line);
}
.track-head { display: grid; gap: 8px; }
.track-head h2 { font-size: clamp(24px, 2.8vw, 32px); line-height: 1.15; font-weight: 500; letter-spacing: -0.02em; }
.track-sub { font-size: 15px; line-height: 1.5; color: var(--ink2); max-width: 56ch; }

.track-form { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
.track-input-wrap { position: relative; flex: 1 1 260px; max-width: 400px; }
.track-ic { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--muted); pointer-events: none; }
.track-input {
  width: 100%; height: 44px; padding: 0 12px 0 36px; border-radius: 8px;
  border: 1px solid var(--line-strong); background: var(--paper); color: var(--ink);
  font-size: 13px;
}
.track-input:focus { outline: 2px solid var(--lime-ink); outline-offset: 2px; background: var(--card); }

.track-samples { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 13px; }
.sample-btn {
  height: 32px; padding: 0 12px; border-radius: 6px; border: 1px solid var(--line);
  background: var(--paper); color: var(--ink); font-size: 12px; cursor: pointer;
  transition: background-color 0.15s var(--ease), border-color 0.15s var(--ease);
}
.sample-btn:hover { background: var(--raised); border-color: var(--line-strong); }

.track-err { padding: 12px 16px; border-radius: 8px; background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; font-size: 13px; }

.track-card {
  display: grid; gap: 16px; padding: 20px; border-radius: 12px;
  background: var(--paper); border: 1px solid var(--line-strong);
}
.track-card-top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 12px; }
.track-code { font-size: 12px; color: var(--lime-ink); }
.track-card-top h3 { font-size: 18px; font-weight: 500; margin: 4px 0; }
.track-card-top p { font-size: 13px; }
.track-steps { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
.track-step {
  display: flex; align-items: center; gap: 6px; padding: 8px 10px; border-radius: 8px;
  background: var(--card); border: 1px solid var(--line); color: var(--muted); font-size: 12px;
}
.track-step.done { border-color: rgba(47, 92, 10, 0.3); color: var(--ink); background: #f3fae6; }
.track-step.cur { background: var(--lime); border-color: var(--lime2); color: var(--ink); font-weight: 500; }
.track-time { font-size: 12px; }

/* PENUTUP */
.end-sec { padding-top: 0; padding-bottom: 64px; }
.end-in {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 24px;
  padding: 40px; border-radius: 16px; background: var(--bg); border: 1px solid var(--line);
}
.end-copy { display: grid; gap: 8px; }
.end-copy h2 { font-size: clamp(28px, 3.4vw, 40px); line-height: 1.1; font-weight: 500; letter-spacing: -0.025em; }

/* FOOTER */
.foot { background: var(--paper); border-top: 1px solid var(--line); padding: 48px 0 32px; color: var(--ink2); }
.foot-grid { display: grid; grid-template-columns: 1.6fr 1fr 1fr; gap: 32px; padding-bottom: 32px; }
.foot-brand { display: grid; gap: 12px; align-content: start; }
.foot-brand p { max-width: 38ch; font-size: 14px; line-height: 1.5; color: var(--muted); }
.foot-col { display: grid; gap: 8px; align-content: start; }
.foot-h { font-size: 13px; font-weight: 500; color: var(--ink); margin-bottom: 4px; }
.foot-col a { font-size: 14px; color: var(--muted); text-decoration: none; width: fit-content; transition: color 0.15s var(--ease); }
.foot-col a:hover { color: var(--ink); }
.foot-bot { padding-top: 20px; border-top: 1px solid var(--line); font-size: 12px; color: var(--muted); }

/* RESPONSIF */
@media (max-width: 960px) {
  .menu { display: none; }
  .menu-toggle { display: inline-flex; }
  .hero { padding: 88px 0 48px; }
  .hero-in { grid-template-columns: 1fr; min-height: auto; gap: 32px; }
  .hero-art { max-width: 520px; width: 100%; margin: 0 auto; }
  .strip-grid { grid-template-columns: repeat(2, 1fr); }
  .steps { grid-template-columns: repeat(2, 1fr); gap: 16px; }
  .fefo, .tele-in { grid-template-columns: 1fr; gap: 32px; }
  .tele-in { padding: 32px 24px; }
  .cards, .cards.four { grid-template-columns: repeat(2, 1fr); }
  .track-steps { grid-template-columns: repeat(2, 1fr); }
  .foot-grid { grid-template-columns: 1fr; gap: 24px; }
}
@media (max-width: 560px) {
  .nav-quiet, .btn-nav { display: none; }
  .sec { padding: 56px 0; }
  .cards, .cards.four { grid-template-columns: 1fr; }
  .track-box, .end-in { padding: 24px; }
}
@media (prefers-reduced-motion: reduce) {
  .enter-1, .enter-2 { opacity: 1; transform: none; transition: none; }
}

.btn-primary:focus-visible, .btn-secondary:focus-visible, .btn-nav:focus-visible,
.pin:focus-visible, .menu a:focus-visible, .nav-quiet:focus-visible,
.menu-toggle:focus-visible, .mobile-nav a:focus-visible, .card-link:focus-visible,
.sample-btn:focus-visible, .foot a:focus-visible {
  outline: 2px solid var(--lime-ink);
  outline-offset: 2px;
}
</style>
