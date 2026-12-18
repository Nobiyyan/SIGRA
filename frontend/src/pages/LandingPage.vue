<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/authStore.js'

const router = useRouter()
const auth = useAuthStore()
const goMap = (path = '/peta') => router.push(path)
const root = ref(null)
const ready = ref(false)
const activePin = ref(1)

const jump = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

function handleLogout() {
  auth.logout()
}

function goPortal() {
  router.push(auth.defaultHomeForUser())
}

/* ================= DATA ================= */
const steps = [
  'Barang masuk',
  'Catat kedaluwarsa',
  'Permintaan posko',
  'Persetujuan',
  'Penyaluran bantuan',
  'Konfirmasi terima',
  'Laporan publik',
]

const batches = [
  { code: 'BCH-2026-011', left: 'sisa 9 hari', qty: 250, take: 250 },
  { code: 'BCH-2026-014', left: 'sisa 41 hari', qty: 400, take: 350 },
  { code: 'BCH-2026-019', left: 'sisa 118 hari', qty: 500, take: 0 },
]

const poskos = [
  { name: 'Posko Samarinda', score: 87.4, tone: 'kritis', label: 'Kritis' },
  { name: 'Posko Sebangau', score: 81.2, tone: 'kritis', label: 'Kritis' },
  { name: 'Posko Sintang', score: 52.6, tone: 'tinggi', label: 'Tinggi' },
  { name: 'Posko Pontianak', score: 31.9, tone: 'normal', label: 'Normal' },
]

const features = [
  { t: 'Pencatatan stok & kedaluwarsa', d: 'Setiap barang masuk dicatat lengkap dengan tanggal kedaluwarsanya agar mudah dipantau dan tidak ada bantuan yang terbuang.', tag: 'Stok Gudang' },
  { t: 'Permintaan kebutuhan posko', d: 'Posko dapat mengajukan jenis dan jumlah bantuan yang dibutuhkan, lalu diverifikasi dengan cepat oleh koordinator.', tag: 'Kebutuhan Posko' },
  { t: 'Pengiriman & surat jalan', d: 'Penyaluran bantuan dari gudang ke posko atau antar gudang tercatat rapi lengkap dengan nomor surat jalan.', tag: 'Penyaluran' },
  { t: 'Prioritas kedaluwarsa terdekat', d: 'Sistem otomatis memilih stok yang paling cepat kedaluwarsa untuk dikirim lebih dulu agar bantuan selalu layak pakai.', tag: 'Kualitas Terjaga' },
  { t: 'Peringatan stok & kedaluwarsa', d: 'Petugas langsung mendapat pemberitahuan saat persediaan menipis atau mendekati batas masa simpan.', tag: 'Peringatan Dini' },
  { t: 'Pengiriman sesuai tingkat darurat', d: 'Skor urgensi membantu menentukan posko mana yang paling membutuhkan pengiriman bantuan lebih dulu.', tag: 'Tepat Sasaran' },
]

const actors = [
  { role: 'Warga / Donatur', d: 'Memantau peta 3D secara terbuka, mendaftar untuk menyalurkan donasi barang, dan melacak perjalanan bantuannya.', cta: 'Daftar Donatur', path: '/login?mode=register' },
  { role: 'Petugas Gudang', d: 'Mencatat barang masuk, menyiapkan pengiriman bantuan sesuai urutan kedaluwarsa, dan menandai barang rusak.', cta: 'Masuk Gudang', path: '/login?role=gudang' },
  { role: 'Petugas Posko', d: 'Mengajukan kebutuhan posko, mengonfirmasi penerimaan bantuan, dan memperbarui jumlah pengungsi.', cta: 'Masuk Posko', path: '/login?role=posko' },
  { role: 'Koordinator BPBD', d: 'Mengatur daftar bantuan, menyetujui permintaan posko, menentukan urutan prioritas, dan memantau seluruh wilayah.', cta: 'Masuk Koordinator', path: '/login' },
]

const stats = [
  { to: 38, label: 'Provinsi cakupan' },
  { to: 16, label: 'Layanan terpadu' },
  { to: 4, label: 'Peran pengguna' },
  { to: 5, label: 'Tahap lacak donasi' },
]

const statement = 'Dari data tersebar ke distribusi yang cepat, tepat, dan transparan.'.split(' ')

/* pin pada diorama (koordinat viewBox 1000 x 900) */
const pins = [
  { id: 1, x: 780, y: 480, label: 'Posko Samarinda', value: 'Skor 87.4 · kritis', tone: 'kritis' },
  { id: 2, x: 560, y: 690, label: 'Posko Sebangau', value: 'Skor 81.2 · kritis', tone: 'kritis' },
  { id: 3, x: 815, y: 585, label: 'Gudang Balikpapan', value: '68% kapasitas', tone: 'aman' },
  { id: 4, x: 360, y: 500, label: 'Posko Sintang', value: '58% terpenuhi', tone: 'menipis' },
]

