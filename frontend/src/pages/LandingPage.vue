<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

// Exact Higgsfield & CloudFront assets from Mossline spec
const ASSETS = {
  video:
    'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261106_025717_906b886d-9a9a-4dea-bab4-ae2454f8390e.mp4',
  heroStill:
    'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261106_031618_8ce6dca1-972d-429d-8d13-bf0691c37848.png&w=2400&q=88',
  heroCutout:
    'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261106_031657_baaa3380-5ece-482a-a623-a1838fd7653c.png&w=2400&q=90',
  rockSheet:
    'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261106_025635_82593f6a-1cf7-41c1-94ac-96fb89ebfd1a.png&w=2400&q=85',
  mastStill:
    'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261106_025630_9a37a1e0-2547-4973-8160-c75205993914.png&w=1400&q=82',
  cloudIsland:
    'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261106_025545_b003e5cc-e68f-4fee-b686-c217a5d81eea.png&w=1400&q=82',
}

// Template refs
const storyEl = ref(null)
const camBackEl = ref(null)
const camFrontEl = ref(null)
const canvasEl = ref(null)
const plateEl = ref(null)
const videoEl = ref(null)
const fogEl = ref(null)
const l0El = ref(null)
const l1El = ref(null)
const l2El = ref(null)
const l3El = ref(null)
const l4El = ref(null)
const heroCopyEl = ref(null)
const heroH1El = ref(null)
const heroLineEl = ref(null)
const hudEl = ref(null)
const capEl = ref(null)
const hintEl = ref(null)
const rk1El = ref(null)
const rk3El = ref(null)
const visionChipEl = ref(null)
const visionSubEl = ref(null)
const credEl = ref(null)
const carbonCardEl = ref(null)
const sparkLineEl = ref(null)
const progBarEl = ref(null)
const solEl = ref(null)

// Interactive reactive states
const activeHotspot = ref(null)
const activeFeat = ref(null)
const stationNumber = ref(0)
const statValues = ref(['0', '0', '0.0', '0.0'])

const visionLines = [
  ['Dari', 'Data', 'Tersebar', 'ke'],
  ['Distribusi', 'Cepat,'],
  ['Tepat', '&', 'Transparan'],
]

const accountingWords =
  'Basis data relasional SIGRA menyatukan stok per batch, alokasi otomatis FEFO, dan skor prioritas wilayah — agar bantuan tiba lebih cepat ke posko paling kritis.'.split(
    ' '
  )

const hotspots = [
  { id: 'hs-1', left: '12%', top: '58%', label: 'Posko Samarinda', value: 'Skor 87.4 · Kritis' },
  { id: 'hs-2', left: '33%', top: '41%', label: 'Posko Sebangau', value: 'Skor 81.2 · Kritis' },
  { id: 'hs-3', left: '70%', top: '66%', label: 'Gudang Balikpapan', value: '68% Kapasitas' },
  { id: 'hs-4', left: '83%', top: '47%', label: 'Posko Sintang', value: '58% Terpenuhi' },
]

const features = [
  { idx: '01', label: 'Manajemen stok komoditas per batch' },
  { idx: '02', label: 'Alokasi otomatis FEFO & FIFO' },
  { idx: '03', label: 'Skor prioritas wilayah (BR-39)' },
  { idx: '04', label: 'Konfirmasi penerimaan & selisih' },
  { idx: '05', label: 'Audit log & transparansi publik' },
]

const solutionCards = [
  {
    tag: '[Peta & prioritas]',
    titleLines: ['Peta 3D persebaran', 'posko Kalimantan'],
    body: 'Pantau status aman, menipis, dan kritis di seluruh posko serta rute distribusi aktif dari gudang BPBD dalam satu diorama 3D.',
    bg: ASSETS.mastStill,
    bgPos: '22% 70%',
    bgSize: '260%',
    route: '/peta',
  },
  {
    tag: '[Gudang & FEFO]',
    titleLines: ['Kontrol batch stok', '& peringatan exp'],
    body: 'Setiap barang masuk membentuk batch tersendiri. Distribusi otomatis memilih kedaluwarsa terdekat (FEFO) tanpa stok negatif.',
    bg: ASSETS.cloudIsland,
    bgPos: '50% 50%',
    bgSize: '190%',
    route: '/peta?tab=warehouse',
  },
  {
    tag: '[Warga & donatur]',
    titleLines: ['Donasi barang &', 'lacak kode unik'],
    body: 'Ajukan donasi barang, pantau 5 tahap perjalanan bantuan lewat kode unik, dan unduh laporan transparansi agregat secara terbuka.',
    bg: ASSETS.mastStill,
    bgPos: '62% 30%',
    bgSize: '230%',
    route: '/peta?tab=donations',
  },
]

const statTargets = [
  { target: 4270, label: 'Pengungsi terdata', type: 'comma' },
  { target: 47, label: 'Aturan bisnis (BR)', type: 'int' },
  { target: 16.4, label: 'Ton komoditas aktif', type: 'dec1' },
  { target: 99.4, label: '% Jejak audit log', type: 'dec1' },
]

// Card 3D pointer tilt handlers
function onCardMove(e) {
  const card = e.currentTarget
  const r = card.getBoundingClientRect()
  const x = (e.clientX - r.left) / r.width - 0.5
  const y = (e.clientY - r.top) / r.height - 0.5
  card.style.transform = `perspective(1000px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg)`
}

function onCardLeave(e) {
  e.currentTarget.style.transform = 'perspective(1000px) rotateY(0deg) rotateX(0deg)'
}

function scrollToBeat(fraction) {
  if (!storyEl.value) return
  const maxScroll = storyEl.value.offsetHeight - window.innerHeight
  window.scrollTo({ top: maxScroll * fraction, behavior: 'smooth' })
}

function scrollToSolutions() {
  if (!solEl.value) return
  solEl.value.scrollIntoView({ behavior: 'smooth' })
}

function goMap(path = '/peta') {
  router.push(path)
}

// --- Scroll + Video Frame-Cache Controller ---
let rafId = null
let cleanedUp = false
let statsStarted = false
let sparkLen = 260

