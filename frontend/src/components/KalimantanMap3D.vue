<script setup>
import { ref, onMounted, onBeforeUnmount, watch, computed } from 'vue'
import { Map as MapLibreMap, Marker, MercatorCoordinate, setWorkerUrl } from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import * as THREE from 'three'
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Compass,
  Heart,
  Layers,
  PackageCheck,
  RotateCcw,
  Star,
  Truck,
  Users,
  Warehouse,
} from 'lucide-vue-next'
import LocationSceneArt from './LocationSceneArt.vue'
import { LOCATIONS as KALIMANTAN_FALLBACK_LOCATIONS } from '../data/kalimantanData.js'
import {
  KALIMANTAN_BOUNDARY_GEOJSON,
  KALIMANTAN_COORDS,
  KALIMANTAN_ROUTES_GEOJSON,
  OUTSIDE_KALIMANTAN_MASK_GEOJSON,
} from '../data/kalimantanGeo.js'

// Fix MapLibre GL v5 Web Worker bundling in Vite 8 (Rolldown)
setWorkerUrl(maplibreWorkerUrl)

const props = defineProps({
  locations: {
    type: Array,
    default: () => [],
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
  embedded: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['select', 'open-action'])

const mapContainer = ref(null)
const basemapMode = ref('satellite') // 'satellite' | 'dark'
const savedIds = ref(new Set(['PSK-01', 'pos-samarinda']))
const activePopupPos = ref({ x: 0, y: 0, visible: false })

const kalimantanLocations = computed(() => {
  const fromProps = props.locations.filter(
    (l) =>
      l.coords &&
      l.coords[0] >= 108.5 &&
      l.coords[0] <= 119.5 &&
      l.coords[1] >= -4.5 &&
      l.coords[1] <= 4.5
  )
  if (fromProps.length > 0) return fromProps

  return KALIMANTAN_FALLBACK_LOCATIONS.map((l) => ({
    ...l,
    coords: KALIMANTAN_COORDS[l.id] || [114.5, -0.5],
  }))
})

const selectedLocation = computed(
  () => kalimantanLocations.value.find((l) => l.id === props.selectedId) || null
)

// 100% Free, open-source / keyless real-world sources
const DEM_TILES = ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png']
const BASEMAP_TILES = {
  satellite: {
    base: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    labels: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
  },
  dark: {
    base: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    labels: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
  },
}

const DEFAULT_VIEW = {
  center: [114.45, -0.55],
  zoom: 5.75,
  pitch: 58,
  bearing: -16,
}

let map = null
let markerInstances = []
let threeLayerRef = null

// ==================== THREE.JS CUSTOM 3D LAYER OVER REAL MAPLIBRE TERRAIN ====================
function createThreeModelsLayer() {
  let camera = null
  let scene = null
  let renderer = null
  let modelsRoot = null
  let arcsRoot = null
  let animatedOrbs = []
  let animatedRings = []
  let emberPoints = null
  let emberStates = []
  let startTime = performance.now()

  const SEBANGAU_COORDS = [113.9214, -2.2681]

  function disposeGroup(group) {
    if (!group) return
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose()
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose())
        else obj.material.dispose()
      }
    })
  }

  function rebuildModels() {
    if (!scene) return
    if (modelsRoot) {
      scene.remove(modelsRoot)
      disposeGroup(modelsRoot)
    }
    modelsRoot = new THREE.Group()
    animatedRings = []

    // Build real 3D architectural Gudang BPBD & Posko shelters at each Kalimantan DB coordinate
    for (const loc of kalimantanLocations.value) {
      const [lng, lat] = loc.coords
      const mc = MercatorCoordinate.fromLngLat([lng, lat], 800)
      const mScale = mc.meterInMercatorCoordinateUnits()

      const node = new THREE.Group()
      node.position.set(mc.x, mc.y, mc.z)
      // Z-up in MapLibre Mercator space; scale adapts cleanly with zoom in render()
      node.userData = { baseMeterScale: mScale, isHub: loc.type === 'gudang', status: loc.status }

      if (loc.type === 'gudang') {
        // 3D Logistics Warehouse Building (pitched roof + glowing lime loading bays + beacon mast)
        const baseGeo = new THREE.BoxGeometry(2.4, 1.5, 1.0)
        const baseMat = new THREE.MeshStandardMaterial({
          color: '#172e21',
          roughness: 0.45,
          metalness: 0.25,
        })
        const baseMesh = new THREE.Mesh(baseGeo, baseMat)
        baseMesh.position.z = 0.5
        node.add(baseMesh)

        // Glowing lime roof edge strip
        const roofGeo = new THREE.BoxGeometry(2.55, 1.65, 0.22)
        const roofMat = new THREE.MeshStandardMaterial({
          color: '#c6f35c',
          emissive: '#a9dd3a',
          emissiveIntensity: 0.85,
          roughness: 0.3,
        })
        const roofMesh = new THREE.Mesh(roofGeo, roofMat)
        roofMesh.position.z = 1.12
        node.add(roofMesh)

        // Communications / beacon mast
        const mastGeo = new THREE.CylinderGeometry(0.08, 0.12, 1.8, 8)
        const mastMat = new THREE.MeshBasicMaterial({ color: '#e7ebe8' })
        const mast = new THREE.Mesh(mastGeo, mastMat)
        mast.rotation.x = Math.PI / 2
        mast.position.set(0.75, 0.35, 1.9)
        node.add(mast)

        const orbGeo = new THREE.SphereGeometry(0.24, 12, 12)
        const orbMat = new THREE.MeshBasicMaterial({ color: '#0ea5e9' })
        const orb = new THREE.Mesh(orbGeo, orbMat)
        orb.position.set(0.75, 0.35, 2.85)
        node.add(orb)
      } else {
        // 3D Posko Command Shelter Tent (pyramid/A-frame roof + glowing status beacon)
        const statusHex =
          loc.status === 'kritis' ? '#ef4444' : loc.status === 'menipis' ? '#3b82f6' : '#c6f35c'

        const wallGeo = new THREE.CylinderGeometry(0.85, 1.05, 0.75, 6)
        const wallMat = new THREE.MeshStandardMaterial({
          color: '#1b3526',
          roughness: 0.5,
        })
        const wall = new THREE.Mesh(wallGeo, wallMat)
        wall.rotation.x = Math.PI / 2
        wall.position.z = 0.38
        node.add(wall)

        const domeGeo = new THREE.ConeGeometry(1.15, 0.9, 6)
        const domeMat = new THREE.MeshStandardMaterial({
          color: statusHex,
          emissive: statusHex,
          emissiveIntensity: 0.65,
          roughness: 0.35,
        })
        const dome = new THREE.Mesh(domeGeo, domeMat)
        dome.rotation.x = Math.PI / 2
        dome.position.z = 1.15
        node.add(dome)

        // Pulsing ground radar ring
        const rGeo = new THREE.RingGeometry(1.35, 1.75, 28)
        const rMat = new THREE.MeshBasicMaterial({
          color: statusHex,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        })
        const ring = new THREE.Mesh(rGeo, rMat)
        ring.position.z = 0.08
        node.add(ring)
        animatedRings.push({ mesh: ring, phase: Math.random() * Math.PI * 2, isCritical: loc.status === 'kritis' })
      }

      modelsRoot.add(node)
    }

    // Karhutla Sebangau 3D Rising Smoke & Ember Plume
    const sebMc = MercatorCoordinate.fromLngLat(SEBANGAU_COORDS, 900)
    const sebScale = sebMc.meterInMercatorCoordinateUnits() * 14000
    const pCount = 34
    const pPos = new Float32Array(pCount * 3)
    const pCol = new Float32Array(pCount * 3)
    emberStates = []
    const cEmber = new THREE.Color('#ff6b35')
    const cSmoke = new THREE.Color('#b5beb8')
    for (let i = 0; i < pCount; i++) {
      const isSmoke = i >= 16
      emberStates.push({
        phase: Math.random(),
        speed: isSmoke ? 0.18 + Math.random() * 0.1 : 0.32 + Math.random() * 0.2,
        angle: Math.random() * Math.PI * 2,
        spread: isSmoke ? 1.4 : 0.7,
        maxH: isSmoke ? 6.5 : 3.8,
        origin: sebMc,
        scale: sebScale,
      })
      const c = isSmoke ? cSmoke : cEmber
      pCol[i * 3] = c.r
      pCol[i * 3 + 1] = c.g
      pCol[i * 3 + 2] = c.b
    }
    const eGeo = new THREE.BufferGeometry()
    eGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3))
    eGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3))
    const eMat = new THREE.PointsMaterial({
      size: 6,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
    })
    emberPoints = new THREE.Points(eGeo, eMat)
    modelsRoot.add(emberPoints)

    scene.add(modelsRoot)
  }

  function rebuildArcs() {
    if (!scene) return
    if (arcsRoot) {
      scene.remove(arcsRoot)
      disposeGroup(arcsRoot)
    }
    arcsRoot = new THREE.Group()
    animatedOrbs = []

    if (!props.showRoutes) {
      scene.add(arcsRoot)
      return
    }

    // Build elevated 3D glowing parabolic supply arcs soaring above Kalimantan
    for (const feat of KALIMANTAN_ROUTES_GEOJSON.features) {
      const coords = feat.geometry.coordinates
      if (coords.length < 2) continue
      const from = coords[0]
      const to = coords[coords.length - 1]
      const col = feat.properties.color || '#c6f35c'

      const mcA = MercatorCoordinate.fromLngLat(from, 2500)
      const mcB = MercatorCoordinate.fromLngLat(to, 2500)
      const pA = new THREE.Vector3(mcA.x, mcA.y, mcA.z)
      const pB = new THREE.Vector3(mcB.x, mcB.y, mcB.z)
      const dist = pA.distanceTo(pB)
      const pMid = pA.clone().lerp(pB, 0.5)
      pMid.z += dist * 0.24 // Graceful elevated 3D parabolic arch!

      const curve = new THREE.QuadraticBezierCurve3(pA, pMid, pB)
      const pts = curve.getPoints(56)
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts)
      const lineMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(col),
        transparent: true,
        opacity: 0.82,
      })
      arcsRoot.add(new THREE.Line(lineGeo, lineMat))

      // Glowing cargo light-orb traveling smoothly along the 3D arc
      const orbGeo = new THREE.SphereGeometry(dist * 0.018, 12, 12)
      const orbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#c6f35c') })
      const orbMesh = new THREE.Mesh(orbGeo, orbMat)
      arcsRoot.add(orbMesh)
      animatedOrbs.push({ mesh: orbMesh, curve, speed: 0.16 + Math.random() * 0.08, offset: Math.random() })
    }

    scene.add(arcsRoot)
  }

  return {
    id: 'sigra-three-3d-models',
    type: 'custom',
    renderingMode: '3d',
    onAdd(mapInstance, gl) {
      camera = new THREE.Camera()
      scene = new THREE.Scene()

      const amb = new THREE.AmbientLight('#ffffff', 1.15)
      scene.add(amb)
      const dir = new THREE.DirectionalLight('#fffbe8', 1.4)
      dir.position.set(1, -1, 2).normalize()
      scene.add(dir)

      renderer = new THREE.WebGLRenderer({
        canvas: mapInstance.getCanvas(),
        context: gl,
        antialias: true,
      })
      renderer.autoClear = false

      rebuildModels()
      rebuildArcs()
    },
    render(_gl, options) {
      if (!renderer || !scene || !camera || !map) return
      const elapsed = (performance.now() - startTime) * 0.001

      // Dynamic zoom-adaptive scale so 3D buildings look great both at island overview and city zoom!
      const z = map.getZoom()
      const factor = Math.max(45, 13000 * Math.pow(2, 5.75 - z))

      if (modelsRoot) {
        for (const child of modelsRoot.children) {
          if (child.userData && child.userData.baseMeterScale) {
            const s = child.userData.baseMeterScale * factor
            child.scale.set(s, s, s)
          }
        }
      }

      // Animate pulsing radar rings
      for (const r of animatedRings) {
        const t = (elapsed * (r.isCritical ? 0.9 : 0.45) + r.phase) % 1
        const sc = 1 + t * (r.isCritical ? 1.5 : 0.7)
        r.mesh.scale.set(sc, sc, 1)
        r.mesh.material.opacity = Math.max(0, 0.85 * (1 - t))
      }

      // Animate glowing cargo orbs along 3D supply arcs
      for (const o of animatedOrbs) {
        const t = (elapsed * o.speed + o.offset) % 1
        o.curve.getPointAt(t, o.mesh.position)
      }

      // Animate Sebangau Karhutla rising smoke & embers
      if (emberPoints && emberStates.length > 0) {
        const attr = emberPoints.geometry.attributes.position
        for (let i = 0; i < emberStates.length; i++) {
          const st = emberStates[i]
          const p = (elapsed * st.speed + st.phase) % 1
          const rad = st.spread * p * st.scale
          const ang = st.angle + elapsed * 0.6
          attr.setXYZ(
            i,
            st.origin.x + Math.cos(ang) * rad,
            st.origin.y + Math.sin(ang) * rad,
            st.origin.z + p * st.maxH * st.scale
          )
        }
        attr.needsUpdate = true
      }

      // MapLibre v5 passes options.defaultProjectionData.mainMatrix (or array matrix in older builds)
      const matArr = options?.defaultProjectionData?.mainMatrix || options
      camera.projectionMatrix = new THREE.Matrix4().fromArray(matArr)
      renderer.resetState()
      renderer.render(scene, camera)
      map.triggerRepaint()
    },
    rebuildModels,
    rebuildArcs,
  }
}