/* siluet pulau, dihaluskan dengan Catmull-Rom */
const outline = [
  [90, 430], [150, 380], [260, 330], [380, 250], [470, 190], [560, 120], [640, 50], [700, 90],
  [740, 160], [800, 210], [770, 270], [800, 330], [850, 380], [830, 440], [860, 500], [840, 560],
  [800, 600], [790, 680], [730, 740], [640, 760], [560, 790], [470, 780], [380, 740], [320, 700],
  [240, 650], [150, 620], [90, 560],
]
const r1 = (n) => Math.round(n * 10) / 10
function smooth(p) {
  const n = p.length
  let d = `M${p[0][0]} ${p[0][1]}`
  for (let i = 0; i < n; i++) {
    const a = p[(i - 1 + n) % n], b = p[i], c = p[(i + 1) % n], e = p[(i + 2) % n]
    d += ` C${r1(b[0] + (c[0] - a[0]) / 6)} ${r1(b[1] + (c[1] - a[1]) / 6)} ${r1(c[0] - (e[0] - b[0]) / 6)} ${r1(c[1] - (e[1] - b[1]) / 6)} ${c[0]} ${c[1]}`
  }
  return d + 'Z'
}
const islandD = smooth(outline)
const mix = (a, b, t) => Math.round(a + (b - a) * t)
const cliff = Array.from({ length: 14 }, (_, i) => {
  const t = i / 13
  return { y: (i + 1) * 3.6, c: `rgb(${mix(44, 14, t)},${mix(68, 27, t)},${mix(52, 19, t)})` }
}).reverse()
const blobs = [
  [300, 520, 110, 60, '#84a842', 0.32], [480, 380, 130, 70, '#a9dd3a', 0.22], [640, 300, 90, 50, '#84a842', 0.3],
  [700, 520, 120, 70, '#a9dd3a', 0.2], [520, 640, 140, 60, '#84a842', 0.28], [780, 400, 80, 60, '#1f3a1c', 0.3],
  [230, 560, 90, 50, '#1f3a1c', 0.28], [430, 520, 90, 40, '#1f3a1c', 0.25],
]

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

/* ================= ANIMASI SCROLL ================= */
let io = null
let rafs = []

onMounted(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

  function runCount(el) {
    const to = parseFloat(el.dataset.to || '0')
    const dec = parseInt(el.dataset.dec || '0', 10)
    if (reduce) { el.textContent = to.toFixed(dec); return }
    const t0 = performance.now()
    const tick = (now) => {
      const u = Math.min(1, (now - t0) / 1500)
      el.textContent = (to * ease(u)).toFixed(dec)
      if (u < 1) rafs.push(requestAnimationFrame(tick))
    }
    rafs.push(requestAnimationFrame(tick))
  }

  const targets = Array.from(root.value.querySelectorAll('.rv, .cnt'))
  ready.value = true

  if (!('IntersectionObserver' in window)) {
    targets.forEach((el) => {
      el.classList.add('in')
      if (el.classList.contains('cnt')) runCount(el)
    })
    return
  }
  io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return
        e.target.classList.add('in')
        if (e.target.classList.contains('cnt')) runCount(e.target)
        io.unobserve(e.target)
      })
    },
    { threshold: 0.15, rootMargin: '0px 0px -5% 0px' }
  )
  targets.forEach((el) => io.observe(el))
})

onBeforeUnmount(() => {
  if (io) io.disconnect()
  rafs.forEach((r) => cancelAnimationFrame(r))
})
</script>

<template>
  <div ref="root" class="ml" :class="{ js: ready }">
    <!-- NAV -->
    <nav class="nav">
      <a class="logo" href="#top" @click.prevent="jump('top')">
        <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
          <path d="M16 2l12 7v14l-12 7-12-7V9z" fill="currentColor" />
          <path d="M16 8c-4 4-5 9-1 16 1-5 4-9 8-11-3 0-5 1-7 3 0-3 0-5 0-8z" fill="#c6f35c" />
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
      <div class="nav-auth">
        <template v-if="!auth.isAuthenticated.value">
          <button type="button" class="nav-btn ghost" @click="goMap('/login')">Masuk</button>
          <button type="button" class="nav-btn solid" @click="goMap('/login?mode=register')">
            <span>Daftar</span>
            <span class="nav-dot" aria-hidden="true">›</span>
          </button>
        </template>
        <template v-else>
          <button type="button" class="nav-btn ghost" @click="goPortal">
            {{ auth.user.value?.nama_lengkap }}
          </button>
          <button type="button" class="nav-btn solid" @click="handleLogout">Keluar</button>
        </template>
      </div>
    </nav>

    <!-- HERO -->
    <header id="top" class="hero">
      <div class="hero-copy">
        <span class="chip rv">Siaga Segera · Indonesia · Peta 3D Publik</span>
        <h1 class="rv" style="--d: 80ms">Siaga Logistik Indonesia</h1>
        <p class="lead rv" style="--d: 160ms">
          Platform terpadu untuk memantau persediaan, penyaluran bantuan, dan donasi bencana di <strong>seluruh Indonesia</strong>. Saat ini menampilkan <strong>Kalimantan (Karhutla &amp; Banjir)</strong> sebagai wilayah demonstrasi aktif di Peta 3D.
        </p>
        <div class="hero-cta rv" style="--d: 240ms">
          <button type="button" class="btn-primary" @click="goMap('/peta?mode=3d')">
            <span>Jelajahi Peta 3D Indonesia</span>
            <span class="btn-pill">Tanpa Login ›</span>
          </button>
          <button
            v-if="!auth.isAuthenticated.value"
            type="button"
            class="btn-secondary"
            @click="goMap('/login?mode=register')"
          >
            Daftar Warga / Donatur
          </button>
          <button
            v-else
            type="button"
            class="btn-secondary"
            @click="goPortal"
          >
            Buka Portal Saya
          </button>
        </div>
        <div class="hud rv" style="--d: 320ms">
          <pre class="mono">CAKUPAN NASIONAL · REPUBLIK INDONESIA