onMounted(() => {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
  const seg = (p, a, b) => clamp((p - a) / (b - a))
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

  // --- Video frame cache (exact Mossline Section 5 spec) ---
  const FPS = 24
  let NF = 121
  let frames = new Array(NF)
  let cached = 0
  let want = 0
  let shown = -1
  let busy = false

  const cv = canvasEl.value
  const ctx = cv ? cv.getContext('2d') : null
  const vid = videoEl.value

  const grab = document.createElement('canvas')
  grab.width = 1600
  grab.height = 900
  const gctx = grab.getContext('2d')

  function sizeCanvas() {
    if (!cv) return
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    cv.width = Math.max(2, Math.round(cv.clientWidth * dpr))
    cv.height = Math.max(2, Math.round(cv.clientHeight * dpr))
    shown = -1
    drawWant()
  }

  function nearest(idx) {
    if (frames[idx]) return idx
    for (let k = 1; k < NF; k++) {
      if (idx - k >= 0 && frames[idx - k]) return idx - k
      if (idx + k < NF && frames[idx + k]) return idx + k
    }
    return -1
  }

  function drawWant() {
    if (busy || !ctx || !cv || cleanedUp) return
    const idx = nearest(want)
    if (idx < 0 || idx === shown) return
    const blob = frames[idx]
    if (!blob) return
    busy = true
    createImageBitmap(blob)
      .then((bmp) => {
        if (cleanedUp || !ctx || !cv) {
          bmp.close()
          return
        }
        const cw = cv.width
        const ch = cv.height
        const bw = bmp.width
        const bh = bmp.height
        const s = Math.max(cw / bw, ch / bh)
        const dw = bw * s
        const dh = bh * s
        ctx.clearRect(0, 0, cw, ch)
        ctx.drawImage(bmp, (cw - dw) / 2, (ch - dh) / 2, dw, dh)
        bmp.close()
        shown = idx
        busy = false
        if (nearest(want) !== shown) drawWant()
      })
      .catch(() => {
        busy = false
      })
  }

  function storeFrame(i, quality = 0.86) {
    if (!vid || cleanedUp) return
    try {
      gctx.drawImage(vid, 0, 0, grab.width, grab.height)
      grab.toBlob(
        (blob) => {
          if (!blob || cleanedUp) return
          if (!frames[i]) cached++
          frames[i] = blob
          if (i === want || shown < 0) drawWant()
        },
        'image/jpeg',
        quality
      )
    } catch {
      // Ignore CORS/decode errors gracefully; high-res still remains visible
    }
  }

  function startVideoCache() {
    if (!vid || cleanedUp) return
    const dur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : 5.04
    NF = Math.max(2, Math.round(dur * FPS))
    frames = new Array(NF)
    cached = 0

    // Frame 0 first at quality 0.9
    storeFrame(0, 0.9)

    if (typeof vid.requestVideoFrameCallback === 'function') {
      const step = (_now, meta) => {
        if (cleanedUp) return
        const i = Math.min(NF - 1, Math.round(meta.mediaTime * FPS))
        if (i > 0 && !frames[i]) {
          storeFrame(i, 0.86)
        }
        if (!vid.ended && cached < NF) {
          vid.requestVideoFrameCallback(step)
        }
      }
      vid.requestVideoFrameCallback(step)
      vid.play().catch(() => {})
    } else {
      // Seeked fallback
      let idx = 1
      const onSeeked = () => {
        if (cleanedUp) return
        storeFrame(idx, 0.86)
        idx++
        if (idx < NF) {
          vid.currentTime = Math.min(idx / FPS, Math.max(0, dur - 0.01))
        } else {
          vid.removeEventListener('seeked', onSeeked)
        }
      }
      vid.addEventListener('seeked', onSeeked)
      vid.currentTime = Math.min(1 / FPS, Math.max(0, dur - 0.01))
    }
  }

  if (vid) {
    if (vid.readyState >= 2) {
      startVideoCache()
    } else {
      vid.addEventListener('loadeddata', startVideoCache, { once: true })
    }
  }

  // --- Hero fern-overlap placement (exact Mossline Section 7 math) ---
  function layoutHero() {
    const hc = heroCopyEl.value
    const h1 = heroH1El.value
    const line = heroLineEl.value
    if (!hc || !h1 || !line) return
    const W = window.innerWidth
    const H = window.innerHeight
    if (W < 821) {
      hc.style.top = ''
      h1.style.fontSize = ''
      line.style.whiteSpace = ''
      return
    }
    const bw = W * 1.06
    const bh = H * 1.12
    const k = Math.max(bw / 1600, bh / 900)
    const fernTop = -0.09 * H + (bh - 900 * k) / 2 + 245 * k + 0.06 * H
    let fs = Math.min(104, 72 * k)
    line.style.whiteSpace = 'nowrap'
    h1.style.fontSize = `${fs}px`
    const lineW = line.scrollWidth
    if (lineW > W * 0.86) {
      fs = fs * ((W * 0.86) / lineW)
      h1.style.fontSize = `${fs}px`
    }
    const blockH = hc.offsetHeight
    hc.style.top = `${fernTop + 0.5 * fs - blockH}px`
  }

  // Sparkline exact stroke length
  if (sparkLineEl.value) {
    sparkLen = sparkLineEl.value.getTotalLength()
    sparkLineEl.value.style.strokeDasharray = `${sparkLen}`
    sparkLineEl.value.style.strokeDashoffset = `${sparkLen}`
  }

  // Query word/item node lists once for zero-allocation rAF updates
  const visionWords = Array.from(l2El.value?.querySelectorAll('.vw') || [])
  const acctWordNodes = Array.from(l3El.value?.querySelectorAll('.aw') || [])
  const hsNodes = Array.from(l3El.value?.querySelectorAll('.hs') || [])
  const featNodes = Array.from(l4El.value?.querySelectorAll('.feat-row') || [])

  // Pointer parallax state
  let mx = 0
  let my = 0
  let sx = 0
  let sy = 0
  let sp = 0
  let lastTs = performance.now()

  const onPointerMove = (e) => {
    mx = e.clientX / window.innerWidth - 0.5
    my = e.clientY / window.innerHeight - 0.5
  }

  const onResize = () => {
    sizeCanvas()
    layoutHero()
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true })
  window.addEventListener('resize', onResize, { passive: true })

  sizeCanvas()
  layoutHero()
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (!cleanedUp) layoutHero()
    })
  }

  // Solutions stats count-up (1.6s cubic in-out)
  function startStatsCountUp() {
    if (statsStarted) return
    statsStarted = true
    const t0 = performance.now()
    const dur = 1600
    const tick = (now) => {
      if (cleanedUp) return
      const u = clamp((now - t0) / dur)
      const e = ease(u)
      statValues.value = statTargets.map((s) => {
        const v = s.target * e
        if (s.type === 'comma') return Math.round(v).toLocaleString('en-US')
        if (s.type === 'dec1') return v.toFixed(1)
        return String(Math.round(v))
      })
      if (u < 1) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }

  // --- Single rAF scroll controller (Section 12) ---
  function frame(now) {
    if (cleanedUp) return
    rafId = requestAnimationFrame(frame)

    const dt = Math.min(64, now - lastTs)
    lastTs = now

    const story = storyEl.value
    if (!story) return
    const rect = story.getBoundingClientRect()
    const denom = Math.max(1, story.offsetHeight - window.innerHeight)
    const p = clamp(-rect.top / denom)

    if (Math.abs(p - sp) < 0.0002) {
      sp = p
    } else {
      sp += (p - sp) * (1 - Math.pow(0.86, dt / 16.7))
    }

    sx += (mx - sx) * 0.06
    sy += (my - sy) * 0.06

    // Video frame scrubbing
    const vp = ease(seg(sp, 0.05, 0.7))
    want = Math.round(vp * (NF - 1))
    drawWant()

    // Camera transform on both .cam and .camF
    const camTx = -sx * 18
    const camTy = -sy * 12 + (1 - vp) * window.innerHeight * 0.06
    const camScale = 1 + 0.02 * (1 - vp)
    const camTransform = `translate3d(${camTx}px, ${camTy}px, 0) scale(${camScale})`
    if (camBackEl.value) camBackEl.value.style.transform = camTransform
    if (camFrontEl.value) camFrontEl.value.style.transform = camTransform

    // Seamless hero hand-off from high-res still + fern cut-out into video frame 0
    const ho = shown < 0 ? 0 : shown === 0 ? seg(sp, 0.06, 0.105) : 1
    const plateOp = 1 - ho
    if (plateEl.value) {
      plateEl.value.style.opacity = `${plateOp}`
      plateEl.value.style.visibility = plateOp <= 0.001 ? 'hidden' : 'visible'
    }
    if (camFrontEl.value) {
      camFrontEl.value.style.opacity = `${plateOp}`
      camFrontEl.value.style.visibility = plateOp <= 0.001 ? 'hidden' : 'visible'
    }

    // Floating rock sprites (Section 6)
    const fp = seg(sp, 0.02, 0.2)
    const fe = fp * fp
    const updateRock = (el, dx, dy, d) => {
      if (!el) return
      if (fp >= 1) {
        el.style.visibility = 'hidden'
        return
      }
      el.style.visibility = 'visible'
      const rx = dx * fp * 70 + sx * -24 * d
      const ry = dy * fp * 60 + sy * -16 * d
      el.style.transform = `translate3d(${rx}vw, ${ry}vh, 0) scale(${1 + fe * 1.6 * d})`
      el.style.filter = `blur(${fe * 5 * d}px)`
    }
    updateRock(rk1El.value, -0.3, -0.6, 1.3)
    updateRock(rk3El.value, 1, 0.55, 1.8)

    // Hero L0 & L1 (Section 7 & 12)
    const h = seg(sp, 0.02, 0.1)
    if (l0El.value) l0El.value.style.visibility = h >= 1 ? 'hidden' : 'visible'
    if (l1El.value) l1El.value.style.visibility = h >= 1 ? 'hidden' : 'visible'
    if (heroCopyEl.value) {
      heroCopyEl.value.style.transform = `translate3d(${-sx * 10}px, ${-h * 80 - sy * 6}px, 0) scale(${1 + h * 0.12})`
      heroCopyEl.value.style.filter = `blur(${h * 14}px)`
      heroCopyEl.value.style.opacity = `${1 - h}`
    }
    if (hudEl.value) {
      hudEl.value.style.transform = `translate3d(${sx * 26}px, ${sy * 18 - h * 40}px, 0)`
      hudEl.value.style.opacity = `${1 - seg(sp, 0.02, 0.08)}`
    }
    const chOp = 1 - seg(sp, 0.01, 0.05)
    if (capEl.value) capEl.value.style.opacity = `${chOp}`
    if (hintEl.value) hintEl.value.style.opacity = `${chOp}`

    // Fog bank (Section 8)
    const fg = ease(seg(sp, 0.38, 0.47))
    if (fogEl.value) {
      fogEl.value.style.visibility = fg <= 0.001 ? 'hidden' : 'visible'
      fogEl.value.style.opacity = `${fg}`
      fogEl.value.style.transform = `translate3d(${(fg - 1) * 18 + sx * -10}vw, ${sy * -6}px, 0)`
    }

    // Vision L2 (Section 9)
    const vIn = seg(sp, 0.16, 0.27)
    const vOut = seg(sp, 0.34, 0.42)
    const vVis = vIn > 0 && vOut < 1
    if (l2El.value) l2El.value.style.visibility = vVis ? 'visible' : 'hidden'
    if (vVis) {
      for (let i = 0; i < visionWords.length; i++) {
        const k = clamp(vIn * 1.6 - i * 0.08)
        const el = visionWords[i]
        el.style.transform = `translate3d(0, ${(1 - k) * 30 - vOut * 60}px, 0)`
        el.style.filter = `blur(${(1 - k) * 12 + vOut * 14}px)`
        el.style.opacity = `${k * (1 - vOut)}`
      }
      const subOp = clamp(vIn * 2 - 0.6) * (1 - vOut)
      const subLift = `translate3d(0, ${-vOut * 50}px, 0)`
      if (visionChipEl.value) {
        visionChipEl.value.style.opacity = `${subOp}`
        visionChipEl.value.style.transform = subLift
      }
      if (visionSubEl.value) {
        visionSubEl.value.style.opacity = `${subOp}`
        visionSubEl.value.style.transform = subLift
      }
    }

    // Accounting & 4 Hotspots L3 (Section 10)
    const aIn = seg(sp, 0.45, 0.55)
    const aOut = seg(sp, 0.63, 0.68)
    const aVis = aIn > 0 && aOut < 1
    if (l3El.value) l3El.value.style.visibility = aVis ? 'visible' : 'hidden'
    if (aVis) {
      const count = acctWordNodes.length || 1
      for (let i = 0; i < count; i++) {
        const k = clamp(aIn * 2.2 - (i / count) * 1.2)
        const wEl = acctWordNodes[i]
        wEl.style.opacity = `${(0.15 + 0.85 * k) * (1 - aOut)}`
        wEl.style.filter = `blur(${(1 - k) * 6 + aOut * 10}px)`
      }
      for (let i = 0; i < hsNodes.length; i++) {
        const k = seg(sp, 0.49 + i * 0.02, 0.53 + i * 0.02)
        const sc = k * (1 - aOut)
        hsNodes[i].style.transform = `translate3d(${sx * -30}px, ${sy * -20}px, 0) scale(${sc})`
        hsNodes[i].style.opacity = `${sc > 0.01 ? 1 : 0}`
      }
    }

    // Station L4 (Section 11)
    const sIn = seg(sp, 0.72, 0.82)
    if (l4El.value) l4El.value.style.visibility = sIn > 0 ? 'visible' : 'hidden'
    if (sIn > 0) {
      if (credEl.value) {
        credEl.value.style.opacity = `${sIn}`
        credEl.value.style.transform = `translate3d(0, ${(1 - sIn) * 30}px, 0)`
        credEl.value.style.filter = `blur(${(1 - sIn) * 8}px)`
      }
      const cIn = ease(seg(sp, 0.74, 0.86))
      if (carbonCardEl.value) {
        carbonCardEl.value.style.opacity = `${cIn}`
        carbonCardEl.value.style.transform = `perspective(900px) translate3d(${sx * -14}px, ${(1 - cIn) * 60 + sy * -10}px, 0) rotateY(${sx * 8}deg) rotateX(${-sy * 8}deg)`
      }
      stationNumber.value = Math.round(84 * seg(sp, 0.76, 0.9))
      if (sparkLineEl.value) {
        const spk = seg(sp, 0.77, 0.92)
        sparkLineEl.value.style.strokeDashoffset = `${sparkLen * (1 - spk)}`
      }
      for (let i = 0; i < featNodes.length; i++) {
        const k = ease(seg(sp, 0.76 + i * 0.025, 0.82 + i * 0.025))
        featNodes[i].style.opacity = `${k}`
        featNodes[i].style.transform = `translateX(${(1 - k) * 40}px)`
      }
    }

    // Progress bar
    if (progBarEl.value) {
      progBarEl.value.style.transform = `scaleX(${sp})`
    }

    // Solutions stats count-up trigger when #sol top passes 60% viewport height
    if (!statsStarted && solEl.value) {
      const sr = solEl.value.getBoundingClientRect()
      if (sr.top <= window.innerHeight * 0.6) {
        startStatsCountUp()
      }
    }
  }

  rafId = requestAnimationFrame(frame)

  onBeforeUnmount(() => {
    cleanedUp = true
    if (rafId) cancelAnimationFrame(rafId)
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('resize', onResize)
    if (vid) {
      try {
        vid.pause()
      } catch {
        // ignore
      }
    }
  })
})
</script>