function build3DStyle(mode) {
  const isSat = mode === 'satellite'
  const tiles = BASEMAP_TILES[mode]

  return {
    version: 8,
    sources: {
      'basemap-raster': {
        type: 'raster',
        tiles: [tiles.base],
        tileSize: 256,
        maxzoom: 17,
        attribution: '© Esri · OpenFreeMap · AWS Elevation',
      },
      'labels-raster': {
        type: 'raster',
        tiles: [tiles.labels],
        tileSize: 256,
        maxzoom: 17,
      },
      // Free OpenFreeMap vector source for REAL OSM 3D Buildings (fill-extrusion)!
      openmaptiles: {
        type: 'vector',
        url: 'https://tiles.openfreemap.org/planet',
      },
      'terrain-dem': {
        type: 'raster-dem',
        tiles: DEM_TILES,
        tileSize: 256,
        maxzoom: 15,
        encoding: 'terrarium',
      },
      'hillshade-dem': {
        type: 'raster-dem',
        tiles: DEM_TILES,
        tileSize: 256,
        maxzoom: 15,
        encoding: 'terrarium',
      },
      'outside-mask': {
        type: 'geojson',
        data: OUTSIDE_KALIMANTAN_MASK_GEOJSON,
      },
      'kalimantan-boundary': {
        type: 'geojson',
        data: KALIMANTAN_BOUNDARY_GEOJSON,
      },
      'kalimantan-routes': {
        type: 'geojson',
        data: KALIMANTAN_ROUTES_GEOJSON,
      },
    },
    terrain: {
      source: 'terrain-dem',
      // Pronounced real-world 3D relief for Muller-Schwaner & Meratus mountains
      exaggeration: 6.5,
    },
    sky: {
      'sky-color': isSat ? '#1c2a24' : '#1b201e',
      'sky-horizon-blend': 0.45,
      'horizon-color': isSat ? '#7f9589' : '#3a403d',
      'horizon-fog-blend': 0.6,
      'fog-color': isSat ? '#2b3832' : '#232826',
      'fog-ground-blend': 0.35,
    },
    layers: [
      {
        id: 'basemap-layer',
        type: 'raster',
        source: 'basemap-raster',
        paint: {
          'raster-saturation': isSat ? -0.08 : -0.2,
          'raster-contrast': isSat ? 0.08 : 0.1,
          'raster-brightness-max': isSat ? 0.92 : 0.95,
        },
      },
      {
        id: 'terrain-hillshade',
        type: 'hillshade',
        source: 'hillshade-dem',
        paint: {
          'hillshade-exaggeration': isSat ? 0.55 : 0.72,
          'hillshade-shadow-color': '#09140e',
          'hillshade-highlight-color': isSat ? '#dcecc8' : '#85968b',
          'hillshade-accent-color': '#10291a',
        },
      },
      // Glowing mint-lime BAKOSURTANAL border marking active demo zone (Kalimantan)
      // Rest of Indonesia remains fully visible and navigable in 3D!
      {
        id: 'kalimantan-border-glow',
        type: 'line',
        source: 'kalimantan-boundary',
        paint: {
          'line-color': '#a9dd3a',
          'line-width': 8,
          'line-blur': 6,
          'line-opacity': 0.45,
        },
      },
      {
        id: 'kalimantan-border-line',
        type: 'line',
        source: 'kalimantan-boundary',
        paint: {
          'line-color': '#c6f35c',
          'line-width': 2.1,
          'line-opacity': 0.95,
        },
      },
      // Ground-draped logistics corridors (complementing elevated 3D Three.js arcs!)
      {
        id: 'kalimantan-routes-line',
        type: 'line',
        source: 'kalimantan-routes',
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
          visibility: props.showRoutes ? 'visible' : 'none',
        },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 2.2,
          'line-opacity': 0.55,
          'line-dasharray': [2, 2],
        },
      },
      // REAL OpenStreetMap 3D Buildings (appears automatically when zooming into Kalimantan cities!)
      {
        id: 'osm-3d-buildings',
        source: 'openmaptiles',
        'source-layer': 'building',
        type: 'fill-extrusion',
        minzoom: 12,
        paint: {
          'fill-extrusion-color': [
            'interpolate',
            ['linear'],
            ['coalesce', ['get', 'render_height'], 8],
            0, '#2a4234',
            18, '#3f644a',
            45, '#c6f35c',
          ],
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.88,
        },
      },
      {
        id: 'labels-layer',
        type: 'raster',
        source: 'labels-raster',
        paint: {
          'raster-opacity': 0.84,
        },
      },
    ],
  }
}