DEMO AKTIF: KALIMANTAN (KARHUTLA &amp; BANJIR)</pre>
        </div>
      </div>

      <div class="hero-art rv" style="--d: 160ms">
        <div class="island">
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
            <ellipse cx="500" cy="850" rx="380" ry="40" fill="#10291a" opacity="0.2" filter="url(#sg-blur)" />
            <path v-for="(c, i) in cliff" :key="i" :d="islandD" :fill="c.c" :transform="`translate(0 ${c.y})`" />
            <path :d="islandD" fill="url(#sg-moss)" />
            <g clip-path="url(#sg-clip)">
              <ellipse v-for="(b, i) in blobs" :key="i" :cx="b[0]" :cy="b[1]" :rx="b[2]" :ry="b[3]" :fill="b[4]" :opacity="b[5]" />
              <path d="M480 430 Q380 520 300 640" stroke="#b6e4ec" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.85" />
              <path d="M560 420 Q700 470 810 560" stroke="#b6e4ec" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.85" />
              <path d="M520 400 Q560 560 650 750" stroke="#6eb4c2" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.85" />
            </g>
            <path :d="islandD" fill="none" stroke="#c6f35c" stroke-opacity="0.55" stroke-width="2" />
            <path class="route red" d="M815 585 Q808 535 780 480" />
            <path class="route lime" d="M650 750 Q600 710 560 690 Q450 610 360 500" />
          </svg>
          <button
            v-for="p in pins"
            :key="p.id"
            type="button"
            class="pin"
            :class="[p.tone, { on: activePin === p.id }]"
            :style="{ left: p.x / 10 + '%', top: p.y / 9 + '%' }"
            @click="activePin = activePin === p.id ? null : p.id"
          >
            <span class="dot">+</span>
            <span class="tip"><b>{{ p.label }}</b><em class="mono">{{ p.value }}</em></span>
          </button>
          <button type="button" class="island-launch" @click="goMap('/peta?mode=3d')">
            <span class="mono">Buka Peta 3D Real-Time</span>
            <span class="cta-box">›</span>
          </button>
        </div>
        <svg class="fern" viewBox="0 0 640 420" aria-hidden="true">
          <g v-for="(f, i) in fronds" :key="i" :transform="`translate(${f.x} 430) rotate(${f.r})`">
            <path :d="`M0 0 Q${f.r * 0.5} ${-f.len / 2} 0 ${-f.len}`" stroke="#17291f" stroke-width="5" fill="none" />
            <g v-for="(l, j) in f.leaves" :key="j" :transform="`translate(0 ${l.y})`">
              <ellipse :cx="l.w / 2 + 4" cy="0" :rx="l.w / 2" ry="9" transform="rotate(-34)" :fill="j % 2 ? '#2d4a26' : '#243b2d'" />
              <ellipse :cx="-l.w / 2 - 4" cy="0" :rx="l.w / 2" ry="9" transform="rotate(34)" :fill="j % 2 ? '#243b2d' : '#2d4a26'" />
            </g>
          </g>
        </svg>
      </div>
    </header>

    <!-- STAT STRIP -->
    <section class="strip">
      <div v-for="(s, i) in stats" :key="s.label" class="strip-i rv" :style="{ '--d': i * 90 + 'ms' }">
        <div class="strip-n"><span class="cnt" :data-to="s.to">0</span></div>
        <div class="strip-l">{{ s.label }}</div>
      </div>
    </section>

    <!-- HIGHLIGHT FITUR UTAMA: PETA 3D INDONESIA -->
    <section id="peta3d" class="map-spot">
      <div class="map-spot-in rv">
        <div class="map-spot-l">
          <span class="chip">Fitur Utama · Peta 3D Nasional</span>
          <h2>Pantau logistik bencana seluruh Indonesia dalam satu Peta 3D</h2>
          <p class="map-spot-p">
            SIGRA dirancang untuk menjangkau seluruh provinsi di Indonesia. Pada tahap demonstrasi saat ini, posko dan gudang aktif
            difokuskan di wilayah <strong>Kalimantan</strong> (termasuk penanganan Karhutla &amp; Banjir) agar visualisasi 3D tetap ringan dan relevan.
            Siapa pun bisa menjelajahi peta tanpa akun — sementara donasi dan distribusi FEFO dilindungi login.
          </p>

          <div class="access-grid">
            <div class="access-card open">
              <span class="mono access-tag">Terbuka · Tanpa Login</span>
              <h3>Eksplorasi Peta 3D &amp; Transparansi</h3>
              <p>Jelajahi peta 3D/2D seluruh Indonesia, klik posko demo Kalimantan, cek skor prioritas, dan lacak kode donasi.</p>
            </div>
            <div class="access-card gated">
              <span class="mono access-tag">Wajib Masuk / Daftar</span>
              <h3>Donasi Warga &amp; Penyaluran Bantuan</h3>
              <p>Daftar sebagai Warga/Donatur untuk berdonasi barang, atau masuk sebagai Petugas untuk menyalurkan bantuan &amp; mengelola stok.</p>
            </div>
          </div>

          <div class="map-spot-actions">
            <button type="button" class="btn-lime" @click="goMap('/peta?mode=3d')">
              <span>Buka Peta 3D Sekarang</span>
              <span class="mono">→</span>
            </button>
            <button
              v-if="!auth.isAuthenticated.value"
              type="button"
              class="btn-outline-light"
              @click="goMap('/login?mode=register')"
            >
              Daftar Akun Donatur
            </button>
            <button
              v-if="!auth.isAuthenticated.value"
              type="button"
              class="btn-outline-light"
              @click="goMap('/login')"
            >
              Masuk Petugas / Admin
            </button>
          </div>
        </div>

        <div class="map-spot-r">
          <div class="map-preview">
            <div class="map-preview-top">
              <span class="mono">INDONESIA · DEMO AKTIF: KALIMANTAN</span>
              <span class="live-pill mono">● PUBLIK</span>
            </div>
            <div class="map-preview-metrics">
              <div>
                <strong>38</strong>
                <span class="mono">Cakupan Provinsi</span>
              </div>
              <div>
                <strong>6</strong>
                <span class="mono">Gudang Demo</span>
              </div>
              <div>
                <strong>14</strong>
                <span class="mono">Posko Demo</span>
              </div>
            </div>
            <ul class="map-preview-list">
              <li><span>01</span> Peta 3D seluruh Indonesia siap ekspansi nasional setelah tahap deploy</li>
              <li><span>02</span> Demo aktif menampilkan Karhutla &amp; Banjir Kalimantan agar tetap ringan</li>
              <li><span>03</span> Beralih mulus antara Peta 3D Terrain dan Peta 2D tanpa perlu login</li>
            </ul>
            <div class="map-preview-foot">
              <button type="button" class="mini-launch" @click="goMap('/peta?mode=3d')">
                Mulai Mode 3D ›
              </button>
              <button type="button" class="mini-launch alt" @click="goMap('/peta?mode=2d')">
                Mulai Mode 2D ›
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- PERNYATAAN -->
    <section class="statement">
      <span class="chip rv">Visi SIGRA</span>
      <h2>
        <span v-for="(w, i) in statement" :key="i" class="word rv" :style="{ '--d': i * 55 + 'ms' }">{{ w }}&nbsp;</span>
      </h2>
      <p class="rv" style="--d: 700ms">
        Pencatatan bantuan yang sering tercecer, penyaluran yang kurang merata, dan minimnya bukti penerimaan
        kini dapat diatasi lewat satu sistem yang terbuka dan mudah dipantau bersama.
      </p>
    </section>

    <!-- CARA KERJA PENYALURAN -->
    <section id="alur" class="sec">
      <div class="sec-head">
        <span class="chip rv">Cara Kerja Penyaluran</span>
        <h2 class="rv" style="--d: 80ms">Dari barang masuk sampai diterima pengungsi, semuanya tercatat rapi</h2>
      </div>

      <ol class="steps">
        <li v-for="(s, i) in steps" :key="s" class="step rv" :style="{ '--d': i * 70 + 'ms' }">
          <span class="mono step-n">0{{ i + 1 }}</span>
          <span class="step-t">{{ s }}</span>
        </li>
      </ol>

      <div class="fefo">
        <div class="fefo-info rv">
          <span class="mono muted">Contoh pengiriman</span>
          <div class="fefo-big"><span class="cnt" data-to="600">0</span><small>dus air mineral</small></div>
          <p>
            Sistem otomatis mendahulukan stok yang masa simpannya paling dekat habis. Satu pengiriman bisa diambil
            dari beberapa kelompok stok sekaligus, dan barang yang sudah kedaluwarsa otomatis tidak akan dikirim.
          </p>
        </div>
        <div class="batches">
          <article v-for="(b, i) in batches" :key="b.code" class="batch rv" :class="{ pick: b.take > 0 }" :style="{ '--d': 120 + i * 120 + 'ms' }">
            <div class="batch-top">
              <span class="mono">{{ b.code }}</span>
              <span v-if="b.take > 0" class="chip">Dikirim Lebih Dulu</span>
              <span v-else class="mono muted">Disimpan</span>
            </div>
            <div class="batch-exp">Air mineral · {{ b.left }}</div>
            <div class="bar"><i :style="{ '--w': (b.take / b.qty) * 100 + '%' }"></i></div>
            <div class="batch-n mono">Ambil {{ b.take }} dari {{ b.qty }} dus</div>
          </article>
          <p class="note mono rv" style="--d: 520ms">Ilustrasi alur pengiriman</p>
        </div>
      </div>
    </section>

    <!-- PRIORITAS / TELEMETRI -->
    <section id="prioritas" class="tele">
      <div class="tele-in">
        <div class="tele-l">
          <span class="chip rv">Prioritas wilayah</span>
          <h2 class="rv" style="--d: 80ms">Kendali logistik presisi untuk tanggap darurat</h2>
          <div class="gcard rv" style="--d: 160ms">
            <h4>Tingkat pemenuhan<br />logistik posko</h4>
            <span class="mono gnote">Indonesia · Demo Kalimantan · 7 hari</span>
            <div class="gnum"><span class="cnt" data-to="84">0</span><small>% tersalur</small></div>
            <svg viewBox="0 0 220 70" aria-hidden="true">
              <polyline class="spark" pathLength="1" fill="none" stroke="#c6f35c" stroke-width="1.8" points="0,60 30,55 60,57 90,44 120,46 150,30 180,24 214,10" />
              <circle cx="90" cy="44" r="2.4" fill="#fff" /><circle cx="150" cy="30" r="2.4" fill="#fff" />
              <circle cx="214" cy="10" r="3.6" fill="#c6f35c" />
            </svg>
            <div class="mono gnote">H-4 · H-3 · H-2 · hari ini</div>
          </div>
        </div>

        <div class="tele-r">
          <p class="tele-p rv">
            Skor 0–100 dihitung dari kekurangan stok, jumlah pengungsi, proporsi kelompok rentan, dan lama menunggu.
            Admin menetapkan urutan, petugas gudang mengirim sesuai urutan itu.
          </p>
          <div v-for="(p, i) in poskos" :key="p.name" class="prow rv" :style="{ '--d': i * 110 + 'ms' }">
            <div class="prow-top">
              <span>{{ p.name }}</span>
              <span class="tag mono" :class="p.tone">{{ p.label }}</span>
            </div>
            <div class="sbar"><i :class="p.tone" :style="{ '--w': p.score + '%' }"></i></div>
            <div class="mono score">Skor {{ p.score.toFixed(1) }}</div>
          </div>
        </div>
      </div>
    </section>

    <!-- FITUR -->
    <section id="fitur" class="sec">
      <div class="sec-head">
        <span class="chip rv">6 Fitur Utama</span>
        <h2 class="rv" style="--d: 80ms">Semua kebutuhan gudang, posko, dan donatur dalam satu tempat</h2>
      </div>
      <div class="feats">
        <article v-for="(f, i) in features" :key="f.t" class="feat rv" :style="{ '--d': (i % 3) * 100 + 'ms' }">
          <span class="chip br">{{ f.tag }}</span>
          <h3>{{ f.t }}</h3>
          <p>{{ f.d }}</p>
        </article>
      </div>
    </section>

    <!-- PERAN -->
    <section id="peran" class="sec peran">
      <div class="sec-head">
        <span class="chip rv">4 peran</span>
        <h2 class="rv" style="--d: 80ms">Setiap peran hanya melihat data yang menjadi tanggung jawabnya</h2>
      </div>
      <div class="actors">
        <div v-for="(a, i) in actors" :key="a.role" class="actor rv" :style="{ '--d': i * 100 + 'ms' }">
          <h3>{{ a.role }}</h3>
          <p>{{ a.d }}</p>
          <button type="button" class="actor-link mono" @click="goMap(a.path)">
            {{ a.cta }} →
          </button>
        </div>
      </div>
    </section>

    <!-- CTA -->
    <section class="end">
      <div class="end-in rv">
        <span class="chip">Peta 3D Nasional &amp; Donasi Warga</span>
        <h2>Pantau logistik bencana Indonesia di Peta 3D atau daftar jadi donatur sekarang</h2>
        <div class="hero-cta">
          <button type="button" class="btn-primary" @click="goMap('/peta?mode=3d')">
            <span>Masuk ke Peta 3D Indonesia</span>
            <span class="btn-pill">Publik ›</span>
          </button>
          <button
            v-if="!auth.isAuthenticated.value"
            type="button"
            class="btn-secondary"
            @click="goMap('/login?mode=register')"
          >
            Daftar Warga / Donatur
          </button>
        </div>
      </div>
      <footer class="foot mono">SIGRA · Siaga Segera · Sistem Penyaluran Bantuan Bencana Indonesia</footer>
    </section>
  </div>