<template>
  <div class="moss-landing">
    <!-- ==================== 3. FIXED NAVIGATION ==================== -->
    <nav class="ml-nav">
      <a href="#story" class="ml-logo" @click.prevent="scrollToBeat(0)">
        <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
          <path d="M16 2l12 7v14l-12 7-12-7V9z" fill="currentColor" />
          <path d="M16 8c-4 4-5 9-1 16 1-5 4-9 8-11-3 0-5 1-7 3 0-3 0-5 0-8z" fill="#c6f35c" />
        </svg>
        <span>SIGRA</span>
      </a>

      <div class="ml-menu">
        <a href="#sol" class="ml-mlink" @click.prevent="scrollToSolutions">
          <span>Solusi</span>
          <i class="ml-chev" />
        </a>
        <a href="#story" class="ml-mlink" @click.prevent="scrollToBeat(0.84)">
          <span>Alur FEFO</span>
          <i class="ml-chev" />
        </a>
        <a href="/peta" class="ml-mlink" @click.prevent="goMap('/peta')">
          <span>Peta 3D</span>
          <i class="ml-chev" />
        </a>
        <a href="/peta?tab=transparency" class="ml-mlink" @click.prevent="goMap('/peta?tab=transparency')">
          <span>Transparansi</span>
          <i class="ml-chev" />
        </a>
      </div>

      <div class="ml-right">
        <a href="/peta" class="ml-cta" @click.prevent="goMap('/peta')">
          <span>BUKA PETA 3D</span>
          <span class="ml-cta-box">›</span>
        </a>
      </div>
    </nav>

    <!-- ==================== 4. PINNED SCROLL STORY (640vh) ==================== -->
    <section id="story" ref="storyEl" class="ml-story">
      <div class="ml-stage">
        <!-- 1. Back Camera Box: Video Canvas + High-res Hero Still + Mist -->
        <div ref="camBackEl" class="cam">
          <canvas id="cv" ref="canvasEl" class="ml-cv" />
          <img ref="plateEl" :src="ASSETS.heroStill" alt="Floating moss island" class="plate" />
          <div class="mist" />
        </div>

        <!-- 2. Hidden Video Source for Frame-Cache Scrubbing -->
        <video
          id="push"
          ref="videoEl"
          :src="ASSETS.video"
          muted
          playsinline
          preload="auto"
          crossorigin="anonymous"
          class="ml-video"
        />

        <!-- 3. Fog Bank (Section 8) -->
        <div ref="fogEl" class="fog">
          <div class="f0" />
          <div class="f1" />
          <div class="f2" />
        </div>

        <!-- 4. Layer L0: Hero Headline (behind foreground fern cut-out!) -->
        <div ref="l0El" class="layer">
          <div ref="heroCopyEl" class="hero-copy">
            <span class="chip">Siaga Segera · Kalimantan</span>
            <h1 ref="heroH1El" class="hero-h1">
              <span ref="heroLineEl" class="hero-line">
                <span class="hero-rise">Siaga Logistik Kalimantan</span>
              </span>
            </h1>
          </div>
        </div>

        <!-- 5. Front Cut-out .cam.camF (Ferns overlap bottom of headline letters!) -->
        <div ref="camFrontEl" class="cam camF">
          <img :src="ASSETS.heroCutout" alt="" aria-hidden="true" />
        </div>

        <!-- 6. Two Floating Rock Sprites (Section 6) -->
        <div ref="rk1El" class="rock rk1" aria-hidden="true">
          <div class="bob bob1">
            <img
              :src="ASSETS.rockSheet"
              alt=""
              :style="{
                width: `${(1200 / 260) * 100}%`,
                left: `${(-30 / 260) * 100}%`,
                top: `${(-200 / 295) * 100}%`,
              }"
            />
          </div>
        </div>
        <div ref="rk3El" class="rock rk3" aria-hidden="true">
          <div class="bob bob3">
            <img
              :src="ASSETS.rockSheet"
              alt=""
              :style="{
                width: `${(1200 / 265) * 100}%`,
                left: `${(-895 / 265) * 100}%`,
                top: `${(-240 / 270) * 100}%`,
              }"
            />
          </div>
        </div>

        <!-- 7a. Layer L1: Hero HUD, Caption, Scroll Hint -->
        <div ref="l1El" class="layer">
          <div ref="hudEl" class="hud">
            <span class="hud-cross" aria-hidden="true" />
            <span class="chip">BPBD Kalimantan</span>
            <pre class="hud-pre">LAT  0.5170° S
