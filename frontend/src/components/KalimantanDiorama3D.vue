<script setup>
import { ref, onMounted, onBeforeUnmount, watch, computed } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import {
  Heart,
  Star,
  Users,
  Warehouse,
  ArrowUpRight,
  PackageCheck,
  AlertTriangle,
  Truck,
  RotateCcw,
} from 'lucide-vue-next'
import LocationSceneArt from './LocationSceneArt.vue'

const props = defineProps({
  locations: {
    type: Array,
    required: true,
  },
  routes: {
    type: Array,
    default: () => [],
  },
  selectedId: {
    type: String,
    default: null,
  },
  showRoutes: {
    type: Boolean,
    default: true,
  },
  roleId: {
    type: String,
    default: 'admin',
  },
})

const emit = defineEmits(['select', 'open-action', 'reset-view'])

const mountEl = ref(null)
const projectedMarkers = ref([])
const savedIds = ref(new Set(['pos-samarinda']))
const cardOffset = ref({ x: 0, y: 0, visible: false })

const selectedLocation = computed(
  () => props.locations.find((l) => l.id === props.selectedId) || null
)

// Geographic Kalimantan polygon in diorama coordinates (x: west->east, z: north->south)
const KALIMANTAN_POLY = [
  [-4.35, 0.75],
  [-4.45, -0.35],
  [-3.85, -1.15],
  [-2.75, -1.35],
  [-1.65, -2.15],
  [-0.55, -3.15],
  [0.85, -4.15],
  [2.15, -3.65],
  [2.75, -2.25],
  [3.95, -1.35],
  [3.45, -0.55],
  [2.85, 0.45],
  [2.45, 1.55],
  [2.15, 2.75],
  [1.45, 3.85],
  [0.25, 3.75],
  [-0.75, 3.15],
  [-1.95, 3.05],
  [-3.15, 2.55],
  [-3.95, 1.75],
]

function pointInPoly(x, z, poly) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0]
    const zi = poly[i][1]
    const xj = poly[j][0]
    const zj = poly[j][1]
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi
    if (intersect) inside = !inside
  }
  return inside
}

function distToPolyEdge(x, z, poly) {
  let minD = Infinity
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const ax = poly[j][0]
    const az = poly[j][1]
    const bx = poly[i][0]
    const bz = poly[i][1]
    const abx = bx - ax
    const abz = bz - az
    const t = Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / (abx * abx + abz * abz + 1e-9)))
    const d = Math.hypot(x - (ax + t * abx), z - (az + t * abz))
    if (d < minD) minD = d
  }
  return minD
}

function distToPolyline(x, z, pts) {
  let minD = Infinity
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0]
    const az = pts[i][1]
    const bx = pts[i + 1][0]
    const bz = pts[i + 1][1]
    const abx = bx - ax
    const abz = bz - az
    const t = Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / (abx * abx + abz * abz + 1e-9)))
    const d = Math.hypot(x - (ax + t * abx), z - (az + t * abz))
    if (d < minD) minD = d
  }
  return minD
}

const RIVER_KAPUAS = [
  [-0.6, -1.2],
  [-1.35, -0.55],
  [-2.15, -0.15],
  [-2.65, 0.12],
  [-3.45, 0.25],
  [-4.3, 0.42],
]
const RIVER_MAHAKAM = [
  [0.25, -1.45],
  [0.95, -0.95],
  [1.45, -0.45],
  [2.05, 0.15],
  [2.45, 0.48],
  [2.95, 0.62],
]
const RIVER_BARITO = [
  [0.35, -0.75],
  [0.15, 0.35],
  [-0.05, 1.35],
  [0.25, 2.35],
  [0.52, 3.15],
  [0.42, 3.82],
]

function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123
  return s - Math.floor(s)
}

function smoothNoise(x, z) {
  const ix = Math.floor(x)
  const iz = Math.floor(z)
  const fx = x - ix
  const fz = z - iz
  const ux = fx * fx * (3 - 2 * fx)
  const uz = fz * fz * (3 - 2 * fz)
  const a = hash2(ix, iz)
  const b = hash2(ix + 1, iz)
  const c = hash2(ix, iz + 1)
  const d = hash2(ix + 1, iz + 1)
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz
}

function fbm(x, z) {
  let v = 0
  let amp = 0.5
  let freq = 1
  for (let i = 0; i < 4; i++) {
    v += amp * smoothNoise(x * freq, z * freq)
    freq *= 2.1
    amp *= 0.48
  }
  return v
}

function getRiverFactor(x, z) {
  const d1 = distToPolyline(x, z, RIVER_KAPUAS)
  const d2 = distToPolyline(x, z, RIVER_MAHAKAM)
  const d3 = distToPolyline(x, z, RIVER_BARITO)
  return Math.max(0, 1 - Math.min(d1, d2, d3) / 0.28)
}

