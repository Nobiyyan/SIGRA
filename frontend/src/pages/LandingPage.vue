<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import {
  Boxes, ClipboardList, Truck, Hourglass, BellRing, Gauge,
  ShieldCheck, Warehouse, Tent, HandHeart, Plus,
} from 'lucide-vue-next'
import { useAuthStore } from '../stores/authStore.js'
import { KALIMANTAN_HOLES } from '../data/kalimantanGeo'

gsap.registerPlugin(ScrollTrigger)

const router = useRouter()
const auth = useAuthStore()
const isLoggedIn = computed(() => auth.isAuthenticated.value)
const firstName = computed(() => (auth.user.value?.nama_lengkap || '').split(' ')[0] || 'Akun')
const portalPath = computed(() => auth.defaultHomeForUser())
const goMap = () => router.push('/peta')
const root = ref(null)
const activePin = ref(1)
const openCard = ref(null)

let lenis = null
let tickerFn = null
let mm = null

function jump(id) {
  const el = document.getElementById(id)
  if (!el) return
  if (lenis) lenis.scrollTo(el, { offset: -60 })
  else el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

// Di perangkat sentuh, kartu dibuka dengan ketukan; di perangkat dengan kursor cukup hover.
function toggleCard(key) {
  if (!window.matchMedia('(hover: none)').matches) return
  openCard.value = openCard.value === key ? null : key
}

/* ================= DATA (contoh) ================= */
const steps = ['Barang masuk', 'Stok per batch', 'Permintaan', 'Persetujuan', 'Distribusi FEFO', 'Diterima', 'Laporan']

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
  { icon: Hourglass, t: 'Alokasi FEFO', d: 'Batch yang paling cepat kedaluwarsa otomatis diambil lebih dulu.' },
  { icon: BellRing, t: 'Peringatan stok', d: 'Notifikasi saat stok menipis atau batch hampir kedaluwarsa.' },
  { icon: Gauge, t: 'Skor prioritas', d: 'Skor 0–100 menentukan posko mana yang dikirimi lebih dulu.' },
]

const actors = [
  { icon: ShieldCheck, t: 'Admin BPBD', d: 'Menyetujui permintaan, menetapkan prioritas, dan mengawasi seluruh data.' },
  { icon: Warehouse, t: 'Petugas gudang', d: 'Mencatat stok masuk, memproses distribusi, dan mencatat disposal.' },
  { icon: Tent, t: 'Petugas posko', d: 'Mengajukan permintaan, konfirmasi penerimaan, dan data pengungsi.' },
  { icon: HandHeart, t: 'Warga & donatur', d: 'Berdonasi, melacak kode donasi, dan memantau transparansi.' },
]

const stats = [
  { to: 38, label: 'Provinsi cakupan' },
  { to: 16, label: 'Layanan terpadu' },
  { to: 4, label: 'Peran pengguna' },
  { to: 5, label: 'Tahap lacak donasi' },
]

const statement = 'Dari data tersebar ke distribusi yang cepat, tepat, dan transparan.'.split(' ')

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
  palangkaraya: [113.92, -2.21],
  banjarmasin: [114.59, -3.32],
  sintang: [111.49, 0.07],
}

const pins = [
  { id: 1, at: CITY.samarinda, label: 'Posko Samarinda', value: 'Skor 87.4 · kritis', tone: 'kritis' },
  { id: 2, at: CITY.palangkaraya, label: 'Posko Sebangau', value: 'Skor 81.2 · kritis', tone: 'kritis' },
  { id: 3, at: CITY.balikpapan, label: 'Gudang Balikpapan', value: '68% kapasitas', tone: 'aman' },
  { id: 4, at: CITY.sintang, label: 'Posko Sintang', value: '58% terpenuhi', tone: 'menipis' },
].map((p) => {
  const [x, y] = proj(...p.at)
  return { ...p, x, y }
})
const routes = [
  { d: curve([CITY.balikpapan, CITY.samarinda], 0.25), tone: 'red', dur: '2.6s' },
  { d: curve([CITY.banjarmasin, CITY.palangkaraya, CITY.sintang], 0.12), tone: 'lime', dur: '4.2s' },
]

/* sungai utama (perkiraan alur) */
const rivers = [
  { d: curve([[114.9, 0.75], [116.0, -0.1], [117.25, -0.55]], 0.1), w: 5, c: '#b6e4ec' }, // Mahakam
  { d: curve([[113.3, 1.0], [111.5, 0.15], [109.35, -0.05]], 0.08), w: 6, c: '#6eb4c2' }, // Kapuas
  { d: curve([[114.95, 0.3], [114.85, -1.5], [114.55, -3.3]], -0.06), w: 5, c: '#b6e4ec' }, // Barito
  { d: curve([[113.6, -0.6], [113.9, -2.0], [114.1, -3.25]], 0.06), w: 4, c: '#b6e4ec' }, // Kahayan
]
const mix = (a, b, t) => Math.round(a + (b - a) * t)
const cliff = Array.from({ length: 14 }, (_, i) => {
  const t = i / 13
  return { y: (i + 1) * 3.6, c: `rgb(${mix(44, 14, t)},${mix(68, 27, t)},${mix(52, 19, t)})` }
}).reverse()
/* petak hutan/vegetasi: [lon, lat, rx, ry, warna, opasitas] */
const blobs = [
  [110.9, 0.4, 110, 60, '#84a842', 0.32], [112.8, -0.6, 130, 70, '#a9dd3a', 0.22], [115.0, 1.8, 90, 60, '#84a842', 0.3],
  [116.8, 1.1, 120, 70, '#a9dd3a', 0.2], [113.4, -2.5, 140, 60, '#84a842', 0.28], [117.4, 2.8, 80, 60, '#1f3a1c', 0.3],
  [111.6, -1.9, 90, 50, '#1f3a1c', 0.28], [115.6, -1.9, 90, 50, '#1f3a1c', 0.25],
].map(([lon, lat, ...rest]) => [...proj(lon, lat), ...rest])