LON 117.145° E
POSKO 5 AKTIF</pre>
          </div>

          <p ref="capEl" class="cap">
            Logistik bencana real-time.<br />
            Berbasis stok batch FEFO,<br />
            prioritas &amp; transparansi.
          </p>

          <div ref="hintEl" class="hint" @click="scrollToBeat(0.22)">
            <span class="hint-circ"><i class="hint-arr" /></span>
            <span>SCROLL TO EXPLORE</span>
          </div>
        </div>

        <!-- 7b. Layer L2: Vision Statement -->
        <div ref="l2El" class="layer" style="visibility: hidden">
          <div class="vision">
            <span ref="visionChipEl" class="chip">Visi SIGRA</span>
            <h2 class="vision-h2">
              <template v-for="(line, li) in visionLines" :key="li">
                <span v-for="(w, wi) in line" :key="`${li}-${wi}`" class="vw">{{ w }}&nbsp;</span>
                <br v-if="li < visionLines.length - 1" />
              </template>
            </h2>
            <p ref="visionSubEl" class="vision-p">
              Terobosan sistem basis data manajemen logistik bencana,<br />
              dirancang untuk BPBD, gudang, posko, dan warga.
            </p>
          </div>
        </div>

        <!-- 7c. Layer L3: Accounting Paragraph & 4 Lime Hotspots -->
        <div ref="l3El" class="layer" style="visibility: hidden">
          <p class="acct">
            <span v-for="(w, i) in accountingWords" :key="i" class="aw">{{ w }} </span>
          </p>

          <div
            v-for="hs in hotspots"
            :key="hs.id"
            class="hs"
            :class="{ on: activeHotspot === hs.id }"
            :style="{ left: hs.left, top: hs.top }"
            @click="activeHotspot = activeHotspot === hs.id ? null : hs.id"
          >
            <span class="hs-dot" aria-hidden="true" />
            <div class="hs-label">
              <span>{{ hs.label }}</span>
              <em>{{ hs.value }}</em>
            </div>
          </div>
        </div>

        <!-- 7d. Layer L4: Station Heading, Glass Telemetry Card, 5-Row Feature List -->
        <div ref="l4El" class="layer" style="visibility: hidden">
          <div ref="credEl" class="cred">
            <span class="cred-tag">✕ Posko Samarinda 01</span>
            <h2 class="cred-h2">Kendali logistik presisi untuk respon tanggap darurat</h2>
          </div>

          <div ref="carbonCardEl" class="ccard">
            <h4>Tingkat pemenuhan<br />logistik posko</h4>
            <div class="ccard-note">Kalimantan · 7 hari</div>
            <div class="ccard-num">
              <span>{{ stationNumber }}</span>
              <small>% tersalur</small>
            </div>
            <span class="chip ccard-tag">+4.270 jiwa</span>
            <svg viewBox="0 0 220 70" class="ccard-svg" aria-hidden="true">
              <polyline
                ref="sparkLineEl"
                fill="none"
                stroke="#c6f35c"
                stroke-width="1.6"
                points="0,60 30,55 60,57 90,44 120,46 150,30 180,24 214,10"
              />
              <circle cx="90" cy="44" r="2.4" fill="#ffffff" />
              <circle cx="150" cy="30" r="2.4" fill="#ffffff" />
              <circle cx="214" cy="10" r="3.4" fill="#c6f35c" />
            </svg>
            <div class="ccard-foot">H-4 · H-3 · H-2 · HARI INI</div>
          </div>

          <div class="feats">
            <div
              v-for="f in features"
              :key="f.idx"
              class="feat-row"
              :class="{ on: activeFeat === f.idx }"
              @click="activeFeat = activeFeat === f.idx ? null : f.idx"
            >
              <span class="feat-idx">{{ f.idx }}</span>
              <span class="feat-lbl">{{ f.label }}</span>
              <span class="feat-arr">→</span>
            </div>
          </div>
        </div>

        <!-- 8. Bottom Center Progress Bar -->
        <div class="prog" aria-hidden="true">
          <div ref="progBarEl" class="prog-bar" />
        </div>
      </div>
    </section>

    <!-- ==================== 13. SOLUTIONS WHITE ROUNDED PANEL ==================== -->
    <section id="sol" ref="solEl" class="sol">
      <div class="sol-head">
        <div>
          <span class="chip">Modul SIGRA</span>
          <h2>Mengelola setiap batch bantuan hingga tiba di posko</h2>
        </div>
        <div class="sol-head-right">
          <p>
            Stok per batch, alokasi otomatis FEFO, skor prioritas wilayah, dan laporan transparansi
            disatukan dalam satu basis data relasional — agar setiap pengiriman terverifikasi dari
            gudang hingga tangan pengungsi.
          </p>
          <button type="button" class="sol-enter-btn" @click="goMap('/peta')">
            <span>BUKA PETA DIORAMA 3D KALIMANTAN</span>
            <span class="ml-cta-box">›</span>
          </button>
        </div>
      </div>

      <div class="sol-cards">
        <article
          v-for="card in solutionCards"
          :key="card.tag"
          class="scard"
          @pointermove="onCardMove"
          @pointerleave="onCardLeave"
          @click="goMap(card.route)"
        >
          <div
            class="scard-bg"
            :style="{
              backgroundImage: `url('${card.bg}')`,
              backgroundPosition: card.bgPos,
              backgroundSize: card.bgSize,
            }"
          />
          <div class="scard-ov" />
          <div class="scard-top">
            <span class="mono">{{ card.tag }}</span>
            <span class="scard-circ">→</span>
          </div>
          <div class="scard-bot">
            <h3>
              <template v-for="(ln, idx) in card.titleLines" :key="idx">
                {{ ln }}<br v-if="idx < card.titleLines.length - 1" />
              </template>
            </h3>
            <p>{{ card.body }}</p>
          </div>
        </article>
      </div>

      <div class="sol-stats">
        <div v-for="(s, idx) in statTargets" :key="s.label" class="sstat">
          <div class="sstat-num">{{ statValues[idx] }}</div>
          <div class="sstat-lbl">{{ s.label }}</div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.moss-landing {
  position: relative;
  width: 100%;
  background: var(--mist);
  color: var(--ink);
}