function updatePopupPosition() {
  if (!map || !selectedLocation.value || !mapContainer.value) {
    activePopupPos.value = { x: 0, y: 0, visible: false }
    return
  }
  const pt = map.project(selectedLocation.value.coords)
  const w = mapContainer.value.clientWidth
  const h = mapContainer.value.clientHeight
  const clampedX = Math.max(245, Math.min(w - 190, pt.x))
  const clampedY = Math.max(365, Math.min(h - 96, pt.y - 28))
  activePopupPos.value = { x: clampedX, y: clampedY, visible: true }
}

function renderMarkers() {
  for (const m of markerInstances) m.remove()
  markerInstances = []
  if (!map) return

  for (const loc of kalimantanLocations.value) {
    const isSelected = loc.id === props.selectedId
    const el = document.createElement('button')
    el.type = 'button'
    // Keep outer Marker element free of CSS transform/scale so MapLibre's translate() is never overwritten on hover
    el.className = 'sigra-3d-marker focus:outline-none cursor-pointer group'
    el.title = `${loc.name} (${loc.pillText})`

    const isBadge = loc.type === 'posko' && (loc.status === 'kritis' || loc.status === 'menipis')
    if (isBadge) {
      const bg = loc.status === 'kritis' ? '#dc2626' : '#2563eb'
      const ring = isSelected
        ? '0 0 0 4px #c6f35c, 0 10px 24px rgba(0,0,0,0.55)'
        : '0 0 0 2.5px rgba(255,255,255,0.92), 0 8px 18px rgba(0,0,0,0.48)'
      el.innerHTML = `
        <div class="transition-transform duration-150 group-hover:scale-110 origin-bottom" style="display:flex;flex-direction:column;align-items:center;">
          <div style="
            min-width: 34px; height: 34px; padding: 0 7px; border-radius: 999px;
            background: ${bg}; color: #fff; font-family: 'JetBrains Mono', monospace;
            font-size: 11.5px; font-weight: 700; display: flex; align-items: center; justify-content: center;
            box-shadow: ${ring};
          ">${Math.round(loc.priorityScore)}</div>
          <div style="width:2px;height:18px;background:linear-gradient(to bottom, #ffffff, transparent);"></div>
        </div>
      `
    } else {
      const dotBg = loc.type === 'gudang' ? '#0ea5e9' : '#22c55e'
      const ring = isSelected
        ? '0 0 0 4px #c6f35c, 0 8px 20px rgba(0,0,0,0.55)'
        : '0 0 0 2.5px #ffffff, 0 6px 14px rgba(0,0,0,0.48)'
      el.innerHTML = `
        <div class="transition-transform duration-150 group-hover:scale-115 origin-bottom" style="display:flex;flex-direction:column;align-items:center;">
          <div style="
            width: 17px; height: 17px; border-radius: 999px;
            background: ${dotBg}; box-shadow: ${ring};
          "></div>
          <div style="width:2px;height:14px;background:linear-gradient(to bottom, #ffffff, transparent);"></div>
        </div>
      `
    }

    el.addEventListener('click', (e) => {
      e.stopPropagation()
      emit('select', loc.id === props.selectedId ? null : loc.id)
    })

    const marker = new Marker({ element: el, anchor: 'bottom' })
      .setLngLat(loc.coords)
      .addTo(map)
    markerInstances.push(marker)
  }

  updatePopupPosition()
}