/* pakis */
const fronds = [
  { x: 120, r: -30, len: 330 }, { x: 330, r: -4, len: 250 }, { x: 520, r: 26, len: 300 },
].map((f) => ({
  ...f,
  leaves: Array.from({ length: 12 }, (_, i) => {
    const t = (i + 1) / 13
    return { y: -t * f.len, w: 74 * (1 - t * 0.7) }
  }),
}))

/* ================= ANIMASI =================
 * Tanpa JS atau dengan "reduce motion", semua elemen tampil di keadaan akhirnya:
 * GSAP hanya menyetel keadaan awal saat animasi benar-benar dijalankan. */
function countUp(el, vars = {}) {
  const o = { v: 0 }
  el.textContent = '0'
  return gsap.to(o, {
    v: Number(el.dataset.to),
    duration: 1.6,
    ease: 'power2.out',
    ...vars,
    onUpdate: () => { el.textContent = Math.round(o.v) },
  })
}

function buildCommon(q) {
  // Hero masuk
  gsap.timeline({ defaults: { ease: 'expo.out', duration: 1.1 } })
    .from(q('.hero .chip'), { autoAlpha: 0, y: 16, duration: 0.8 })
    .from(q('.hero .ln > span'), { yPercent: 115, stagger: 0.1 }, 0.1)
    .from(q('.hero .hl'), { backgroundSize: '0% 100%', duration: 1.2, ease: 'power3.inOut' }, 0.7)
    .from(q('.hero .lead, .hero-cta, .hud, .scroll-cue'), { autoAlpha: 0, y: 20, stagger: 0.08, duration: 0.9 }, 0.5)
    .from(q('.island'), { autoAlpha: 0, scale: 0.9, y: 40, duration: 1.5 }, 0.15)
    .from(q('.fern'), { yPercent: 35, autoAlpha: 0, duration: 1.5 }, 0.35)
    .fromTo(q('.route'), { strokeDasharray: 1, strokeDashoffset: 1 },
      { strokeDashoffset: 0, duration: 1.3, ease: 'power2.inOut', stagger: 0.25 }, 0.9)
    .from(q('.pin'), { scale: 0, autoAlpha: 0, duration: 0.6, ease: 'back.out(2.5)', stagger: 0.12 }, 1.1)

  gsap.to(q('.float'), { y: -14, duration: 3.2, ease: 'sine.inOut', yoyo: true, repeat: -1 })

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
    scrollTrigger: { trigger: q('.fefo-sec')[0], start: 'top top', end: '+=1900', pin: true, scrub: 0.6, anticipatePin: 1 },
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
})