/* ==================== 3. NAVIGATION ==================== */
.ml-nav {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 50;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  padding: 22px 34px;
}

.ml-logo {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  font-weight: 600;
  font-size: 21px;
  letter-spacing: -0.02em;
  width: max-content;
}

.ml-menu {
  display: flex;
  align-items: center;
  gap: 30px;
}

.ml-mlink {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-family: var(--mono);
  font-size: 11.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  transition: color 0.25s;
}

.ml-mlink:hover {
  color: var(--lime2);
}

.ml-chev {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-right: 1.3px solid currentColor;
  border-bottom: 1.3px solid currentColor;
  transform: translateY(-2px) rotate(45deg);
}

.ml-right {
  display: flex;
  justify-content: flex-end;
}

.ml-cta {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  font-family: var(--mono);
  font-size: 11.5px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  font-weight: 500;
}

.ml-cta-box {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 3px;
  background: var(--lime);
  color: var(--ink);
  font-size: 14px;
  line-height: 1;
  transition: transform 0.3s ease;
}

.ml-cta:hover .ml-cta-box,
.sol-enter-btn:hover .ml-cta-box {
  transform: translateX(3px);
}

/* ==================== 4. SCROLL STORY ==================== */
.ml-story {
  position: relative;
  height: 640vh;
}