function attachThreeLayer() {
  if (!map) return
  if (map.getLayer('sigra-three-3d-models')) {
    map.removeLayer('sigra-three-3d-models')
  }
  threeLayerRef = createThreeModelsLayer()
  map.addLayer(threeLayerRef)
}

function initMap() {
  if (!mapContainer.value) return
  map = new MapLibreMap({
    container: mapContainer.value,
    style: build3DStyle(basemapMode.value),
    center: DEFAULT_VIEW.center,
    zoom: DEFAULT_VIEW.zoom,
    pitch: DEFAULT_VIEW.pitch,
    bearing: DEFAULT_VIEW.bearing,
    minZoom: 3.8,
    maxZoom: 16.5,
    maxPitch: 75,
    maxBounds: [
      [92.0, -13.0],
      [144.0, 9.0],
    ],
    attributionControl: false,
  })

  map.on('style.load', () => {
    attachThreeLayer()
    renderMarkers()
  })

  map.on('move', updatePopupPosition)
  map.on('zoom', updatePopupPosition)
  map.on('pitch', updatePopupPosition)
  map.on('rotate', updatePopupPosition)
  map.on('click', () => emit('select', null))
}

function resetCamera() {
  if (!map) return
  map.flyTo({
    center: DEFAULT_VIEW.center,
    zoom: DEFAULT_VIEW.zoom,
    pitch: DEFAULT_VIEW.pitch,
    bearing: DEFAULT_VIEW.bearing,
    duration: 900,
  })
  emit('select', null)
}