</template>

<style>
@import url('https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500&family=JetBrains+Mono:wght@400;500&display=swap');
</style>

<style scoped>
.ml {
  --ink: #10291a; --ink2: #2c4434; --muted: #5a6d61;
  --mist: #e7ebe8; --stage: #dfe3e0; --paper: #f6f7f4;
  --lime: #c6f35c; --lime2: #a9dd3a; --lime-ink: #4f8a12;
  --line: rgba(16, 41, 26, 0.12);
  --kritis: #d93829; --menipis: #d97706; --aman: #4f8a12;
  font-family: 'Inter Tight', system-ui, sans-serif;
  color: var(--ink); background: var(--mist);
  -webkit-font-smoothing: antialiased; overflow-x: clip;
}
.ml *, .ml *::before, .ml *::after { box-sizing: border-box; }
.mono, .chip, .menu a, .cta, .note, .tag {
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  text-transform: uppercase; letter-spacing: 0.14em; font-variant-numeric: tabular-nums;
}
.chip { display: inline-flex; align-items: center; height: 22px; padding: 0 9px; width: fit-content; background: var(--lime); color: var(--ink); border-radius: 3px; font-size: 10.5px; letter-spacing: 0.16em; }
.muted { color: var(--muted); }
h1, h2, h3, h4, p { margin: 0; }