.ml-stage {
  position: sticky;
  top: 0;
  height: 100vh;
  overflow: hidden;
  background: #dfe3e0;
}

.cam {
  position: absolute;
  inset: -9% -3% -3%;
  will-change: transform;
}

.ml-cv {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}

.plate {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  z-index: 2;
}

.mist {
  position: absolute;
  inset: -10%;
  z-index: 3;
  pointer-events: none;
  background:
    radial-gradient(40% 30% at 20% 80%, rgba(255, 255, 255, 0.55), transparent 70%),
    radial-gradient(35% 25% at 85% 30%, rgba(255, 255, 255, 0.4), transparent 70%);
  animation: drift 18s ease-in-out infinite alternate;
}

@keyframes drift {
  from {
    transform: translate3d(0, 0, 0);
  }
  to {
    transform: translate3d(4%, -2%, 0);
  }
}

.ml-video {
  position: absolute;
  width: 2px;
  height: 2px;
  opacity: 0;
  pointer-events: none;
}

/* Front cut-out mask: big island ferns in front of headline */
.camF {
  z-index: 6;
  pointer-events: none;
  visibility: hidden;
}

.camF img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  -webkit-mask-image: linear-gradient(90deg, transparent 25%, #000 27.5%, #000 71.5%, transparent 74%);
  mask-image: linear-gradient(90deg, transparent 25%, #000 27.5%, #000 71.5%, transparent 74%);
}

/* ==================== 6. FLOATING ROCK SPRITES ==================== */
.rock {
  position: absolute;
  overflow: hidden;
  z-index: 7;
  pointer-events: none;
  will-change: transform, filter;
}

.rk1 {
  left: 4%;
  top: 13%;
  width: 7.5vw;
  aspect-ratio: 260 / 295;
}

.rk3 {
  left: 80%;
  top: 58%;
  width: 14vw;
  aspect-ratio: 265 / 270;
}

.bob {
  position: absolute;
  inset: 0;
  animation: bob 7s ease-in-out infinite alternate;
}

.bob1 {
  animation-duration: 6s;
}

.bob3 {
  animation-duration: 8.5s;
  animation-delay: -3s;
}

.bob img {
  position: absolute;
  max-width: none;
  height: auto;
}

@keyframes bob {
  from {
    transform: translateY(-1.2%) rotate(-1.2deg);
  }
  to {
    transform: translateY(1.6%) rotate(1.4deg);
  }
}

/* ==================== 8. FOG BANK ==================== */
.fog {
  position: absolute;
  left: -8vw;
  top: -6vh;
  width: 56vw;
  height: 60vh;
  z-index: 4;
  pointer-events: none;
  visibility: hidden;
  opacity: 0;
  -webkit-mask-image: radial-gradient(
    ellipse 52% 48% at 46% 46%,
    #000 44%,
    rgba(0, 0, 0, 0.7) 64%,
    transparent 100%
  );
  mask-image: radial-gradient(
    ellipse 52% 48% at 46% 46%,
    #000 44%,
    rgba(0, 0, 0, 0.7) 64%,
    transparent 100%
  );
}

.fog > div {
  position: absolute;
  inset: 0;
}

.fog .f0 {
  background: radial-gradient(60% 55% at 40% 45%, #d9dddd, #cfd4d4 60%, #c9cfcf);
  filter: blur(10px);
}

.fog .f1 {
  inset: -20%;
  opacity: 0.55;
  filter: blur(14px);
  background-size: cover;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='700' height='460'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.006 0.014' numOctaves='3' seed='4'/%3E%3CfeColorMatrix values='0 0 0 0 .74 0 0 0 0 .78 0 0 0 0 .79 1.4 0 0 0 -.7'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  animation: fogA 26s ease-in-out infinite alternate;
}

.fog .f2 {
  inset: -20%;
  opacity: 0.9;
  filter: blur(8px);
  background-size: cover;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='700' height='460'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.004 0.009' numOctaves='4' seed='11'/%3E%3CfeColorMatrix values='0 0 0 0 .9 0 0 0 0 .92 0 0 0 0 .92 1.6 0 0 0 -.55'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  animation: fogB 19s ease-in-out infinite alternate;
}

@keyframes fogA {
  from {
    transform: translate3d(0, 0, 0) scale(1);
  }
  to {
    transform: translate3d(6%, 3%, 0) scale(1.08);
  }
}

@keyframes fogB {
  from {
    transform: translate3d(0, 0, 0) scale(1);
  }
  to {
    transform: translate3d(-7%, -2%, 0) scale(1.12);
  }
}

/* ==================== LAYERS ==================== */
.layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 5;
}

/* L1..L4 stack above front fern cutout & rocks */
.layer:nth-of-type(n + 5) {
  z-index: 8;
}

.layer > * {
  pointer-events: auto;
}

/* ==================== 7. HERO (L0 & L1) ==================== */
.hero-copy {
  position: absolute;
  left: 0;
  right: 0;
  top: 12.5vh;
  text-align: center;
  will-change: transform, filter, opacity;
}

.hero-h1 {
  font-weight: 500;
  font-size: clamp(44px, 6vw, 96px);
  line-height: 0.92;
  letter-spacing: -0.045em;
  margin-top: 18px;
  color: var(--ink);
}

.hero-line {
  display: block;
  overflow: hidden;
  padding-bottom: 0.06em;
  white-space: nowrap;
}

.hero-rise {
  display: inline-block;
  transform: translateY(105%);
  animation: rise 1.1s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
}

@keyframes rise {
  to {
    transform: none;
  }
}

.hud {
  position: absolute;
  left: 53.5%;
  top: 62%;
  will-change: transform, opacity;
}

.hud::after {
  content: '';
  position: absolute;
  left: -8px;
  top: -8px;
  right: -14px;
  bottom: -10px;
  border: 1px solid rgba(255, 255, 255, 0.55);
  pointer-events: none;
  clip-path: polygon(
    0 0, 14px 0, 14px 100%, 0 100%,
    0 calc(100% - 14px), 100% calc(100% - 14px), 100% 100%, 0 100%,
    calc(100% - 14px) 100%, calc(100% - 14px) 0, 100% 0, 100% 14px,
    0 14px, 0 0
  );
}

.hud-cross {
  position: absolute;
  left: -44px;
  top: 4px;
  width: 22px;
  height: 22px;
}

.hud-cross::before,
.hud-cross::after {
  content: '';
  position: absolute;
  background: #ffffff;
}

.hud-cross::before {
  left: 0;
  right: 0;
  top: 50%;
  height: 1px;
}

.hud-cross::after {
  top: 0;
  bottom: 0;
  left: 50%;
  width: 1px;
}

.hud-pre {
  font-family: var(--mono);
  font-size: 11px;
  letter-spacing: 0.12em;
  line-height: 1.65;
  color: #ffffff;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.35);
  margin-top: 12px;
}

.cap {
  position: absolute;
  left: 34px;
  bottom: 34px;
  padding-left: 16px;
  border-left: 2px solid var(--lime);
  font-family: var(--mono);
  font-size: 11.5px;
  line-height: 1.75;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  color: var(--ink2);
}

.hint {
  position: absolute;
  right: 34px;
  bottom: 36px;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-family: var(--mono);
  font-size: 11px;
  letter-spacing: 0.16em;
  color: var(--ink2);
  cursor: pointer;
}

.hint-circ {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 1.3px solid currentColor;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.hint-arr {
  width: 5px;
  height: 5px;
  border-right: 1.3px solid currentColor;
  border-bottom: 1.3px solid currentColor;
  transform: translateY(-1px) rotate(45deg);
  animation: nudge 1.6s ease-in-out infinite;
}

@keyframes nudge {
  0%,
  100% {
    transform: translateY(-2px) rotate(45deg);
  }
  50% {
    transform: translateY(1px) rotate(45deg);
  }
}

/* ==================== 9. VISION (L2) ==================== */
.vision {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: min(820px, 90vw);
  color: #ffffff;
  text-align: center;
}

.vision-h2 {
  font-weight: 500;
  font-size: clamp(34px, 4.6vw, 70px);
  line-height: 1;
  letter-spacing: -0.04em;
  margin: 18px 0 20px;
  text-shadow:
    0 2px 40px rgba(10, 30, 15, 0.55),
    0 1px 3px rgba(10, 30, 15, 0.3);
}

.vw {
  display: inline-block;
  will-change: transform, filter, opacity;
}

.vision-p {
  font-size: 16px;
  line-height: 1.45;
  text-shadow: 0 1px 14px rgba(10, 30, 15, 0.7);
}

/* ==================== 10. ACCOUNTING & HOTSPOTS (L3) ==================== */
.acct {
  position: absolute;
  left: 34px;
  top: 14vh;
  width: min(560px, 86vw);
  color: var(--ink);
  font-size: clamp(20px, 1.9vw, 29px);
  line-height: 1.16;
  letter-spacing: -0.02em;
  text-shadow: 0 0 24px rgba(255, 255, 255, 0.8);
}

.aw {
  display: inline-block;
  margin-right: 0.22em;
  will-change: opacity, filter;
}

.hs {
  position: absolute;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  transform-origin: center left;
  will-change: transform, opacity;
}

.hs-dot {
  position: relative;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--lime);
  flex-shrink: 0;
  transition: transform 0.25s ease;
  animation: ping 2.4s ease-out infinite;
}

.hs:hover .hs-dot {
  transform: scale(1.15);
}

.hs-dot::before,
.hs-dot::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  background: var(--ink);
  transform: translate(-50%, -50%);
}