function viewIndonesia3D() {
  if (!map) return
  map.flyTo({
    center: [118.0, -2.2],
    zoom: 4.4,
    pitch: 42,
    bearing: 0,
    duration: 1100,
  })
  emit('select', null)
}

function zoomCityBuildings() {
  if (!map) return
  const target = selectedLocation.value?.coords || [117.1492, -0.4912] // Samarinda Kota
  map.flyTo({
    center: target,
    zoom: 14.2,
    pitch: 66,
    bearing: -24,
    duration: 1300,
  })
}

function toggleBasemap() {
  basemapMode.value = basemapMode.value === 'satellite' ? 'dark' : 'satellite'
  if (!map) return
  map.setStyle(build3DStyle(basemapMode.value))
}

function rotate3DBearing() {
  if (!map) return
  map.easeTo({ bearing: map.getBearing() + 35, duration: 600 })
}

function toggleSave(id) {
  const next = new Set(savedIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  savedIds.value = next
}

watch(
  () => props.locations,
  () => {
    renderMarkers()
    if (threeLayerRef) threeLayerRef.rebuildModels()
  },
  { deep: true }
)

watch(
  () => props.selectedId,
  () => {
    renderMarkers()
    if (map && selectedLocation.value) {
      map.flyTo({
        center: selectedLocation.value.coords,
        zoom: Math.max(map.getZoom(), 7.6),
        pitch: 62,
        duration: 850,
      })
    }
  }
)

watch(
  () => props.showRoutes,
  (val) => {
    if (!map) return
    const vis = val ? 'visible' : 'none'
    if (map.getLayer('kalimantan-routes-line')) {
      map.setLayoutProperty('kalimantan-routes-line', 'visibility', vis)
    }
    if (threeLayerRef) threeLayerRef.rebuildArcs()
  }
)

onMounted(() => {
  initMap()
})

onBeforeUnmount(() => {
  for (const m of markerInstances) m.remove()
  if (map) map.remove()
})
</script>

<template>
  <div class="relative w-full h-full overflow-hidden bg-[#1b221f]">
    <!-- MapLibre GL JS Real 3D Terrain + OpenFreeMap OSM 3D Buildings + Three.js 3D Models & Arcs -->
    <div ref="mapContainer" class="w-full h-full" />

    <!-- Floating Detail Card -->
    <div
      v-if="selectedLocation && activePopupPos.visible"
      :key="selectedLocation.id"
      :style="{ left: `${activePopupPos.x}px`, top: `${activePopupPos.y}px` }"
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
          class="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-[#f6f7f4]/85 hover:bg-white backdrop-blur-md border border-[#10291a]/10 flex items-center justify-center transition-colors"
        >
          <Heart
            class="w-4 h-4"
            :class="savedIds.has(selectedLocation.id) ? 'fill-[#d93829] text-[#d93829]' : 'text-[#10291a]/75'"
          />
        </button>
        <span
          class="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[10px] font-mono-num font-semibold uppercase tracking-wider"
          :class="{
            'bg-[#d93829] text-white': selectedLocation.status === 'kritis',
            'bg-[#2563eb] text-white': selectedLocation.status === 'menipis',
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
            <p class="text-[11.5px] text-[#2c4434]/75 mt-0.5">{{ selectedLocation.disasterName }}</p>
          </div>
          <div class="flex items-center gap-1 shrink-0 pt-0.5 px-2 py-0.5 rounded bg-[#c6f35c]/75">
            <Star v-if="selectedLocation.type === 'posko'" class="w-3 h-3 fill-[#10291a] text-[#10291a]" />
            <Warehouse v-else class="w-3 h-3 text-[#10291a]" />
            <span class="font-mono-num text-[11px] font-semibold text-[#10291a]">
              {{ selectedLocation.type === 'posko' ? selectedLocation.priorityScore.toFixed(1) : `${selectedLocation.capacityPct}%` }}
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
              class="h-full rounded-full"
              :style="{ width: `${selectedLocation.fulfillmentPct}%` }"
              :class="{
                'bg-[#d93829]': selectedLocation.status === 'kritis',
                'bg-[#2563eb]': selectedLocation.status === 'menipis',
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
                <span class="font-mono-num text-[#d93829] font-semibold">-{{ need.deficit }} {{ need.unit }}</span>
              </span>
            </div>
          </div>

          <div class="mt-3.5 pt-2.5 border-t border-[#10291a]/10 flex items-center justify-between gap-2">
            <button
              type="button"
              @click="zoomCityBuildings"
              class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#e7ebe8] hover:bg-[#dce2de] text-[#10291a] text-[10.5px] font-mono-num uppercase tracking-wider font-semibold transition-colors"
              title="Zoom dekat untuk melihat tampilan bangunan 3D di sekitar posko"
            >
              <Building2 class="w-3 h-3 text-[#4f8a12]" />
              Gedung 3D
            </button>
            <button
              type="button"
              @click="emit('open-action', roleId === 'warga' ? 'donations' : 'distribution', selectedLocation)"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#10291a] hover:bg-[#2c4434] text-white text-[11px] font-mono-num uppercase tracking-wider font-medium transition-colors"
            >
              <Truck v-if="roleId !== 'warga'" class="w-3.5 h-3.5 text-[#c6f35c]" />
              <Heart v-else class="w-3.5 h-3.5 text-[#c6f35c]" />
              {{ roleId === 'warga' ? 'Donasi' : 'Kirim Bantuan' }}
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
            <div class="h-full rounded-full bg-[#4f8a12]" :style="{ width: `${selectedLocation.capacityPct}%` }" />
          </div>
          <div class="mt-3.5 pt-2.5 border-t border-[#10291a]/10 flex items-center justify-between gap-2">
            <button
              type="button"
              @click="zoomCityBuildings"
              class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#e7ebe8] hover:bg-[#dce2de] text-[#10291a] text-[10.5px] font-mono-num uppercase tracking-wider font-semibold transition-colors"
            >
              <Building2 class="w-3 h-3 text-[#4f8a12]" />
              Gedung 3D
            </button>
            <button
              type="button"
              @click="emit('open-action', 'warehouse', selectedLocation)"
              class="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#c6f35c] hover:bg-[#a9dd3a] text-[#10291a] text-[11px] font-mono-num uppercase tracking-wider font-semibold transition-colors"
            >
              Lihat Stok
              <ArrowUpRight class="w-3.5 h-3.5" />
            </button>
          </div>
        </template>
      </div>
    </div>

    <!-- Bottom-Left Real 3D Terrain Telemetry Callout -->
    <div
      class="pointer-events-none absolute z-40 hidden lg:block px-3.5 py-2 rounded-xl moss-glass border-l-4 border-l-[#c6f35c]"
      :class="embedded ? 'bottom-4 left-4' : 'bottom-6 left-20'"
    >
      <div class="font-mono-num text-[10.5px] uppercase tracking-[0.14em] text-[#10291a] font-semibold">
        Peta 3D Indonesia · Demo Aktif: Kalimantan (Karhutla &amp; Banjir)
      </div>
      <div class="font-mono-num text-[10px] uppercase tracking-[0.1em] text-[#2c4434]/80 mt-0.5">
        Tampilan Wilayah Nyata 3D · Geser &amp; Putar Bebas di Seluruh Indonesia
      </div>
    </div>

    <!-- Bottom-Right Controls: Zoom City 3D Buildings, Rotate 3D, Satellite/Dark -->
    <div class="absolute bottom-6 right-6 z-40 flex items-center gap-2">
      <button
        type="button"
        @click="zoomCityBuildings"
        class="inline-flex items-center gap-1.5 px-3 py-2 rounded-full moss-glass text-[11px] font-mono-num uppercase tracking-wider text-[#10291a] hover:bg-white transition-colors"
        title="Zoom ke kota untuk melihat tampilan bangunan 3D"
      >
        <Building2 class="w-3.5 h-3.5 text-[#4f8a12]" />
        Gedung 3D
      </button>

      <button
        type="button"
        @click="rotate3DBearing"
        class="inline-flex items-center gap-1.5 px-3 py-2 rounded-full moss-glass text-[11px] font-mono-num uppercase tracking-wider text-[#10291a] hover:bg-white transition-colors"
        title="Putar sudut kamera 3D"
      >
        <Compass class="w-3.5 h-3.5 text-[#4f8a12]" />
        Putar 3D
      </button>

      <button
        type="button"
        @click="toggleBasemap"
        class="inline-flex items-center gap-1.5 px-3 py-2 rounded-full moss-glass text-[11px] font-mono-num uppercase tracking-wider text-[#10291a] hover:bg-white transition-colors"
        title="Ganti tekstur Satelit 3D / Dark Terrain 3D"
      >
        <Layers class="w-3.5 h-3.5 text-[#4f8a12]" />
        {{ basemapMode === 'satellite' ? 'Satelit 3D' : 'Dark 3D' }}
      </button>
    </div>

    <!-- Bottom-Center Reset 3D Camera / Indonesia View Pill -->
    <div class="absolute bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2">
      <button
        type="button"
        @click="selectedId ? emit('select', null) : resetCamera()"
        class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#10291a] hover:bg-[#2c4434] text-white font-mono-num uppercase tracking-[0.12em] text-[11px] font-medium shadow-[0_14px_34px_rgba(16,41,26,0.38)] transition-all active:scale-95"
      >
        <template v-if="selectedId">
          <span class="text-[#c6f35c] text-xs leading-none">✕</span>
          <span>Tutup kartu</span>
        </template>
        <template v-else>
          <RotateCcw class="w-3.5 h-3.5 text-[#c6f35c]" />
          <span>Demo Kalimantan</span>
        </template>
      </button>
      <button
        v-if="!selectedId"
        type="button"
        @click="viewIndonesia3D"
        class="hidden sm:inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full moss-glass hover:bg-white text-[#10291a] font-mono-num uppercase tracking-[0.12em] text-[11px] font-semibold transition-all active:scale-95"
      >
        Seluruh Indonesia
      </button>
    </div>
  </div>
</template>
