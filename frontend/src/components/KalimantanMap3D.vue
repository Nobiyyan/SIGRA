<script setup>
import { ref, onMounted, onBeforeUnmount, watch, computed } from 'vue'
import { Map as MapLibreMap, Marker, setWorkerUrl } from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import {
  AlertTriangle,
  ArrowUpRight,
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
  KALIMANTAN_PROVINCE_LINES_GEOJSON,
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
})

const emit = defineEmits(['select', 'open-action'])

const mapContainer = ref(null)
const basemapMode = ref('satellite') // 'satellite' (real satellite 3D) | 'dark' (dark terrain 3D)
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

// 100% Free, open-source / keyless real-world raster + DEM terrain sources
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
  pitch: 56,
  bearing: -16,
}

let map = null
let markerInstances = []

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
        attribution: '© Esri · AWS Open Elevation',
      },
      'labels-raster': {
        type: 'raster',
        tiles: [tiles.labels],
        tileSize: 256,
        maxzoom: 17,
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
      'kalimantan-provinces': {
        type: 'geojson',
        data: KALIMANTAN_PROVINCE_LINES_GEOJSON,
      },
      'kalimantan-routes': {
        type: 'geojson',
        data: KALIMANTAN_ROUTES_GEOJSON,
      },
    },
    terrain: {
      source: 'terrain-dem',
      exaggeration: 2.4,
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
          'raster-saturation': isSat ? -0.1 : -0.2,
          'raster-contrast': isSat ? 0.08 : 0.1,
          'raster-brightness-max': isSat ? 0.92 : 0.95,
        },
      },
      {
        id: 'terrain-hillshade',
        type: 'hillshade',
        source: 'hillshade-dem',
        paint: {
          'hillshade-exaggeration': isSat ? 0.42 : 0.65,
          'hillshade-shadow-color': '#0b1811',
          'hillshade-highlight-color': isSat ? '#d8e8c8' : '#7a8a80',
          'hillshade-accent-color': '#10291a',
        },
      },
      // Grey-out inverted mask for all areas outside Indonesian Kalimantan
      {
        id: 'outside-mask-fill',
        type: 'fill',
        source: 'outside-mask',
        paint: {
          'fill-color': '#2b2f2d',
          'fill-opacity': isSat ? 0.72 : 0.68,
        },
      },
      // Internal 5-province borders draped on 3D terrain
      {
        id: 'kalimantan-provinces-line',
        type: 'line',
        source: 'kalimantan-provinces',
        paint: {
          'line-color': 'rgba(198, 243, 92, 0.45)',
          'line-width': 1.3,
          'line-dasharray': [3, 3],
        },
      },
      // Glowing mint-lime outer boundary draped on 3D Kalimantan coastline/border
      {
        id: 'kalimantan-border-glow',
        type: 'line',
        source: 'kalimantan-boundary',
        paint: {
          'line-color': '#a9dd3a',
          'line-width': 10,
          'line-blur': 7,
          'line-opacity': 0.5,
        },
      },
      {
        id: 'kalimantan-border-line',
        type: 'line',
        source: 'kalimantan-boundary',
        paint: {
          'line-color': '#c6f35c',
          'line-width': 2.5,
          'line-opacity': 0.96,
        },
      },
      // Colored logistics corridors draped over real 3D mountains & valleys
      {
        id: 'kalimantan-routes-glow',
        type: 'line',
        source: 'kalimantan-routes',
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
          visibility: props.showRoutes ? 'visible' : 'none',
        },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 8,
          'line-blur': 6,
          'line-opacity': 0.36,
        },
      },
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
          'line-width': 3.2,
          'line-opacity': 0.96,
        },
      },
      {
        id: 'labels-layer',
        type: 'raster',
        source: 'labels-raster',
        paint: {
          'raster-opacity': 0.85,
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
    el.className = 'sigra-3d-marker focus:outline-none cursor-pointer transition-transform duration-150 hover:scale-110'
    el.title = `${loc.name} (${loc.pillText})`

    const isBadge = loc.type === 'posko' && (loc.status === 'kritis' || loc.status === 'menipis')
    if (isBadge) {
      const bg = loc.status === 'kritis' ? '#dc2626' : '#2563eb'
      const ring = isSelected
        ? '0 0 0 4px #c6f35c, 0 10px 24px rgba(0,0,0,0.55)'
        : '0 0 0 2.5px rgba(255,255,255,0.92), 0 8px 18px rgba(0,0,0,0.48)'
      el.innerHTML = `
        <div style="display:flex;flex-direction:column;align-items:center;">
          <div style="
            min-width: 34px; height: 34px; padding: 0 7px; border-radius: 999px;
            background: ${bg}; color: #fff; font-family: 'JetBrains Mono', monospace;
            font-size: 11.5px; font-weight: 700; display: flex; align-items: center; justify-content: center;
            box-shadow: ${ring};
          ">${Math.round(loc.priorityScore)}</div>
          <div style="width:2px;height:14px;background:linear-gradient(to bottom, #ffffff, transparent);"></div>
        </div>
      `
    } else {
      const dotBg = loc.type === 'gudang' ? '#0ea5e9' : '#22c55e'
      const ring = isSelected
        ? '0 0 0 4px #c6f35c, 0 8px 20px rgba(0,0,0,0.55)'
        : '0 0 0 2.5px #ffffff, 0 6px 14px rgba(0,0,0,0.48)'
      el.innerHTML = `
        <div style="display:flex;flex-direction:column;align-items:center;">
          <div style="
            width: 17px; height: 17px; border-radius: 999px;
            background: ${dotBg}; box-shadow: ${ring};
          "></div>
          <div style="width:2px;height:10px;background:linear-gradient(to bottom, #ffffff, transparent);"></div>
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

function initMap() {
  if (!mapContainer.value) return
  map = new MapLibreMap({
    container: mapContainer.value,
    style: build3DStyle(basemapMode.value),
    center: DEFAULT_VIEW.center,
    zoom: DEFAULT_VIEW.zoom,
    pitch: DEFAULT_VIEW.pitch,
    bearing: DEFAULT_VIEW.bearing,
    minZoom: 4.8,
    maxZoom: 13.5,
    maxPitch: 75,
    maxBounds: [
      [104.5, -6.5],
      [123.0, 7.2],
    ],
    attributionControl: false,
  })

  map.on('style.load', () => {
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
        zoom: Math.max(map.getZoom(), 7.4),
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
    if (map.getLayer('kalimantan-routes-line')) map.setLayoutProperty('kalimantan-routes-line', 'visibility', vis)
    if (map.getLayer('kalimantan-routes-glow')) map.setLayoutProperty('kalimantan-routes-glow', 'visibility', vis)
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
    <!-- MapLibre GL JS Real 3D Terrain Map (AWS Terrarium DEM + ArcGIS Satellite/Dark) -->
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
            <span class="text-[10.5px] font-mono-num text-[#2c4434]/65">{{ selectedLocation.coordsLabel }}</span>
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
            <div class="h-full rounded-full bg-[#4f8a12]" :style="{ width: `${selectedLocation.capacityPct}%` }" />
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

    <!-- Bottom-Left Real 3D Terrain Telemetry Callout -->
    <div class="pointer-events-none absolute bottom-6 left-20 z-40 hidden lg:block px-3.5 py-2 rounded-xl moss-glass border-l-4 border-l-[#c6f35c]">
      <div class="font-mono-num text-[10.5px] uppercase tracking-[0.14em] text-[#10291a] font-semibold">
        Terrain 3D Nyata: Pulau Kalimantan (DEM 2.4×)
      </div>
      <div class="font-mono-num text-[10px] uppercase tracking-[0.1em] text-[#2c4434]/80 mt-0.5">
        Klik kanan + seret untuk putar/miringkan 3D · AWS Terrarium + ArcGIS
      </div>
    </div>

    <!-- Bottom-Right Controls: Rotate 3D & Satellite/Dark Switch -->
    <div class="absolute bottom-6 right-6 z-40 flex items-center gap-2">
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

    <!-- Bottom-Center Reset 3D Camera Pill -->
    <div class="absolute bottom-6 left-1/2 -translate-x-1/2 z-40">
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
          <span>Reset kamera 3D</span>
        </template>
      </button>
    </div>
  </div>
</template>