.hs-dot::before {
  width: 10px;
  height: 1.4px;
}

.hs-dot::after {
  width: 1.4px;
  height: 10px;
}

@keyframes ping {
  0% {
    box-shadow: 0 0 0 0 rgba(198, 243, 92, 0.7);
  }
  70%,
  100% {
    box-shadow: 0 0 0 14px rgba(198, 243, 92, 0);
  }
}

.hs-label {
  font-family: var(--mono);
  font-size: 10.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ink);
  padding: 6px 9px;
  border-radius: 4px;
  background: rgba(246, 248, 245, 0.72);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  display: flex;
  flex-direction: column;
}

.hs-label em {
  font-style: normal;
  color: #4f8a12;
  font-weight: 500;
  max-height: 0;
  overflow: hidden;
  transition: max-height 0.45s ease, margin-top 0.35s ease;
}

.hs:hover .hs-label em,
.hs.on .hs-label em {
  max-height: 20px;
  margin-top: 3px;
}

/* ==================== 11. STATION (L4) ==================== */
.cred {
  position: absolute;
  left: 34px;
  top: 13vh;
  max-width: 380px;
  will-change: transform, filter, opacity;
}

.cred-tag {
  display: flex;
  width: max-content;
  background: var(--lime);
  color: var(--ink);
  font-family: var(--mono);
  font-size: 10.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  padding: 4px 8px;
  border-radius: 3px;
  margin-bottom: 14px;
}

.cred-h2 {
  color: var(--ink);
  font-weight: 500;
  font-size: clamp(22px, 2vw, 30px);
  line-height: 1.08;
  letter-spacing: -0.025em;
  text-shadow: 0 0 24px rgba(255, 255, 255, 0.8);
}

.ccard {
  position: absolute;
  left: 38%;
  top: 38vh;
  width: 250px;
  padding: 18px;
  border-radius: 10px;
  background: rgba(40, 58, 44, 0.32);
  border: 1px solid rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(16px) saturate(1.2);
  -webkit-backdrop-filter: blur(16px) saturate(1.2);
  color: #ffffff;
  will-change: transform, opacity;
}

.ccard h4 {
  font-size: 15px;
  font-weight: 500;
  line-height: 1.2;
}