onBeforeUnmount(() => {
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
    <!-- NAV -->
    <nav class="nav">
      <a class="logo" href="#top" @click.prevent="jump('top')">
        <svg viewBox="0 0 256 256" width="26" height="26" aria-hidden="true">
          <path d="M128 12 L228.5 70 L228.5 186 L128 244 L27.5 186 L27.5 70 Z M204 79.9 L128 36 L52 79.9 L52 99.1 L168.7 166.5 L128 190 L52 146.1 L52 176.1 L128 220 L204 176.1 L204 156.9 L87.3 89.5 L128 66 L204 109.9 Z" fill="currentColor" fill-rule="evenodd" />
          <path d="M204 79.9 L128 36 L52 79.9 L52 99.1 L168.7 166.5 L128 190 L52 146.1 L52 176.1 L128 220 L204 176.1 L204 156.9 L87.3 89.5 L128 66 L204 109.9 Z" fill="#c6f35c" />
        </svg>
        <span>SIGRA</span>
      </a>
      <div class="menu">
        <a href="#peta3d" @click.prevent="jump('peta3d')">Peta 3D</a>
        <a href="#alur" @click.prevent="jump('alur')">Cara Kerja</a>
        <a href="#prioritas" @click.prevent="jump('prioritas')">Prioritas</a>
        <a href="#fitur" @click.prevent="jump('fitur')">Fitur</a>
        <a href="#peran" @click.prevent="jump('peran')">Peran</a>
      </div>
      <div class="nav-actions">
        <RouterLink v-if="isLoggedIn" :to="portalPath" class="login-btn">Portal</RouterLink>
        <RouterLink v-else to="/login" class="login-btn">Masuk</RouterLink>
        <a class="cta" href="/peta" @click.prevent="goMap">
          <span>Peta 3D</span><span class="cta-box">›</span>
        </a>
      </div>
      <i class="progress" aria-hidden="true"></i>
    </nav>

    <!-- HERO -->
    <header id="top" class="hero">
      <div class="hero-copy">
        <span class="chip">Siaga Segera · Kalimantan</span>
        <h1>
          <span class="ln"><span>Logistik</span></span>
          <span class="ln"><span>bencana,</span></span>
          <span class="ln"><span class="hl">tepat sasaran.</span></span>
        </h1>
        <p class="lead">Stok, distribusi, dan donasi bencana Kalimantan dalam satu basis data.</p>
        <div class="hero-cta">
          <button type="button" class="cta solid" @click="goMap">
            <span>Buka peta 3D</span><span class="cta-box">›</span>
          </button>
          <RouterLink v-if="isLoggedIn" :to="portalPath" class="cta quiet">Portal {{ firstName }}</RouterLink>
          <template v-else>
            <RouterLink to="/login" class="cta quiet">Masuk</RouterLink>
            <RouterLink to="/login?mode=register" class="cta quiet">Daftar donatur</RouterLink>
          </template>
        </div>
        <div class="hud">
          <pre class="mono">LAT  0.5170° S
LON 117.145° E
DATA CONTOH</pre>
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
                <clipPath id="sg-clip"><path :d="islandD" /></clipPath>
                <filter id="sg-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="22" /></filter>
              </defs>
              <ellipse class="shadow" cx="500" cy="850" rx="380" ry="40" fill="#10291a" opacity="0.2" filter="url(#sg-blur)" />
              <path v-for="(c, i) in cliff" :key="i" :d="islandD" :fill="c.c" :transform="`translate(0 ${c.y})`" />
              <path :d="islandD" fill="url(#sg-moss)" />
              <g clip-path="url(#sg-clip)">
                <ellipse v-for="(b, i) in blobs" :key="i" :cx="b[0]" :cy="b[1]" :rx="b[2]" :ry="b[3]" :fill="b[4]" :opacity="b[5]" />
                <path v-for="(rv, i) in rivers" :key="i" :d="rv.d" :stroke="rv.c" :stroke-width="rv.w" fill="none" stroke-linecap="round" opacity="0.85" />
              </g>
              <path :d="islandD" fill="none" stroke="#c6f35c" stroke-opacity="0.55" stroke-width="2" />
              <template v-for="r in routes" :key="r.d">
                <path class="route" :class="r.tone" :d="r.d" pathLength="1" />
                <circle class="truck" :class="r.tone" r="9" opacity="0">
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
              :class="[p.tone, { on: activePin === p.id, flip: p.x > 700 }]"
              :style="{ left: p.x / 10 + '%', top: p.y / 9 + '%' }"
              :aria-label="`${p.label}: ${p.value}`"
              @click="activePin = activePin === p.id ? null : p.id"
            >
              <span class="dot">+</span>
              <span class="tip"><b>{{ p.label }}</b><em class="mono">{{ p.value }}</em></span>
            </button>
          </div>
        </div>
        <svg class="fern" viewBox="0 0 640 420" aria-hidden="true">
          <g v-for="(f, i) in fronds" :key="i" :transform="`translate(${f.x} 430) rotate(${f.r})`">
            <g class="frond" :style="{ '--sway-d': 4 + i * 0.7 + 's', '--sway-delay': -i * 1.3 + 's' }">
              <path :d="`M0 0 Q${f.r * 0.5} ${-f.len / 2} 0 ${-f.len}`" stroke="#17291f" stroke-width="5" fill="none" />
              <g v-for="(l, j) in f.leaves" :key="j" :transform="`translate(0 ${l.y})`">
                <ellipse :cx="l.w / 2 + 4" cy="0" :rx="l.w / 2" ry="9" transform="rotate(-34)" :fill="j % 2 ? '#2d4a26' : '#243b2d'" />
                <ellipse :cx="-l.w / 2 - 4" cy="0" :rx="l.w / 2" ry="9" transform="rotate(34)" :fill="j % 2 ? '#243b2d' : '#2d4a26'" />
              </g>
            </g>
          </g>
        </svg>
      </div>

      <button type="button" class="scroll-cue mono" @click="jump('angka')">
        <span>Gulir</span><i aria-hidden="true"></i>
      </button>
    </header>

    <!-- ANGKA -->
    <section id="angka" class="strip">
      <div v-for="s in stats" :key="s.label" class="strip-i" data-rv>
        <div class="strip-n"><span class="cnt" :data-to="s.to">{{ s.to }}</span></div>
        <div class="strip-l">{{ s.label }}</div>
      </div>
    </section>

    <!-- VISI -->
    <section class="statement">
      <span class="chip" data-rv>Visi SIGRA</span>
      <h2>
        <span v-for="(w, i) in statement" :key="i" class="word">{{ w }}&nbsp;</span>
      </h2>
    </section>

    <!-- ALUR FEFO -->
    <section id="alur" class="sec fefo-sec">
      <div class="sec-head">
        <span class="chip" data-rv>Alur FEFO</span>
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
        <button v-for="f in features" :key="f.t" type="button" class="card" :class="{ open: openCard === f.t }"
          :aria-expanded="openCard === f.t" data-rv @click="toggleCard(f.t)">
          <span class="card-ic"><component :is="f.icon" :size="22" :stroke-width="1.8" /></span>
          <span class="card-plus" aria-hidden="true"><Plus :size="14" /></span>
          <span class="card-t">{{ f.t }}</span>
          <span class="card-d"><span>{{ f.d }}</span></span>
        </button>
      </div>
    </section>

    <!-- PERAN -->
    <section id="peran" class="sec peran">
      <div class="sec-head">
        <span class="chip" data-rv>4 peran</span>
        <h2 data-rv>Tiap peran, datanya sendiri.</h2>
      </div>
      <div class="cards four">
        <button v-for="a in actors" :key="a.t" type="button" class="card alt" :class="{ open: openCard === a.t }"
          :aria-expanded="openCard === a.t" data-rv @click="toggleCard(a.t)">
          <span class="card-ic"><component :is="a.icon" :size="22" :stroke-width="1.8" /></span>
          <span class="card-plus" aria-hidden="true"><Plus :size="14" /></span>
          <span class="card-t">{{ a.t }}</span>
          <span class="card-d"><span>{{ a.d }}</span></span>
        </button>
      </div>
    </section>

    <!-- PENUTUP -->
    <section class="end">
      <div class="end-in">
        <span class="chip" data-rv>Peta diorama 3D</span>
        <h2>
          <span class="ln"><span>Lihat Kalimantan</span></span>
          <span class="ln"><span>dari atas.</span></span>
        </h2>
        <button type="button" class="cta solid" data-rv @click="goMap">
          <span>Buka peta 3D</span><span class="cta-box">›</span>
        </button>
      </div>
      <footer class="foot mono">SIGRA · Siaga Segera · Sistem Penyaluran Bantuan Bencana Indonesia</footer>
    </section>
  </div>
</template>

<style>
@import url('https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500&family=JetBrains+Mono:wght@400;500&display=swap');

/* Lenis smooth scroll */
html.lenis, html.lenis body { height: auto; }
.lenis.lenis-smooth { scroll-behavior: auto !important; }
.lenis.lenis-stopped { overflow: hidden; }
</style>

<style scoped>
.ml {
  --ink: #10291a; --ink2: #2c4434; --muted: #5a6d61;
  --mist: #e7ebe8; --stage: #dfe3e0; --paper: #f6f7f4;
  --lime: #c6f35c; --lime2: #a9dd3a; --lime-ink: #4f8a12;
  --line: rgba(16, 41, 26, 0.12);
  --kritis: #d93829; --menipis: #d97706; --aman: #4f8a12;
  --ease: cubic-bezier(0.2, 0.8, 0.2, 1);
  font-family: 'Inter Tight', system-ui, sans-serif;
  color: var(--ink); background: var(--mist);
  -webkit-font-smoothing: antialiased; overflow-x: clip;
}
.ml *, .ml *::before, .ml *::after { box-sizing: border-box; }
.mono, .chip, .menu a, .cta, .tag, .login-btn {
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  text-transform: uppercase; letter-spacing: 0.14em; font-variant-numeric: tabular-nums;
}
.chip { display: inline-flex; align-items: center; height: 22px; padding: 0 9px; width: fit-content; background: var(--lime); color: var(--ink); border-radius: 3px; font-size: 10.5px; letter-spacing: 0.16em; }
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
.nav-actions { display: flex; align-items: center; gap: 18px; }
.login-btn { display: inline-flex; align-items: center; height: 30px; padding: 0 14px; border: 1px solid var(--ink); border-radius: 4px; color: var(--ink); text-decoration: none; font-size: 11px; transition: background 0.25s, color 0.25s; }
.login-btn:hover { background: var(--ink); color: #fff; }

.cta { display: inline-flex; align-items: center; gap: 12px; padding: 0; border: 0; background: none; cursor: pointer; color: var(--ink); text-decoration: none; font-size: 11.5px; }
.cta-box { width: 20px; height: 20px; display: grid; place-items: center; border-radius: 3px; background: var(--lime); color: var(--ink); font-size: 15px; line-height: 1; transition: transform 0.3s var(--ease); }
.cta:hover .cta-box { transform: translateX(4px); }
.cta.solid { height: 48px; padding: 0 10px 0 20px; border-radius: 6px; background: var(--ink); color: #fff; transition: background 0.3s, transform 0.3s var(--ease); }
.cta.solid .cta-box { width: 28px; height: 28px; }
.cta.solid:hover { background: var(--ink2); transform: translateY(-2px); }
.cta.quiet { color: var(--ink2); background: linear-gradient(var(--lime2), var(--lime2)) left bottom / 100% 2px no-repeat; padding-bottom: 4px; transition: background-size 0.35s var(--ease); }
.cta.quiet:hover { background-size: 0% 2px; background-position: right bottom; }

/* NAV AUTH BUTTONS */
.nav-auth { display: flex; align-items: center; gap: 10px; }
.nav-btn {
  display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 15px;
  border-radius: 999px; cursor: pointer; font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 11px; text-transform: uppercase; letter-spacing: 0.12em; transition: all 0.2s;
}
.nav-btn.ghost { background: transparent; border: 1px solid var(--line); color: var(--ink); }
.nav-btn.ghost:hover { background: var(--paper); border-color: var(--ink); }
.nav-btn.solid { background: var(--ink); border: 1px solid var(--ink); color: #fff; font-weight: 500; }
.nav-btn.solid:hover { background: var(--ink2); }
.nav-dot { color: var(--lime); font-size: 14px; line-height: 1; }

/* PROMINENT HERO & CTA BUTTONS */
.btn-primary {
  display: inline-flex; align-items: center; gap: 12px; padding: 12px 14px 12px 20px;
  border: 0; border-radius: 999px; background: var(--ink); color: #fff; cursor: pointer;
  font-family: 'Inter Tight', system-ui, sans-serif; font-size: 15px; font-weight: 500;
  box-shadow: 0 14px 32px rgba(16, 41, 26, 0.2); transition: transform 0.2s, background 0.2s;
}
.btn-primary:hover { background: var(--ink2); transform: translateY(-1px); }
.btn-pill {
  padding: 5px 11px; border-radius: 999px; background: var(--lime); color: var(--ink);
  font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 10.5px; font-weight: 500;
  text-transform: uppercase; letter-spacing: 0.1em;
}
.btn-secondary {
  display: inline-flex; align-items: center; gap: 8px; padding: 13px 20px;
  border: 1px solid rgba(16, 41, 26, 0.24); border-radius: 999px; background: rgba(255, 255, 255, 0.72);
  color: var(--ink); cursor: pointer; font-family: 'Inter Tight', system-ui, sans-serif;
  font-size: 14.5px; font-weight: 500; transition: all 0.2s;
}
.btn-secondary:hover { background: #fff; border-color: var(--ink); }

.island-launch {
  position: absolute; left: 50%; bottom: 4%; transform: translateX(-50%); z-index: 6;
  display: inline-flex; align-items: center; gap: 10px; padding: 9px 12px 9px 16px;
  border-radius: 999px; border: 1px solid rgba(16, 41, 26, 0.16);
  background: rgba(246, 248, 245, 0.9); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
  color: var(--ink); cursor: pointer; font-size: 10.5px;
  box-shadow: 0 12px 28px rgba(16, 41, 26, 0.16); transition: transform 0.2s, background 0.2s;
}
.island-launch:hover { background: #fff; transform: translateX(-50%) translateY(-2px); }

/* HIGHLIGHT PETA 3D SECTION */
.map-spot { padding: clamp(28px, 4vw, 56px) clamp(12px, 2vw, 32px) 0; }
.map-spot-in {
  display: grid; grid-template-columns: 1.2fr 0.95fr; gap: clamp(24px, 4vw, 56px); align-items: center;
  padding: clamp(32px, 5vw, 68px) clamp(20px, 4vw, 56px); border-radius: 22px; color: #fff;
  background: radial-gradient(65% 70% at 88% 12%, rgba(198, 243, 92, 0.22), transparent 65%),
              radial-gradient(60% 60% at 12% 100%, #2c4434, transparent 70%), var(--ink);
}
.map-spot-l { display: grid; gap: 20px; justify-items: start; }
.map-spot-l h2 { font-weight: 500; font-size: clamp(28px, 3.6vw, 52px); line-height: 1.02; letter-spacing: -0.04em; color: #fff; max-width: 18ch; }
.map-spot-p { font-size: 15px; line-height: 1.5; color: rgba(255, 255, 255, 0.8); max-width: 54ch; }
.access-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; width: 100%; }
.access-card {
  padding: 16px; border-radius: 16px; display: grid; gap: 6px;
  background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.14);
}
.access-card.open { border-color: rgba(198, 243, 92, 0.45); background: rgba(198, 243, 92, 0.08); }
.access-tag { font-size: 10px; color: var(--lime); }
.access-card.gated .access-tag { color: rgba(255, 255, 255, 0.7); }
.access-card h3 { font-size: 15px; font-weight: 500; color: #fff; }
.access-card p { font-size: 12.5px; line-height: 1.45; color: rgba(255, 255, 255, 0.72); }

.map-spot-actions { display: flex; flex-wrap: wrap; gap: 10px; padding-top: 4px; }
.btn-lime {
  display: inline-flex; align-items: center; gap: 10px; padding: 13px 20px; border: 0; border-radius: 999px;
  background: var(--lime); color: var(--ink); cursor: pointer; font-weight: 600; font-size: 14px;
  transition: transform 0.2s, background 0.2s;
}
.btn-lime:hover { background: var(--lime2); transform: translateY(-1px); }
.btn-outline-light {
  display: inline-flex; align-items: center; padding: 12px 18px; border-radius: 999px; cursor: pointer;
  background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(255, 255, 255, 0.24);
  color: #fff; font-size: 13.5px; font-weight: 500; transition: all 0.2s;
}
.btn-outline-light:hover { background: rgba(255, 255, 255, 0.16); border-color: var(--lime); }

.map-preview {
  padding: 22px; border-radius: 20px; display: grid; gap: 18px;
  background: rgba(246, 248, 245, 0.08); border: 1px solid rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
}
.map-preview-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 10px; color: rgba(255, 255, 255, 0.72); }
.live-pill { padding: 3px 9px; border-radius: 999px; background: rgba(198, 243, 92, 0.18); color: var(--lime); font-size: 10px; }
.map-preview-metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; padding: 14px 0; border-top: 1px solid rgba(255, 255, 255, 0.14); border-bottom: 1px solid rgba(255, 255, 255, 0.14); }
.map-preview-metrics strong { display: block; font-size: 32px; font-weight: 500; line-height: 1; color: var(--lime); letter-spacing: -0.04em; }
.map-preview-metrics span { display: block; margin-top: 5px; font-size: 9.5px; color: rgba(255, 255, 255, 0.68); }
.map-preview-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; font-size: 13px; color: rgba(255, 255, 255, 0.85); }
.map-preview-list li { display: flex; gap: 10px; line-height: 1.4; }
.map-preview-list li span { font-family: 'JetBrains Mono', monospace; font-size: 11px; color: var(--lime); flex-shrink: 0; }
.map-preview-foot { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.mini-launch {
  padding: 10px 12px; border-radius: 10px; border: 0; background: var(--lime); color: var(--ink);
  font-family: 'JetBrains Mono', monospace; font-size: 10.5px; font-weight: 600; text-transform: uppercase;
  letter-spacing: 0.1em; cursor: pointer; transition: background 0.2s;
}
.mini-launch:hover { background: var(--lime2); }
.mini-launch.alt { background: rgba(255, 255, 255, 0.12); color: #fff; }
.mini-launch.alt:hover { background: rgba(255, 255, 255, 0.2); }

.actor-link {
  margin-top: 8px; padding: 0; border: 0; background: none; cursor: pointer; width: fit-content;
  color: var(--lime-ink); font-size: 10.5px; font-weight: 600; transition: transform 0.2s;
}
.actor-link:hover { transform: translateX(3px); }

/* HERO */
.hero {
  position: relative; min-height: 100vh; display: grid; grid-template-columns: 1fr 1.05fr; align-items: center; gap: clamp(16px, 3vw, 56px);
  padding: 96px clamp(20px, 5vw, 80px) 72px;
  background: repeating-radial-gradient(ellipse at 78% 46%, rgba(16, 41, 26, 0.045) 0 1px, transparent 1px 22px), radial-gradient(80% 70% at 70% 40%, #eef1ee, var(--stage) 75%);
}
.hero-copy { display: grid; gap: 26px; justify-items: start; position: relative; z-index: 2; }
.hero h1 { font-weight: 500; font-size: clamp(52px, 7.4vw, 112px); line-height: 0.9; letter-spacing: -0.05em; }
.hl { padding: 0 0.04em; background: linear-gradient(transparent 60%, var(--lime) 60% 90%, transparent 90%) left / 100% 100% no-repeat; }
.lead { max-width: 34ch; font-size: clamp(16px, 1.45vw, 20px); line-height: 1.35; letter-spacing: -0.01em; color: var(--ink2); }
.hero-cta { display: flex; align-items: center; gap: 24px; flex-wrap: wrap; }
.hud { padding: 10px 14px; border-left: 2px solid var(--lime2); border-top: 2px solid var(--lime2); }
.hud pre { margin: 0; font-size: 10.5px; line-height: 1.7; color: var(--ink2); }

.hero-art { position: relative; }
.island { position: relative; width: 100%; aspect-ratio: 10 / 9; }
.float { position: absolute; inset: 0; }
.float svg { width: 100%; height: 100%; display: block; overflow: visible; }
.route { fill: none; stroke-width: 4; stroke-linecap: round; opacity: 0.9; }
.route.red { stroke: var(--kritis); }
.route.lime { stroke: var(--lime2); }
.truck { stroke: #fff; stroke-width: 3; }
.truck.red { fill: var(--kritis); }
.truck.lime { fill: var(--lime); }
.fern { position: absolute; right: -4%; bottom: -6%; width: 46%; pointer-events: none; z-index: 3; overflow: visible; }
.frond { transform-box: fill-box; transform-origin: 50% 100%; animation: sway var(--sway-d, 5s) ease-in-out var(--sway-delay, 0s) infinite alternate; }
@keyframes sway { from { transform: rotate(-2.5deg); } to { transform: rotate(2.5deg); } }

.pin { position: absolute; margin: -11px 0 0 -11px; padding: 0; border: 0; background: none; cursor: pointer; z-index: 2; }
.dot { position: relative; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--lime); color: var(--ink); font-size: 14px; line-height: 1; animation: ping 2.4s infinite; transition: transform 0.3s var(--ease); }
.pin:hover .dot, .pin.on .dot { transform: scale(1.2) rotate(90deg); }
.pin.kritis .dot { background: var(--kritis); color: #fff; animation-name: pingR; }
.pin.menipis .dot { background: var(--menipis); color: #fff; animation-name: pingA; }
.tip { position: absolute; left: 32px; top: 50%; transform: translate(-6px, -50%) scale(0.96); transform-origin: left; white-space: nowrap; padding: 8px 12px; border-radius: 10px; background: var(--paper); border: 1px solid var(--line); display: grid; gap: 2px; text-align: left; opacity: 0; pointer-events: none; transition: opacity 0.25s, transform 0.35s var(--ease); box-shadow: 0 10px 30px rgba(16, 41, 26, 0.12); }
.tip b { font-weight: 500; font-size: 13px; }
.tip em { font-style: normal; font-size: 10px; color: var(--lime-ink); }
.pin.flip .tip { left: auto; right: 32px; transform: translate(6px, -50%) scale(0.96); transform-origin: right; text-align: right; }
.pin.on, .pin:hover { z-index: 5; }
.pin.on .tip, .pin:hover .tip, .pin:focus-visible .tip { opacity: 1; transform: translate(0, -50%) scale(1); }
.pin.flip.on .tip, .pin.flip:hover .tip, .pin.flip:focus-visible .tip { transform: translate(0, -50%) scale(1); }
@keyframes ping { 0% { box-shadow: 0 0 0 0 rgba(198, 243, 92, 0.75); } 70%, 100% { box-shadow: 0 0 0 16px rgba(198, 243, 92, 0); } }
@keyframes pingR { 0% { box-shadow: 0 0 0 0 rgba(217, 56, 41, 0.55); } 70%, 100% { box-shadow: 0 0 0 16px rgba(217, 56, 41, 0); } }
@keyframes pingA { 0% { box-shadow: 0 0 0 0 rgba(217, 119, 6, 0.55); } 70%, 100% { box-shadow: 0 0 0 16px rgba(217, 119, 6, 0); } }

.scroll-cue { position: absolute; left: 0; right: 0; bottom: 22px; width: fit-content; margin: 0 auto; display: grid; justify-items: center; gap: 8px; padding: 0; border: 0; background: none; cursor: pointer; color: var(--muted); font-size: 10px; }
.scroll-cue i { position: relative; width: 1px; height: 38px; background: var(--line); overflow: hidden; }
.scroll-cue i::after { content: ''; position: absolute; left: 0; top: 0; width: 1px; height: 14px; background: var(--ink); animation: cue 1.8s var(--ease) infinite; }
@keyframes cue { from { transform: translateY(-14px); } to { transform: translateY(38px); } }

/* ANGKA */
.strip { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; padding: 44px clamp(20px, 5vw, 80px); background: var(--paper); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.strip-n { font-size: clamp(44px, 5.4vw, 80px); line-height: 1; font-weight: 500; letter-spacing: -0.05em; font-variant-numeric: tabular-nums; }
.strip-l { margin-top: 8px; font-size: 13px; color: var(--muted); }

/* VISI */
.statement { display: grid; gap: 26px; justify-items: start; padding: clamp(80px, 12vw, 180px) clamp(20px, 7vw, 120px); }
.statement h2 { font-weight: 500; font-size: clamp(36px, 5.6vw, 84px); line-height: 1; letter-spacing: -0.045em; max-width: 16ch; }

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
.step-n { font-size: 10.5px; color: var(--lime-ink); }
.step-t { font-size: clamp(14px, 1.2vw, 17px); letter-spacing: -0.01em; line-height: 1.15; }

.fefo { display: grid; grid-template-columns: 1fr 1.2fr; gap: clamp(24px, 5vw, 80px); align-items: center; }
.fefo-info { display: grid; gap: 14px; }
.fefo-info .mono { font-size: 10.5px; max-width: 36ch; line-height: 1.6; }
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
.batch-n { font-size: 10.5px; color: var(--ink2); }

/* PRIORITAS (satu-satunya blok gelap) */
.tele { padding: 0 clamp(12px, 2vw, 32px); }
.tele-in { display: grid; grid-template-columns: 1fr 1fr; gap: clamp(28px, 5vw, 80px); padding: clamp(44px, 6vw, 96px) clamp(20px, 4vw, 64px); border-radius: 22px; color: #fff; background: radial-gradient(70% 60% at 20% 0%, #2c4434, transparent 70%), var(--ink); }
.tele-l { display: grid; gap: 22px; align-content: start; justify-items: start; }
.tele h2 { color: #fff; }
.factors { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
.factors li { padding: 6px 10px; border: 1px solid rgba(255, 255, 255, 0.22); border-radius: 999px; font-size: 10px; color: rgba(255, 255, 255, 0.8); }
.gcard { width: min(100%, 340px); padding: 20px; border-radius: 22px; display: grid; gap: 10px; background: rgba(246, 248, 245, 0.08); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); border: 1px solid rgba(255, 255, 255, 0.22); }
.gnote { font-size: 10px; color: rgba(255, 255, 255, 0.6); }
.gnum { display: flex; align-items: baseline; gap: 8px; }
.gnum span { font-size: 76px; line-height: 1; font-weight: 500; letter-spacing: -0.05em; color: var(--lime); font-variant-numeric: tabular-nums; }
.gnum small { font-size: 13px; color: rgba(255, 255, 255, 0.85); }
.gcard svg { width: 100%; height: 70px; overflow: visible; }
.tele-r { display: grid; gap: 22px; align-content: center; }
.prow { display: grid; gap: 8px; padding-top: 16px; border-top: 1px solid rgba(255, 255, 255, 0.16); }
.prow-top { display: flex; justify-content: space-between; align-items: center; font-size: 19px; letter-spacing: -0.02em; }
.tag { font-size: 10px; padding: 3px 8px; border-radius: 3px; color: #fff; }
.tag.kritis { background: var(--kritis); }
.tag.tinggi { background: var(--menipis); }
.tag.normal { background: var(--aman); }
.prow .sbar { background: rgba(255, 255, 255, 0.14); }
.sbar i.kritis { background: var(--kritis); }
.sbar i.tinggi { background: var(--menipis); }
.sbar i.normal { background: var(--lime2); }
.score { font-size: 10.5px; color: rgba(255, 255, 255, 0.7); }

/* KARTU FITUR & PERAN: ikon + judul, detail muncul saat hover / ketuk */
.cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.cards.four { grid-template-columns: repeat(4, 1fr); }
.card {
  position: relative; display: flex; flex-direction: column; justify-content: flex-end;
  height: clamp(200px, 17vw, 240px); padding: 22px; border: 1px solid var(--line); border-radius: 22px;
  background: var(--paper); color: var(--ink); font: inherit; text-align: left; cursor: pointer; overflow: hidden;
  transition: background 0.5s var(--ease), color 0.5s var(--ease), border-color 0.5s;
}
.card.alt { background: #fff; }
.card-ic { position: absolute; top: 22px; left: 22px; width: 46px; height: 46px; display: grid; place-items: center; border-radius: 12px; background: var(--lime); color: var(--ink); transition: transform 0.6s cubic-bezier(0.3, 1.6, 0.5, 1); }
.card-plus { position: absolute; top: 22px; right: 22px; width: 28px; height: 28px; display: grid; place-items: center; border-radius: 50%; border: 1px solid currentColor; opacity: 0.35; transition: transform 0.5s var(--ease), opacity 0.3s; }
.card-t { font-size: clamp(20px, 1.8vw, 26px); font-weight: 500; line-height: 1.05; letter-spacing: -0.03em; }
.card-d { display: grid; grid-template-rows: 0fr; margin-top: 0; transition: grid-template-rows 0.5s var(--ease), margin-top 0.5s var(--ease); }
.card-d > span { min-height: 0; overflow: hidden; font-size: 14px; line-height: 1.4; opacity: 0; transition: opacity 0.3s; }
.card.open, .card:focus-visible { background: var(--ink); color: #fff; border-color: transparent; }
.card.open .card-d, .card:focus-visible .card-d { grid-template-rows: 1fr; margin-top: 10px; }
.card.open .card-d > span, .card:focus-visible .card-d > span { opacity: 0.75; transition-delay: 0.12s; }
.card.open .card-ic, .card:focus-visible .card-ic { transform: rotate(-8deg) scale(1.08); }
.card.open .card-plus, .card:focus-visible .card-plus { transform: rotate(45deg); opacity: 0.9; }
@media (hover: hover) {
  .card:hover { background: var(--ink); color: #fff; border-color: transparent; }
  .card:hover .card-d { grid-template-rows: 1fr; margin-top: 10px; }
  .card:hover .card-d > span { opacity: 0.75; transition-delay: 0.12s; }
  .card:hover .card-ic { transform: rotate(-8deg) scale(1.08); }
  .card:hover .card-plus { transform: rotate(45deg); opacity: 0.9; }
}

/* PERAN */
.peran { background: var(--paper); border-radius: 22px 22px 0 0; }

/* PENUTUP */
.end { background: var(--paper); padding: 0 clamp(12px, 2vw, 32px) 24px; }
.end-in { position: relative; overflow: hidden; display: grid; gap: 28px; justify-items: start; padding: clamp(56px, 8vw, 120px) clamp(20px, 4vw, 64px); border-radius: 22px; background: var(--mist); border: 1px solid var(--line); isolation: isolate; }
.end-in::before { content: ''; position: absolute; z-index: -1; width: 70%; aspect-ratio: 1; right: -15%; top: -40%; border-radius: 50%; background: radial-gradient(closest-side, rgba(198, 243, 92, 0.75), transparent); animation: drift 12s ease-in-out infinite alternate; }
@keyframes drift { from { transform: translate(0, 0) scale(1); } to { transform: translate(-30%, 25%) scale(1.15); } }
.end h2 { font-size: clamp(40px, 6vw, 96px); max-width: none; }
.foot { margin-top: 28px; font-size: 10px; color: var(--muted); padding: 0 8px; }

@media (max-width: 900px) {
  .menu { display: none; }
  .hero { grid-template-columns: 1fr; min-height: auto; padding-top: 88px; }
  .hero-art { order: -1; max-width: 520px; width: 100%; }
  .fern { width: 40%; }
  .scroll-cue { display: none; }
  .strip { grid-template-columns: repeat(2, 1fr); }
  .fefo-sec { min-height: 0; }
  .steps-fill { display: none; }
  .steps-wrap { border-top: 0; border-left: 1px solid var(--line); }
  .steps { grid-template-columns: 1fr; gap: 14px; }
  .step { grid-template-columns: 34px 1fr; padding: 0 0 0 16px; }
  .step::before { top: 5px; left: -4px; }
  .fefo, .tele-in { grid-template-columns: 1fr; }
  .cards, .cards.four { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 520px) {
  .nav-actions .cta { display: none; }
  .cards, .cards.four { grid-template-columns: 1fr; }
  .card { height: auto; min-height: 168px; padding-top: 86px; }
}
@media (prefers-reduced-motion: reduce) {
  .dot, .frond, .end-in::before, .scroll-cue i::after { animation: none; }
  .truck { display: none; }
}
.cta:focus-visible, .pin:focus-visible, .menu a:focus-visible, .login-btn:focus-visible, .card:focus-visible, .scroll-cue:focus-visible { outline: 2px solid var(--lime-ink); outline-offset: 3px; }
</style>