/* animasi pop-up: aktif hanya setelah JS siap, jadi tanpa JS konten tetap terlihat */
.js .rv { opacity: 0; transform: translateY(22px) scale(0.97); transition: opacity 0.6s ease var(--d, 0ms), transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) var(--d, 0ms); }
.js .rv.in { opacity: 1; transform: none; }
.word { display: inline-block; }

/* NAV */
.nav { position: fixed; top: 0; left: 0; right: 0; z-index: 50; height: 60px; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 0 clamp(16px, 3vw, 40px); background: rgba(246, 248, 245, 0.78); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); border-bottom: 1px solid var(--line); }
.logo { display: flex; align-items: center; gap: 9px; color: var(--ink); text-decoration: none; font-weight: 500; letter-spacing: -0.02em; font-size: 18px; }
.menu { display: flex; gap: clamp(14px, 2.4vw, 34px); }
.menu a { color: var(--ink); text-decoration: none; font-size: 11px; transition: color 0.2s; }
.menu a:hover { color: var(--lime-ink); }
.cta { display: inline-flex; align-items: center; gap: 12px; padding: 0; border: 0; background: none; cursor: pointer; color: var(--ink); text-decoration: none; font-size: 11.5px; }
.cta-box { width: 20px; height: 20px; display: grid; place-items: center; border-radius: 3px; background: var(--lime); color: var(--ink); font-size: 15px; line-height: 1; transition: transform 0.2s; }
.cta:hover .cta-box { transform: translateX(3px); }
.cta.quiet { color: var(--ink2); text-decoration: underline; text-underline-offset: 5px; text-decoration-color: var(--lime2); text-decoration-thickness: 2px; }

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
  padding: 96px clamp(20px, 5vw, 80px) 56px;
  background: repeating-radial-gradient(ellipse at 78% 46%, rgba(16, 41, 26, 0.045) 0 1px, transparent 1px 22px), radial-gradient(80% 70% at 70% 40%, #eef1ee, var(--stage) 75%);
}
.hero-copy { display: grid; gap: 22px; justify-items: start; position: relative; z-index: 2; }
.hero h1 { font-weight: 500; font-size: clamp(48px, 7vw, 104px); line-height: 0.92; letter-spacing: -0.045em; }
.lead { max-width: 44ch; font-size: clamp(16px, 1.5vw, 21px); line-height: 1.3; letter-spacing: -0.01em; color: var(--ink2); }
.hero-cta { display: flex; align-items: center; gap: 26px; flex-wrap: wrap; }
.hud { padding: 10px 14px; border-left: 2px solid var(--lime2); border-top: 2px solid var(--lime2); }
.hud pre { margin: 0; font-size: 10.5px; line-height: 1.7; color: var(--ink2); }