function getTerrainHeight(x, z) {
  if (!pointInPoly(x, z, KALIMANTAN_POLY)) return 0
  const edgeD = distToPolyEdge(x, z, KALIMANTAN_POLY)
  const edgeRamp = Math.min(1, edgeD / 0.55)

  let h = 0.38 + edgeRamp * 0.14
  const muller1 = Math.exp(-((x + 0.15) ** 2 / 3.2 + (z + 1.55) ** 2 / 2.0)) * 1.15
  const muller2 = Math.exp(-((x - 1.2) ** 2 / 1.8 + (z + 2.45) ** 2 / 1.6)) * 0.95
  const schwaner = Math.exp(-((x + 1.45) ** 2 / 2.2 + (z - 0.55) ** 2 / 1.4)) * 0.72
  const meratus = Math.exp(-((x - 1.35) ** 2 / 0.85 + (z - 2.35) ** 2 / 1.4)) * 0.68
  const sebangauMound = Math.exp(-((x + 0.45) ** 2 / 0.55 + (z - 2.05) ** 2 / 0.55)) * 0.34
  const detail = (fbm(x * 0.75 + 4.2, z * 0.75 + 1.9) - 0.42) * 0.45

  h += (muller1 + muller2 + schwaner + meratus + sebangauMound + detail) * (0.35 + 0.65 * edgeRamp)

  const rf = getRiverFactor(x, z)
  if (rf > 0) {
    h = h * (1 - rf * 0.55) + 0.34 * (rf * 0.55)
  }

  return Math.max(0.32, h)
}