.ccard-note {
  font-family: var(--mono);
  font-size: 9.5px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  opacity: 0.7;
  margin-top: 6px;
}

.ccard-num {
  margin-top: 14px;
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 46px;
  font-weight: 500;
  letter-spacing: -0.04em;
  line-height: 1;
}

.ccard-num small {
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: 0.08em;
  opacity: 0.85;
}

.ccard-tag {
  position: absolute;
  right: 16px;
  top: 96px;
}

.ccard-svg {
  width: 100%;
  height: 70px;
  margin-top: 10px;
  overflow: visible;
}

.ccard-foot {
  font-family: var(--mono);
  font-size: 9.5px;
  letter-spacing: 0.14em;
  opacity: 0.72;
  margin-top: 6px;
}

.feats {
  position: absolute;
  right: 34px;
  top: 30vh;
  width: min(400px, 36vw);
  padding: 6px 16px;
  border-radius: 10px;
  background: rgba(246, 248, 245, 0.62);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
}

.feat-row {
  display: grid;
  grid-template-columns: 30px 1fr 16px;
  gap: 8px;
  align-items: center;
  padding: 11px 0;
  border-bottom: 1px solid rgba(16, 41, 26, 0.14);
  font-family: var(--mono);
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  cursor: pointer;
  transition: color 0.3s, padding-left 0.3s;
}

.feat-row:last-child {
  border-bottom: none;
}

.feat-idx {
  opacity: 0.6;
}

.feat-arr {
  transition: transform 0.3s;
}

.feat-row:hover,
.feat-row.on {
  color: #4f8a12;
  padding-left: 6px;
}

.feat-row:hover .feat-arr,
.feat-row.on .feat-arr {
  transform: translateX(4px);
}

/* ==================== PROGRESS BAR ==================== */
.prog {
  position: absolute;
  left: 50%;
  bottom: 22px;
  transform: translateX(-50%);
  width: 120px;
  height: 2px;
  background: rgba(16, 41, 26, 0.18);
  border-radius: 2px;
  z-index: 10;
  overflow: hidden;
}

.prog-bar {
  width: 100%;
  height: 100%;
  background: var(--lime2);
  transform-origin: left center;
  transform: scaleX(0);
}

/* ==================== 13. SOLUTIONS PANEL (#sol) ==================== */
.sol {
  position: relative;
  z-index: 5;
  margin-top: -30vh;
  background: #ffffff;
  border-radius: 22px 22px 0 0;
  padding: 70px 34px 90px;
  box-shadow: 0 -30px 60px rgba(16, 41, 26, 0.12);
}

.sol-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 40px;
  flex-wrap: wrap;
}

.sol-head h2 {
  font-weight: 500;
  font-size: clamp(34px, 3.9vw, 58px);
  line-height: 1;
  letter-spacing: -0.04em;
  max-width: 640px;
  margin-top: 20px;
  color: var(--ink);
}

.sol-head-right {
  max-width: 380px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.sol-head-right p {
  font-size: 15px;
  line-height: 1.5;
  color: #4a5a4f;
}

.sol-enter-btn {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  width: max-content;
  padding: 10px 14px 10px 16px;
  border-radius: 6px;
  background: var(--ink);
  color: #ffffff;
  font-family: var(--mono);
  font-size: 11px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  cursor: pointer;
  border: none;
  transition: background 0.25s;
}

.sol-enter-btn:hover {
  background: var(--ink2);
}

.sol-cards {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  margin-top: 54px;
}

.scard {
  position: relative;
  height: 440px;
  border-radius: 12px;
  overflow: hidden;
  background: #1b3122;
  color: #ffffff;
  cursor: pointer;
  transition: transform 0.2s ease-out;
  will-change: transform;
}

.scard-bg {
  position: absolute;
  inset: 0;
  transition: transform 1.2s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.scard:hover .scard-bg {
  transform: scale(1.07);
}

.scard-ov {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(10, 25, 15, 0.45),
    transparent 35%,
    transparent 55%,
    rgba(10, 25, 15, 0.75)
  );
}

.scard-top {
  position: absolute;
  top: 18px;
  left: 18px;
  right: 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.scard-circ {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--lime);
  color: var(--ink);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  transition: transform 0.35s ease;
}

.scard:hover .scard-circ {
  transform: rotate(-45deg);
}

.scard-bot {
  position: absolute;
  left: 18px;
  right: 18px;
  bottom: 20px;
}

.scard-bot h3 {
  font-size: 25px;
  font-weight: 500;
  letter-spacing: -0.03em;
  line-height: 1.05;
}

.scard-bot p {
  font-size: 13.5px;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.85);
  max-height: 0;
  overflow: hidden;
  transition: max-height 0.6s ease, margin-top 0.4s ease;
}

.scard:hover .scard-bot p {
  max-height: 90px;
  margin-top: 10px;
}

.sol-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  margin-top: 60px;
  border-top: 1px solid #e0e5e0;
}

.sstat {
  padding-top: 22px;
}

.sstat-num {
  font-size: 44px;
  font-weight: 500;
  letter-spacing: -0.04em;
  line-height: 1;
  color: var(--ink);
}

.sstat-lbl {
  font-family: var(--mono);
  font-size: 10.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #6a7a6f;
  margin-top: 8px;
}

/* ==================== 14. RESPONSIVE (≤820px) ==================== */
@media (max-width: 820px) {
  .ml-nav {
    padding: 16px 18px;
  }
  .ml-menu {
    display: none;
  }
  .rk1 {
    width: 16vw;
  }
  .rk3 {
    width: 30vw;
    top: 70%;
  }
  .hero-line {
    white-space: normal;
  }
  .hud {
    left: 50%;
    top: 66%;
  }
  .cap {
    left: 18px;
    right: 18px;
    bottom: 70px;
  }
  .hint {
    right: 18px;
    bottom: 24px;
  }
  .cred {
    left: 18px;
    top: 11vh;
    max-width: 80vw;
  }
  .ccard {
    left: 18px;
    top: auto;
    bottom: 6vh;
    width: 210px;
  }
  .feats {
    right: 18px;
    top: auto;
    bottom: 6vh;
    width: 45vw;
  }
  .feat-row {
    font-size: 9.5px;
    grid-template-columns: 24px 1fr;
  }
  .feat-arr {
    display: none;
  }
  .sol {
    padding: 50px 18px 70px;
  }
  .sol-cards {
    grid-template-columns: 1fr;
  }
  .scard {
    height: 340px;
  }
  .sol-stats {
    grid-template-columns: repeat(2, 1fr);
    gap: 18px;
  }
}
</style>