.hero-art { position: relative; }
.island { position: relative; width: 100%; aspect-ratio: 10 / 9; }
.island svg { width: 100%; height: 100%; display: block; overflow: visible; }
.route { fill: none; stroke-width: 5; stroke-linecap: round; stroke-dasharray: 10 12; animation: dash 1.4s linear infinite; }
.route.red { stroke: var(--kritis); }
.route.lime { stroke: var(--lime2); }
@keyframes dash { to { stroke-dashoffset: -44; } }
.fern { position: absolute; right: -4%; bottom: -6%; width: 46%; pointer-events: none; z-index: 3; }

.pin { position: absolute; margin: -11px 0 0 -11px; padding: 0; border: 0; background: none; cursor: pointer; z-index: 2; }
.dot { position: relative; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--lime); color: var(--ink); font-size: 14px; line-height: 1; animation: ping 2.4s infinite; }
.pin.kritis .dot { background: var(--kritis); color: #fff; animation-name: pingR; }
.pin.menipis .dot { background: var(--menipis); color: #fff; animation-name: pingA; }
.tip { position: absolute; left: 30px; top: 50%; transform: translateY(-50%) scale(0.96); transform-origin: left; white-space: nowrap; padding: 8px 12px; border-radius: 10px; background: var(--paper); border: 1px solid var(--line); display: grid; gap: 2px; text-align: left; opacity: 0; pointer-events: none; transition: opacity 0.2s, transform 0.2s; box-shadow: 0 10px 30px rgba(16, 41, 26, 0.12); }
.tip b { font-weight: 500; font-size: 13px; }
.tip em { font-style: normal; font-size: 10px; color: var(--lime-ink); }
.pin.on, .pin:hover { z-index: 5; }
.pin.on .tip, .pin:hover .tip, .pin:focus-visible .tip { opacity: 1; transform: translateY(-50%) scale(1); }
@keyframes ping { 0% { box-shadow: 0 0 0 0 rgba(198, 243, 92, 0.75); } 70%, 100% { box-shadow: 0 0 0 16px rgba(198, 243, 92, 0); } }
@keyframes pingR { 0% { box-shadow: 0 0 0 0 rgba(217, 56, 41, 0.55); } 70%, 100% { box-shadow: 0 0 0 16px rgba(217, 56, 41, 0); } }
@keyframes pingA { 0% { box-shadow: 0 0 0 0 rgba(217, 119, 6, 0.55); } 70%, 100% { box-shadow: 0 0 0 16px rgba(217, 119, 6, 0); } }

/* STRIP */
.strip { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; padding: 40px clamp(20px, 5vw, 80px); background: var(--paper); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.strip-n { font-size: clamp(40px, 5vw, 72px); line-height: 1; font-weight: 500; letter-spacing: -0.045em; font-variant-numeric: tabular-nums; }
.strip-l { margin-top: 8px; font-size: 13px; color: var(--muted); }

/* PERNYATAAN */
.statement { display: grid; gap: 26px; justify-items: start; padding: clamp(72px, 10vw, 150px) clamp(20px, 7vw, 120px); }
.statement h2 { font-weight: 500; font-size: clamp(34px, 5.2vw, 78px); line-height: 1; letter-spacing: -0.04em; max-width: 17ch; }
.statement p { max-width: 52ch; font-size: clamp(15px, 1.4vw, 20px); line-height: 1.4; color: var(--ink2); }

/* SECTION UMUM */
.sec { padding: clamp(56px, 8vw, 120px) clamp(20px, 5vw, 80px); }
.sec-head { display: grid; gap: 20px; justify-items: start; margin-bottom: clamp(32px, 4vw, 56px); }
.sec-head h2, .tele h2, .end h2 { font-weight: 500; font-size: clamp(30px, 3.9vw, 58px); line-height: 1; letter-spacing: -0.04em; max-width: 20ch; }

/* ALUR */
.steps { list-style: none; margin: 0 0 clamp(36px, 5vw, 64px); padding: 0; display: grid; grid-template-columns: repeat(7, 1fr); border-top: 1px solid var(--line); }
.step { display: grid; gap: 8px; padding: 16px 12px 0 0; position: relative; }
.step::before { content: ''; position: absolute; top: -4px; left: 0; width: 7px; height: 7px; border-radius: 50%; background: var(--lime2); }
.step-n { font-size: 10.5px; color: var(--lime-ink); }
.step-t { font-size: clamp(14px, 1.2vw, 17px); letter-spacing: -0.01em; line-height: 1.15; }

.fefo { display: grid; grid-template-columns: 1fr 1.2fr; gap: clamp(24px, 5vw, 80px); align-items: start; }
.fefo-info { display: grid; gap: 16px; }
.fefo-big { display: flex; align-items: baseline; gap: 12px; }
.fefo-big span { font-size: clamp(56px, 7vw, 104px); line-height: 0.95; font-weight: 500; letter-spacing: -0.05em; font-variant-numeric: tabular-nums; }
.fefo-big small { font-size: 15px; color: var(--muted); }
.fefo-info p { max-width: 46ch; font-size: 15px; line-height: 1.45; color: var(--ink2); }
.batches { display: grid; gap: 14px; }
.batch { padding: 18px 20px; border-radius: 22px; background: var(--paper); border: 1px solid var(--line); display: grid; gap: 10px; }
.batch.pick { border-color: rgba(79, 138, 18, 0.45); }
.batch-top { display: flex; justify-content: space-between; align-items: center; font-size: 11px; }
.batch-exp { font-size: 17px; letter-spacing: -0.02em; }
.bar, .sbar { height: 6px; border-radius: 3px; background: rgba(16, 41, 26, 0.1); overflow: hidden; }
.bar i, .sbar i { display: block; height: 100%; width: 0; border-radius: 3px; background: var(--lime2); transition: width 1.1s cubic-bezier(0.2, 0.7, 0.2, 1) calc(var(--d, 0ms) + 250ms); }
.in .bar i, .in .sbar i, .bar.in i, .sbar.in i { width: var(--w); }
.ml:not(.js) .bar i, .ml:not(.js) .sbar i { width: var(--w); }
.batch-n { font-size: 10.5px; color: var(--ink2); }
.note { font-size: 10px; color: var(--muted); }

/* TELEMETRI (satu-satunya blok gelap) */
.tele { padding: 0 clamp(12px, 2vw, 32px); }
.tele-in { display: grid; grid-template-columns: 1fr 1fr; gap: clamp(28px, 5vw, 80px); padding: clamp(40px, 6vw, 88px) clamp(20px, 4vw, 64px); border-radius: 22px; color: #fff; background: radial-gradient(70% 60% at 20% 0%, #2c4434, transparent 70%), var(--ink); }
.tele-l { display: grid; gap: 22px; align-content: start; justify-items: start; }
.tele h2 { color: #fff; }
.gcard { width: min(100%, 360px); padding: 20px; border-radius: 22px; display: grid; gap: 10px; background: rgba(246, 248, 245, 0.08); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); border: 1px solid rgba(255, 255, 255, 0.22); }
.gcard h4 { font-weight: 500; font-size: 18px; line-height: 1.15; letter-spacing: -0.02em; }
.gnote { font-size: 10px; color: rgba(255, 255, 255, 0.65); font-family: 'JetBrains Mono', monospace; text-transform: uppercase; letter-spacing: 0.14em; }
.gnum { display: flex; align-items: baseline; gap: 8px; }
.gnum span { font-size: 76px; line-height: 1; font-weight: 500; letter-spacing: -0.05em; color: var(--lime); font-variant-numeric: tabular-nums; }
.gnum small { font-size: 13px; color: rgba(255, 255, 255, 0.85); }
.gcard svg { width: 100%; height: 70px; }
.spark { stroke-dasharray: 1; stroke-dashoffset: 1; transition: stroke-dashoffset 1.6s ease 0.3s; }
.in .spark { stroke-dashoffset: 0; }
.js .gcard:not(.in) .spark { stroke-dashoffset: 1; }
.ml:not(.js) .spark { stroke-dashoffset: 0; }
.tele-r { display: grid; gap: 22px; align-content: center; }
.tele-p { font-size: 15px; line-height: 1.45; color: rgba(255, 255, 255, 0.8); max-width: 52ch; }
.prow { display: grid; gap: 8px; padding-top: 16px; border-top: 1px solid rgba(255, 255, 255, 0.16); }
.prow-top { display: flex; justify-content: space-between; align-items: center; font-size: 18px; letter-spacing: -0.02em; }
.tag { font-size: 10px; padding: 3px 8px; border-radius: 3px; color: #fff; }
.tag.kritis { background: var(--kritis); }
.tag.tinggi { background: var(--menipis); }
.tag.normal { background: var(--aman); }
.prow .sbar { background: rgba(255, 255, 255, 0.14); }
.sbar i.kritis { background: var(--kritis); }
.sbar i.tinggi { background: var(--menipis); }
.sbar i.normal { background: var(--lime2); }
.score { font-size: 10.5px; color: rgba(255, 255, 255, 0.7); }

/* FITUR */
.feats { display: grid; grid-template-columns: repeat(3, 1fr); border-top: 1px solid var(--line); border-left: 1px solid var(--line); }
.feat { display: grid; gap: 14px; align-content: start; padding: 26px 24px 32px; border-right: 1px solid var(--line); border-bottom: 1px solid var(--line); background: var(--paper); }
.feat h3 { font-weight: 500; font-size: 24px; line-height: 1.05; letter-spacing: -0.03em; }
.feat p { font-size: 14px; line-height: 1.45; color: var(--muted); max-width: 40ch; }
.chip.br { background: transparent; border: 1px solid rgba(79, 138, 18, 0.5); color: var(--lime-ink); }

/* PERAN */
.peran { background: var(--paper); border-radius: 22px 22px 0 0; }
.actors { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0; border-top: 1px solid var(--line); }
.actor { display: grid; gap: 10px; align-content: start; padding: 22px 22px 8px 0; }
.actor + .actor { padding-left: 22px; border-left: 1px solid var(--line); }
.actor h3 { font-weight: 500; font-size: 20px; line-height: 1.1; letter-spacing: -0.02em; }
.actor p { font-size: 14px; line-height: 1.45; color: var(--muted); }

/* CTA */
.end { background: var(--paper); padding: 0 clamp(12px, 2vw, 32px) 24px; }
.end-in { display: grid; gap: 24px; justify-items: start; padding: clamp(40px, 6vw, 88px) clamp(20px, 4vw, 64px); border-radius: 22px; background: radial-gradient(60% 80% at 90% 10%, rgba(198, 243, 92, 0.55), transparent 65%), var(--mist); border: 1px solid var(--line); }
.foot { margin-top: 28px; font-size: 10px; color: var(--muted); padding: 0 8px; }

@media (max-width: 900px) {
  .menu { display: none; }
  .hero { grid-template-columns: 1fr; min-height: auto; padding-top: 88px; }
  .hero-art { order: -1; max-width: 520px; width: 100%; }
  .fern { width: 40%; }
  .strip { grid-template-columns: repeat(2, 1fr); }
  .steps { grid-template-columns: 1fr; border-top: 0; border-left: 1px solid var(--line); gap: 14px; }
  .step { grid-template-columns: 34px 1fr; padding: 0 0 0 16px; }
  .step::before { top: 5px; left: -4px; }
  .fefo, .tele-in, .feats, .actors, .map-spot-in, .access-grid { grid-template-columns: 1fr; }
  .actor, .actor + .actor { padding: 18px 0 8px; border-left: 0; border-top: 1px solid var(--line); }
}
@media (prefers-reduced-motion: reduce) {
  .js .rv { transition: none; opacity: 1; transform: none; }
  .dot, .route { animation: none; }
  .bar i, .sbar i, .spark { transition: none; }
}
.cta:focus-visible, .pin:focus-visible, .menu a:focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
</style>