// Pale misty limestone / architectural tabletop texture matching Mossline #dfe3e0
function createMistyStoneTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#dce1de'
  ctx.fillRect(0, 0, 512, 512)

  for (let i = 0; i < 200; i++) {
    const x = Math.random() * 512
    const y = Math.random() * 512
    const r = 24 + Math.random() * 88
    const g = ctx.createRadialGradient(x, y, 2, x, y, r)
    const bright = Math.random() > 0.45
    g.addColorStop(0, bright ? 'rgba(255, 255, 255, 0.25)' : 'rgba(155, 168, 160, 0.14)')
    g.addColorStop(1, 'rgba(220, 225, 222, 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  // Subtle botanical grid micro-grain
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 512
    const y = Math.random() * 512
    const a = 0.02 + Math.random() * 0.04
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(16,41,26,${a})` : `rgba(255,255,255,${a * 1.4})`
    ctx.fillRect(x, y, 1.5, 1.5)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(6, 6)
  return tex
}

// Sculpted 3D Kalimantan Moss Island harmonized with Mossline landing island
function createKalimantanDiorama() {
  const group = new THREE.Group()
  const gridN = 132
  const minX = -4.9
  const maxX = 4.4
  const minZ = -4.5
  const maxZ = 4.3
  const dx = (maxX - minX) / gridN
  const dz = (maxZ - minZ) / gridN

  const inside = Array.from({ length: gridN + 1 }, () => new Uint8Array(gridN + 1))
  const heights = Array.from({ length: gridN + 1 }, () => new Float32Array(gridN + 1))

  for (let iz = 0; iz <= gridN; iz++) {
    const z = minZ + iz * dz
    for (let ix = 0; ix <= gridN; ix++) {
      const x = minX + ix * dx
      if (pointInPoly(x, z, KALIMANTAN_POLY)) {
        inside[iz][ix] = 1
        heights[iz][ix] = getTerrainHeight(x, z)
      }
    }
  }

  const positions = []
  const colors = []

  // Mossline botanical palette: vibrant forest moss + mineral rivers + dark slate-forest rock sides
  const cRiverDeep = new THREE.Color('#4a95a6')
  const cRiverBright = new THREE.Color('#b6e8f0')
  const cLowland = new THREE.Color('#2c4a26')
  const cMoss = new THREE.Color('#5a8032')
  const cMossSun = new THREE.Color('#86ad42')
  const cHighland = new THREE.Color('#2f4a33')
  const cPeak = new THREE.Color('#203326')
  const cBurn = new THREE.Color('#8a3520')
  const cRockSide = new THREE.Color('#17291f')
  const cRockEdge = new THREE.Color('#263f30')

  function vertexColorAt(x, z, h) {
    const rf = getRiverFactor(x, z)
    const tmp = new THREE.Color()

    if (rf > 0.36) {
      const t = Math.min(1, (rf - 0.36) / 0.55)
      tmp.copy(cRiverDeep).lerp(cRiverBright, t * 0.85)
      return tmp
    }

    const n = fbm(x * 1.4 + 8, z * 1.4 - 3)
    if (h < 0.62) {
      tmp.copy(cLowland).lerp(cMoss, Math.min(1, (h - 0.34) / 0.28 + n * 0.35))
    } else if (h < 1.05) {
      tmp.copy(cMoss).lerp(cMossSun, Math.min(1, n * 0.72))
    } else if (h < 1.35) {
      tmp.copy(cMoss).lerp(cHighland, (h - 1.05) / 0.3)
    } else {
      tmp.copy(cHighland).lerp(cPeak, Math.min(1, (h - 1.35) / 0.5))
    }

    if (rf > 0.08) {
      tmp.lerp(cRiverDeep, (rf - 0.08) * 0.55)
    }

    // Subtle warm peatland scorch at Karhutla Sebangau
    const dFire = Math.hypot(x + 0.45, z - 2.05)
    if (dFire < 0.68) {
      const ft = Math.pow(1 - dFire / 0.68, 1.8)
      tmp.lerp(cBurn, ft * 0.65)
    }

    return tmp
  }

  function pushTri(ax, ay, az, ca, bx, by, bz, cb, cx, cy, cz, cc) {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz)
    colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b)
  }

  for (let iz = 0; iz < gridN; iz++) {
    for (let ix = 0; ix < gridN; ix++) {
      if (!(inside[iz][ix] && inside[iz][ix + 1] && inside[iz + 1][ix] && inside[iz + 1][ix + 1])) continue
      const x0 = minX + ix * dx
      const x1 = x0 + dx
      const z0 = minZ + iz * dz
      const z1 = z0 + dz
      const h00 = heights[iz][ix]
      const h10 = heights[iz][ix + 1]
      const h01 = heights[iz + 1][ix]
      const h11 = heights[iz + 1][ix + 1]
      const c00 = vertexColorAt(x0, z0, h00)
      const c10 = vertexColorAt(x1, z0, h10)
      const c01 = vertexColorAt(x0, z1, h01)
      const c11 = vertexColorAt(x1, z1, h11)
      pushTri(x0, h00, z0, c00, x0, h01, z1, c01, x1, h10, z0, c10)
      pushTri(x1, h10, z0, c10, x0, h01, z1, c01, x1, h11, z1, c11)
    }
  }

  const baseY = 0.0
  for (let iz = 0; iz < gridN; iz++) {
    for (let ix = 0; ix < gridN; ix++) {
      if (!(inside[iz][ix] && inside[iz][ix + 1] && inside[iz + 1][ix] && inside[iz + 1][ix + 1])) continue
      const x0 = minX + ix * dx
      const x1 = x0 + dx
      const z0 = minZ + iz * dz
      const z1 = z0 + dz

      const isSolid = (cx, cz) =>
        cx >= 0 &&
        cx < gridN &&
        cz >= 0 &&
        cz < gridN &&
        inside[cz][cx] &&
        inside[cz][cx + 1] &&
        inside[cz + 1][cx] &&
        inside[cz + 1][cx + 1]

      if (!isSolid(ix, iz - 1)) {
        const h0 = heights[iz][ix]
        const h1 = heights[iz][ix + 1]
        pushTri(x0, h0, z0, cRockEdge, x1, h1, z0, cRockEdge, x0, baseY, z0, cRockSide)
        pushTri(x1, h1, z0, cRockEdge, x1, baseY, z0, cRockSide, x0, baseY, z0, cRockSide)
      }
      if (!isSolid(ix, iz + 1)) {
        const h0 = heights[iz + 1][ix]
        const h1 = heights[iz + 1][ix + 1]
        pushTri(x0, h0, z1, cRockEdge, x0, baseY, z1, cRockSide, x1, h1, z1, cRockEdge)
        pushTri(x1, h1, z1, cRockEdge, x0, baseY, z1, cRockSide, x1, baseY, z1, cRockSide)
      }
      if (!isSolid(ix - 1, iz)) {
        const h0 = heights[iz][ix]
        const h1 = heights[iz + 1][ix]
        pushTri(x0, h0, z0, cRockEdge, x0, baseY, z0, cRockSide, x0, h1, z1, cRockEdge)
        pushTri(x0, h1, z1, cRockEdge, x0, baseY, z0, cRockSide, x0, baseY, z1, cRockSide)
      }
      if (!isSolid(ix + 1, iz)) {
        const h0 = heights[iz][ix + 1]
        const h1 = heights[iz + 1][ix + 1]
        pushTri(x1, h0, z0, cRockEdge, x1, h1, z1, cRockEdge, x1, baseY, z0, cRockSide)
        pushTri(x1, h1, z1, cRockEdge, x1, baseY, z1, cRockSide, x1, baseY, z0, cRockSide)
      }
    }
  }

  const geom = new THREE.BufferGeometry()
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geom.computeVertexNormals()

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.04,
  })

  const mesh = new THREE.Mesh(geom, mat)
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)

  return group
}

// --- Three.js runtime references ---
let renderer = null
let scene = null
let camera = null
let controls = null
let animFrameId = null
let resizeObserver = null
let pulseRings = []
let beaconGroup = null
let emberParticles = null
let emberData = []
let routeGroup = null
let cargoPulses = []
let selectionRing = null
const defaultCamPos = new THREE.Vector3(0.4, 7.6, 8.9)
const defaultTarget = new THREE.Vector3(-0.1, 0.35, 0.35)

function buildBeacons() {
  if (!scene) return
  if (beaconGroup) {
    scene.remove(beaconGroup)
    beaconGroup.traverse((o) => {
      if (o.geometry) o.geometry.dispose()
      if (o.material) o.material.dispose()
    })
  }
  beaconGroup = new THREE.Group()
  pulseRings = []

  for (const loc of props.locations) {
    const lx = loc.mapPos.x
    const lz = loc.mapPos.z
    const ly = getTerrainHeight(lx, lz)

    const isHub = loc.type === 'gudang'
    const bGeo = isHub ? new THREE.BoxGeometry(0.24, 0.12, 0.18) : new THREE.BoxGeometry(0.16, 0.11, 0.16)
    const bMat = new THREE.MeshStandardMaterial({
      color: '#10291a',
      emissive: isHub ? '#c6f35c' : loc.status === 'kritis' ? '#d93829' : '#c6f35c',
      emissiveIntensity: 0.35,
      roughness: 0.45,
    })
    const bMesh = new THREE.Mesh(bGeo, bMat)
    bMesh.position.set(lx, ly + 0.055, lz)
    bMesh.castShadow = true
    beaconGroup.add(bMesh)

    const ringColor =
      loc.status === 'kritis' ? '#d93829' : loc.status === 'menipis' ? '#d97706' : '#a9dd3a'
    const rGeo = new THREE.RingGeometry(0.13, 0.18, 32)
    const rMat = new THREE.MeshBasicMaterial({
      color: ringColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    })
    const ring = new THREE.Mesh(rGeo, rMat)
    ring.rotation.x = -Math.PI / 2
    ring.position.set(lx, ly + 0.025, lz)
    beaconGroup.add(ring)
    pulseRings.push({ mesh: ring, phase: Math.random() * Math.PI * 2, status: loc.status })
  }

  scene.add(beaconGroup)
}

function buildRoutes() {
  if (!scene) return
  if (routeGroup) {
    scene.remove(routeGroup)
    routeGroup.traverse((o) => {
      if (o.geometry) o.geometry.dispose()
      if (o.material) o.material.dispose()
    })
  }
  routeGroup = new THREE.Group()
  cargoPulses = []

  if (!props.showRoutes) return

  const locMap = new Map(props.locations.map((l) => [l.id, l]))

  for (const rt of props.routes) {
    const fromLoc = locMap.get(rt.fromId)
    const toLoc = locMap.get(rt.toId)
    if (!fromLoc || !toLoc) continue

    // Harmonize route colors to Mossline: critical crimson or forest-lime
    const routeCol = rt.color === '#ef5347' ? '#d93829' : '#4f8a12'
    const orbCol = rt.color === '#ef5347' ? '#d93829' : '#c6f35c'

    const y1 = getTerrainHeight(fromLoc.mapPos.x, fromLoc.mapPos.z) + 0.14
    const y2 = getTerrainHeight(toLoc.mapPos.x, toLoc.mapPos.z) + 0.14
    const start = new THREE.Vector3(fromLoc.mapPos.x, y1, fromLoc.mapPos.z)
    const end = new THREE.Vector3(toLoc.mapPos.x, y2, toLoc.mapPos.z)
    const mid = start.clone().lerp(end, 0.5)
    mid.y += 0.95 + start.distanceTo(end) * 0.16

    const curve = new THREE.QuadraticBezierCurve3(start, mid, end)
    const points = curve.getPoints(48)
    const geo = new THREE.BufferGeometry().setFromPoints(points)
    const mat = new THREE.LineBasicMaterial({
      color: new THREE.Color(routeCol),
      transparent: true,
      opacity: 0.72,
    })
    routeGroup.add(new THREE.Line(geo, mat))

    const orbGeo = new THREE.SphereGeometry(0.075, 12, 12)
    const orbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(orbCol) })
    const orb = new THREE.Mesh(orbGeo, orbMat)
    routeGroup.add(orb)
    cargoPulses.push({ mesh: orb, curve, speed: 0.22 + Math.random() * 0.12, t: Math.random() })
  }

  scene.add(routeGroup)
}

function initScene() {
  const container = mountEl.value
  if (!container) return

  const width = container.clientWidth || window.innerWidth
  const height = container.clientHeight || window.innerHeight

  scene = new THREE.Scene()
  // Exact Mossline pale-mist sky (#dfe3e0)
  scene.background = new THREE.Color('#dfe3e0')
  scene.fog = new THREE.FogExp2('#dfe3e0', 0.036)

  camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100)
  camera.position.copy(defaultCamPos)

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.setSize(width, height)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  container.appendChild(renderer.domElement)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.target.copy(defaultTarget)
  controls.enableDamping = true
  controls.dampingFactor = 0.06
  controls.maxPolarAngle = Math.PI / 2.25
  controls.minPolarAngle = 0.35
  controls.minDistance = 5.2
  controls.maxDistance = 17.5
  controls.rotateSpeed = 0.65

  // Soft daylight overcast Mossline illumination
  const hemi = new THREE.HemisphereLight('#f6f8f5', '#8ca08f', 1.15)
  scene.add(hemi)

  const keyLight = new THREE.DirectionalLight('#fffef8', 1.75)
  keyLight.position.set(6.5, 12.5, 5.5)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.width = 2048
  keyLight.shadow.mapSize.height = 2048
  keyLight.shadow.camera.near = 2
  keyLight.shadow.camera.far = 28
  keyLight.shadow.camera.left = -8
  keyLight.shadow.camera.right = 8
  keyLight.shadow.camera.top = 8
  keyLight.shadow.camera.bottom = -8
  keyLight.shadow.bias = -0.0005
  scene.add(keyLight)

  const rimLight = new THREE.DirectionalLight('#c6f35c', 0.35)
  rimLight.position.set(-7.5, 5.5, -6.5)
  scene.add(rimLight)

  // Pale misty mineral tabletop receiving soft island shadow
  const deskTex = createMistyStoneTexture()
  const deskGeo = new THREE.PlaneGeometry(50, 50)
  const deskMat = new THREE.MeshStandardMaterial({
    map: deskTex,
    roughness: 0.94,
    metalness: 0.02,
  })
  const desk = new THREE.Mesh(deskGeo, deskMat)
  desk.rotation.x = -Math.PI / 2
  desk.position.y = 0
  desk.receiveShadow = true
  scene.add(desk)

  // Sculpted 3D Kalimantan Moss Island
  const diorama = createKalimantanDiorama()
  scene.add(diorama)

  // Karhutla Sebangau hotspot embers + misty haze wisps
  const fireX = -0.45
  const fireZ = 2.05
  const fireY = getTerrainHeight(fireX, fireZ)
  const craterGeo = new THREE.CircleGeometry(0.15, 24)
  const craterMat = new THREE.MeshBasicMaterial({
    color: '#e55336',
    transparent: true,
    opacity: 0.88,
  })
  const crater = new THREE.Mesh(craterGeo, craterMat)
  crater.rotation.x = -Math.PI / 2
  crater.position.set(fireX, fireY + 0.03, fireZ)
  scene.add(crater)

  const pCount = 40
  const pPositions = new Float32Array(pCount * 3)
  const pColors = new Float32Array(pCount * 3)
  emberData = []
  const cEmber = new THREE.Color('#e55336')
  const cSmoke = new THREE.Color('#6b7a70')

  for (let i = 0; i < pCount; i++) {
    const isSmoke = i >= 18
    const phase = Math.random()
    emberData.push({
      phase,
      speed: isSmoke ? 0.16 + Math.random() * 0.1 : 0.28 + Math.random() * 0.2,
      spread: isSmoke ? 0.26 : 0.14,
      angle: Math.random() * Math.PI * 2,
      maxH: isSmoke ? 1.35 : 0.85,
    })
    pPositions[i * 3] = fireX
    pPositions[i * 3 + 1] = fireY + phase
    pPositions[i * 3 + 2] = fireZ
    const col = isSmoke ? cSmoke : cEmber
    pColors[i * 3] = col.r
    pColors[i * 3 + 1] = col.g
    pColors[i * 3 + 2] = col.b
  }
  const emberGeo = new THREE.BufferGeometry()
  emberGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3))
  emberGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3))
  const emberMat = new THREE.PointsMaterial({
    size: 0.095,
    vertexColors: true,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  })
  emberParticles = new THREE.Points(emberGeo, emberMat)
  scene.add(emberParticles)

  // Miniature architectural field-stations & warehouses with lime/status beacons
  buildBeacons()

  // Electric-lime selection halo ring under active marker
  const selGeo = new THREE.RingGeometry(0.22, 0.28, 40)
  const selMat = new THREE.MeshBasicMaterial({
    color: '#c6f35c',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95,
  })
  selectionRing = new THREE.Mesh(selGeo, selMat)
  selectionRing.rotation.x = -Math.PI / 2
  selectionRing.visible = false
  scene.add(selectionRing)

  buildRoutes()

  resizeObserver = new ResizeObserver(() => {
    if (!container || !renderer || !camera) return
    const w = container.clientWidth
    const h = container.clientHeight
    if (w > 0 && h > 0) {
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }
  })
  resizeObserver.observe(container)

  const clock = new THREE.Clock()
  const projVec = new THREE.Vector3()

  function animate() {
    animFrameId = requestAnimationFrame(animate)
    const dt = Math.min(clock.getDelta(), 0.05)
    const elapsed = clock.getElapsedTime()

    controls.update()

    if (emberParticles) {
      const posAttr = emberParticles.geometry.attributes.position
      for (let i = 0; i < emberData.length; i++) {
        const d = emberData[i]
        d.phase = (d.phase + dt * d.speed) % 1
        const r = d.spread * d.phase
        const swirl = d.angle + elapsed * 0.65
        posAttr.setXYZ(
          i,
          fireX + Math.cos(swirl) * r,
          fireY + 0.06 + d.phase * d.maxH,
          fireZ + Math.sin(swirl) * r
        )
      }
      posAttr.needsUpdate = true
    }

    for (const pr of pulseRings) {
      if (pr.status === 'kritis') {
        const s = 1 + ((elapsed * 0.85 + pr.phase) % 1) * 1.15
        pr.mesh.scale.set(s, s, 1)
        pr.mesh.material.opacity = Math.max(0, 0.82 * (1 - ((elapsed * 0.85 + pr.phase) % 1)))
      } else {
        const s = 1 + Math.sin(elapsed * 2 + pr.phase) * 0.12
        pr.mesh.scale.set(s, s, 1)
      }
    }

    for (const cp of cargoPulses) {
      cp.t = (cp.t + dt * cp.speed) % 1
      cp.curve.getPointAt(cp.t, cp.mesh.position)
    }

    const sel = selectedLocation.value
    if (sel && selectionRing) {
      const sy = getTerrainHeight(sel.mapPos.x, sel.mapPos.z)
      selectionRing.position.set(sel.mapPos.x, sy + 0.032, sel.mapPos.z)
      const pulse = 1 + Math.sin(elapsed * 3.5) * 0.08
      selectionRing.scale.set(pulse, pulse, 1)
      selectionRing.visible = true
    } else if (selectionRing) {
      selectionRing.visible = false
    }

    renderer.render(scene, camera)

    const rectW = container.clientWidth
    const rectH = container.clientHeight
    const nextMarkers = []
    let activeScreen = null

    for (const loc of props.locations) {
      const ly = getTerrainHeight(loc.mapPos.x, loc.mapPos.z) + 0.28
      projVec.set(loc.mapPos.x, ly, loc.mapPos.z)
      projVec.project(camera)
      const isVisible = projVec.z < 1
      const sx = (projVec.x * 0.5 + 0.5) * rectW
      const sy = (-projVec.y * 0.5 + 0.5) * rectH

      nextMarkers.push({ id: loc.id, loc, x: sx, y: sy, visible: isVisible })
      if (loc.id === props.selectedId && isVisible) {
        activeScreen = { x: sx, y: sy }
      }
    }

    projectedMarkers.value = nextMarkers

    if (activeScreen) {
      const clampedX = Math.max(245, Math.min(rectW - 190, activeScreen.x))
      const clampedY = Math.max(365, Math.min(rectH - 96, activeScreen.y - 36))
      cardOffset.value = { x: clampedX, y: clampedY, visible: true }
    } else {
      cardOffset.value = { x: 0, y: 0, visible: false }
    }
  }

  animate()
}

function resetCamera() {
  if (!camera || !controls) return
  camera.position.copy(defaultCamPos)
  controls.target.copy(defaultTarget)
  controls.update()
  emit('reset-view')
}

function toggleSave(id) {
  const next = new Set(savedIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  savedIds.value = next
}

watch(
  () => [props.showRoutes, props.routes, props.locations],
  () => {
    buildBeacons()
    buildRoutes()
  },
  { deep: true }
)

onMounted(() => {
  initScene()
})

onBeforeUnmount(() => {
  if (animFrameId) cancelAnimationFrame(animFrameId)
  if (resizeObserver) resizeObserver.disconnect()
  if (controls) controls.dispose()
  if (renderer) {
    renderer.dispose()
    if (renderer.domElement && renderer.domElement.parentNode) {
      renderer.domElement.parentNode.removeChild(renderer.domElement)
    }
  }
})

defineExpose({ resetCamera })
</script>

<template>
  <div class="relative w-full h-full select-none overflow-hidden bg-[#dfe3e0]">
    <!-- Three.js WebGL Mount -->
    <div
      ref="mountEl"
      class="w-full h-full cursor-grab active:cursor-grabbing"
      @dblclick="resetCamera"
    />

    <!-- Soft Mossline misty radial edge glow -->
    <div
      class="pointer-events-none absolute inset-0"
      style="
        background:
          radial-gradient(42% 32% at 18% 82%, rgba(255, 255, 255, 0.42), transparent 72%),
          radial-gradient(36% 28% at 86% 24%, rgba(255, 255, 255, 0.34), transparent 72%);
      "
    />

    <!-- 3D Projected Floating Pill Markers (Mossline Forest Ink + Frosted Paper Glass) -->
    <div class="pointer-events-none absolute inset-0 overflow-hidden">
      <button
        v-for="m in projectedMarkers"
        :key="m.id"
        v-show="m.visible"
        type="button"
        @click.stop="emit('select', m.id === selectedId ? null : m.id)"
        :style="{
          transform: `translate3d(${m.x}px, ${m.y}px, 0) translate(-50%, -100%)`,
          zIndex: m.id === selectedId ? 40 : 20,
        }"
        class="pointer-events-auto absolute top-0 left-0 group transition-shadow duration-200 focus:outline-none"
      >
        <!-- Selected Marker: Deep Forest Ink Pill with Electric Lime Ring -->
        <div
          v-if="m.id === selectedId"
          class="relative flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#10291a] text-white font-semibold text-xs shadow-[0_14px_30px_rgba(16,41,26,0.3)] ring-4 ring-[#c6f35c]/55"
        >
          <span
            class="w-2 h-2 rounded-full shrink-0"
            :class="{
              'bg-[#ef4444]': m.loc.status === 'kritis',
              'bg-amber-400': m.loc.status === 'menipis',
              'bg-[#c6f35c]': m.loc.status === 'aman',
            }"
          />
          <span class="font-mono-num tracking-tight">{{ m.loc.pillText }}</span>
          <span class="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#10291a]" />
        </div>

        <!-- Unselected Marker: Crisp Frosted Paper-Glass Pill -->
        <div
          v-else
          class="relative flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#f6f7f4]/88 hover:bg-white backdrop-blur-md text-[#10291a] border border-[#10291a]/15 hover:border-[#10291a]/35 text-xs font-medium shadow-[0_10px_24px_rgba(16,41,26,0.14)] transition-transform duration-150 group-hover:-translate-y-0.5"
        >
          <span
            class="w-2 h-2 rounded-full shrink-0"
            :class="{
              'bg-[#d93829]': m.loc.status === 'kritis',
              'bg-[#d97706]': m.loc.status === 'menipis',
              'bg-[#4f8a12]': m.loc.status === 'aman',
            }"
          />
          <span class="font-mono-num whitespace-nowrap">{{ m.loc.pillText }}</span>
        </div>
      </button>

      <!-- Floating Mossline Frosted-Paper Detail Card -->
      <div
        v-if="selectedLocation && cardOffset.visible"
        :key="selectedLocation.id"
        :style="{
          left: `${cardOffset.x}px`,
          top: `${cardOffset.y}px`,
        }"
        class="pointer-events-auto animate-card-pop absolute z-50 w-[336px] rounded-2xl moss-glass-strong p-3 text-left text-[#10291a]"
        @click.stop
      >
        <div class="relative">
          <LocationSceneArt
            :theme="selectedLocation.sceneTheme"
            :badge-label="`${selectedLocation.province} · ${selectedLocation.code}`"
          />
          <button
            type="button"
            @click="toggleSave(selectedLocation.id)"
            class="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-[#f6f7f4]/80 hover:bg-white backdrop-blur-md border border-[#10291a]/10 flex items-center justify-center transition-colors"
            title="Pantau lokasi ini"
          >
            <Heart
              class="w-4 h-4 transition-colors"
              :class="savedIds.has(selectedLocation.id) ? 'fill-[#d93829] text-[#d93829]' : 'text-[#10291a]/75'"
            />
          </button>
          <span
            class="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[10px] font-mono-num font-semibold uppercase tracking-wider"
            :class="{
              'bg-[#d93829] text-white': selectedLocation.status === 'kritis',
              'bg-[#d97706] text-white': selectedLocation.status === 'menipis',
              'bg-[#c6f35c] text-[#10291a]': selectedLocation.status === 'aman',
            }"
          >
            {{ selectedLocation.type === 'gudang' ? 'Gudang BPBD' : selectedLocation.status }}
          </span>
        </div>

        <div class="pt-3 px-1">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h3 class="font-display font-semibold text-[15.5px] text-[#10291a] leading-snug tracking-tight">
                {{ selectedLocation.name }}
              </h3>
              <p class="text-[11.5px] text-[#2c4434]/75 mt-0.5">
                {{ selectedLocation.disasterName }}
              </p>
            </div>
            <div class="flex items-center gap-1 shrink-0 pt-0.5 px-2 py-0.5 rounded bg-[#c6f35c]/75">
              <Star
                v-if="selectedLocation.type === 'posko'"
                class="w-3 h-3 fill-[#10291a] text-[#10291a]"
              />
              <Warehouse v-else class="w-3 h-3 text-[#10291a]" />
              <span class="font-mono-num text-[11px] font-semibold text-[#10291a]">
                {{
                  selectedLocation.type === 'posko'
                    ? selectedLocation.priorityScore.toFixed(1)
                    : `${selectedLocation.capacityPct}%`
                }}
              </span>
            </div>
          </div>

          <template v-if="selectedLocation.type === 'posko'">
            <div class="mt-2.5 flex items-center gap-3 text-xs text-[#2c4434]">
              <span class="inline-flex items-center gap-1.5">
                <Users class="w-3.5 h-3.5 text-[#4f8a12]" />
                <strong class="font-mono-num text-[#10291a]">{{ selectedLocation.refugees.total.toLocaleString('id-ID') }}</strong>
                pengungsi
              </span>
              <span class="text-[#10291a]/25">•</span>
              <span class="font-mono-num">
                <strong class="text-[#10291a]">{{ selectedLocation.fulfillmentPct }}%</strong> terpenuhi
              </span>
            </div>

            <div class="mt-2 h-1.5 w-full rounded-full bg-[#10291a]/10 overflow-hidden">
              <div
                class="h-full rounded-full transition-all duration-500"
                :style="{ width: `${selectedLocation.fulfillmentPct}%` }"
                :class="{
                  'bg-[#d93829]': selectedLocation.status === 'kritis',
                  'bg-[#d97706]': selectedLocation.status === 'menipis',
                  'bg-[#4f8a12]': selectedLocation.status === 'aman',
                }"
              />
            </div>

            <div class="mt-3 space-y-1.5">
              <div class="flex items-center justify-between text-[11px] text-[#2c4434]/70">
                <span class="font-mono-num uppercase tracking-wider text-[10px]">Kebutuhan Mendesak</span>
                <span v-if="selectedLocation.refugees.stale" class="inline-flex items-center gap-1 text-[#d97706] font-medium">
                  <AlertTriangle class="w-3 h-3" /> Update &gt;24j
                </span>
                <span v-else class="font-mono-num text-[10px]">{{ selectedLocation.refugees.lastUpdated }}</span>
              </div>
              <div class="flex flex-wrap gap-1.5">
                <span
                  v-for="need in selectedLocation.urgentNeeds.slice(0, 3)"
                  :key="need.item"
                  class="px-2 py-0.5 rounded bg-[#10291a]/[0.06] border border-[#10291a]/10 text-[11px] text-[#10291a]"
                >
                  {{ need.item }}
                  <span class="font-mono-num text-[#d93829] font-semibold">
                    -{{ need.deficit }} {{ need.unit }}
                  </span>
                </span>
              </div>
            </div>

            <div class="mt-3.5 pt-2.5 border-t border-[#10291a]/10 flex items-center justify-between gap-2">
              <div class="text-[11px] text-[#2c4434]/75">
                Rentan:
                <span class="font-mono-num text-[#10291a] font-medium">
                  {{ selectedLocation.refugees.bayi }} bayi · {{ selectedLocation.refugees.lansia }} lansia
                </span>
              </div>
              <button
                type="button"
                @click="emit('open-action', roleId === 'warga' ? 'donations' : 'distribution', selectedLocation)"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#10291a] hover:bg-[#2c4434] text-white text-[11px] font-mono-num uppercase tracking-wider font-medium transition-colors"
              >
                <Truck v-if="roleId !== 'warga'" class="w-3.5 h-3.5 text-[#c6f35c]" />
                <Heart v-else class="w-3.5 h-3.5 text-[#c6f35c]" />
                {{ roleId === 'warga' ? 'Donasi' : 'Kirim FEFO' }}
              </button>
            </div>
          </template>

          <template v-else>
            <div class="mt-2.5 flex items-center justify-between text-xs text-[#2c4434]">
              <span class="inline-flex items-center gap-1.5">
                <PackageCheck class="w-3.5 h-3.5 text-[#4f8a12]" />
                <strong class="font-mono-num text-[#10291a]">{{ selectedLocation.capacityUsed.toLocaleString('id-ID') }}</strong>
                / {{ selectedLocation.capacityMax.toLocaleString('id-ID') }} unit
              </span>
              <span class="text-[#d97706] font-semibold text-[11px] font-mono-num">
                {{ selectedLocation.expiringBatchesCount }} batch &lt;30h
              </span>
            </div>

            <div class="mt-2 h-1.5 w-full rounded-full bg-[#10291a]/10 overflow-hidden">
              <div
                class="h-full rounded-full bg-[#4f8a12]"
                :style="{ width: `${selectedLocation.capacityPct}%` }"
              />
            </div>

            <div class="mt-3 space-y-1">
              <div
                v-for="s in selectedLocation.stockSummary.slice(0, 3)"
                :key="s.item"
                class="flex items-center justify-between text-xs py-0.5"
              >
                <span class="text-[#2c4434] truncate pr-2">{{ s.item }}</span>
                <span
                  class="font-mono-num font-semibold shrink-0"
                  :class="{
                    'text-[#d93829]': s.status === 'hampir_kedaluwarsa',
                    'text-[#d97706]': s.status === 'menipis',
                    'text-[#10291a]': s.status === 'aman',
                  }"
                >
                  {{ s.qty.toLocaleString('id-ID') }} {{ s.unit }}
                </span>
              </div>
            </div>

            <div class="mt-3.5 pt-2.5 border-t border-[#10291a]/10 flex items-center justify-between">
              <span class="text-[10.5px] font-mono-num text-[#2c4434]/65">{{ selectedLocation.coordsLabel }}</span>
              <button
                type="button"
                @click="emit('open-action', 'warehouse', selectedLocation)"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#c6f35c] hover:bg-[#a9dd3a] text-[#10291a] text-[11px] font-mono-num uppercase tracking-wider font-semibold transition-colors"
              >
                Stok FEFO
                <ArrowUpRight class="w-3.5 h-3.5" />
              </button>
            </div>
          </template>
        </div>
      </div>
    </div>

    <!-- Bottom-Right Legend Pill (Mossline Light Frosted Glass) -->
    <div class="pointer-events-none absolute bottom-6 right-6 hidden md:flex items-center gap-3 px-4 py-2 rounded-full moss-glass text-[11px] text-[#2c4434]">
      <span class="inline-flex items-center gap-1.5">
        <span class="w-2 h-2 rounded-full bg-[#d93829]" /> Kritis (&lt;40%)
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span class="w-2 h-2 rounded-full bg-[#d97706]" /> Menipis (40–79%)
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span class="w-2 h-2 rounded-full bg-[#4f8a12]" /> Aman (≥80%)
      </span>
      <span class="text-[#10291a]/20">|</span>
      <span class="font-mono-num text-[10px] uppercase tracking-wider text-[#2c4434]/70">Seret putar 3D · Scroll zoom</span>
    </div>

    <!-- Bottom-Left Telemetry Strip (matches Landing Page lime-left caption!) -->
    <div class="pointer-events-none absolute bottom-6 left-20 hidden lg:block pl-3.5 border-l-2 border-[#c6f35c]">
      <div class="font-mono-num text-[10.5px] uppercase tracking-[0.14em] text-[#10291a] font-medium">
        SIGRA 3NF · {{ locations.length }} Titik Lokasi Aktif
      </div>
      <div class="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#2c4434]/75 mt-0.5">
        {{ routes.length }} rute pengiriman aktif · Live Database
      </div>
    </div>

    <!-- Bottom-Center Deep Forest Pill Button -->
    <div class="absolute bottom-6 left-1/2 -translate-x-1/2 z-40">
      <button
        type="button"
        @click="selectedId ? emit('select', null) : resetCamera()"
        class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#10291a] hover:bg-[#2c4434] text-white font-mono-num uppercase tracking-[0.12em] text-[11px] font-medium shadow-[0_14px_34px_rgba(16,41,26,0.28)] transition-all active:scale-95"
      >
        <template v-if="selectedId">
          <span class="text-[#c6f35c] text-xs leading-none">✕</span>
          <span>Tutup tampilan</span>
        </template>
        <template v-else>
          <RotateCcw class="w-3.5 h-3.5 text-[#c6f35c]" />
          <span>Reset diorama 3D</span>
        </template>
      </button>
    </div>
  </div>
</template>
