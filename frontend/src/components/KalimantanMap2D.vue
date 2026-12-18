<script setup>
import { ref, onMounted, onBeforeUnmount, watch, computed } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  AlertTriangle,
  ArrowUpRight,
  Heart,
  PackageCheck,
  RotateCcw,
  Star,
  Sun,
  Moon,
  Truck,
  Users,
  Warehouse,
} from 'lucide-vue-next'
import LocationSceneArt from './LocationSceneArt.vue'
import { LOCATIONS as KALIMANTAN_FALLBACK_LOCATIONS } from '../data/kalimantanData.js'
import {
  KALIMANTAN_COORDS,
  KALIMANTAN_HOLES,
  KALIMANTAN_ROUTES_GEOJSON,
} from '../data/kalimantanGeo.js'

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
const mapTheme = ref('dark') // 'dark' (reference image) | 'light' (Mossline mist)
const savedIds = ref(new Set(['pos-samarinda']))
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

// Convert GeoJSON [lng, lat] to Leaflet [lat, lng]
const toLatLng = ([lng, lat]) => [lat, lng]
const KALIMANTAN_HOLES_LATLNG = KALIMANTAN_HOLES.map((ring) => ring.map(toLatLng))
const WORLD_OUTER_LATLNG = [
  [-85, -180],
  [-85, 180],
  [85, 180],
  [85, -180],
]

// 100% Free, keyless ArcGIS Canvas tiles (Base + Labels)
const TILE_LAYERS = {
  dark: {
    base: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    labels: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
  },
  light: {
    base: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    labels: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
  },
}

let map = null
let baseTileLayer = null
let labelTileLayer = null
let scopeLayerGroup = null
let routeLayerGroup = null
let markerLayerGroup = null

function updatePopupPosition() {
  if (!map || !selectedLocation.value || !mapContainer.value) {
    activePopupPos.value = { x: 0, y: 0, visible: false }
    return
  }
  const [lng, lat] = selectedLocation.value.coords
  const pt = map.latLngToContainerPoint([lat, lng])
  const w = mapContainer.value.clientWidth
  const h = mapContainer.value.clientHeight
  const clampedX = Math.max(245, Math.min(w - 190, pt.x))
  const clampedY = Math.max(365, Math.min(h - 96, pt.y - 26))
  activePopupPos.value = { x: clampedX, y: clampedY, visible: true }
}

function renderBasemap() {
  if (!map) return
  if (baseTileLayer) map.removeLayer(baseTileLayer)
  if (labelTileLayer) map.removeLayer(labelTileLayer)

  const urls = TILE_LAYERS[mapTheme.value]
  baseTileLayer = L.tileLayer(urls.base, {
    maxZoom: 16,
    attribution: '© Esri · OpenStreetMap',
  }).addTo(map)

  labelTileLayer = L.tileLayer(urls.labels, {
    maxZoom: 16,
    pane: 'overlayPane',
    opacity: mapTheme.value === 'dark' ? 0.88 : 0.9,
  }).addTo(map)
}

function renderScopeAndBoundary() {
  if (!map) return
  if (scopeLayerGroup) map.removeLayer(scopeLayerGroup)
  scopeLayerGroup = L.layerGroup().addTo(map)

  const isDark = mapTheme.value === 'dark'

  // Highlight tint + glowing mint-lime borders on active demo region (Kalimantan)
  // Rest of Indonesia stays fully visible and explorable (national scope)
  for (const ringLatLng of KALIMANTAN_HOLES_LATLNG) {
    L.polygon(ringLatLng, {
      stroke: false,
      fillColor: isDark ? '#10291a' : '#c6f35c',
      fillOpacity: isDark ? 0.12 : 0.06,
      interactive: false,
    }).addTo(scopeLayerGroup)

    L.polygon(ringLatLng, {
      fill: false,
      color: '#a9dd3a',
      weight: 7,
      opacity: isDark ? 0.25 : 0.2,
      lineJoin: 'round',
      interactive: false,
    }).addTo(scopeLayerGroup)

    L.polygon(ringLatLng, {
      fill: false,
      color: isDark ? '#b8f28b' : '#10291a',
      weight: 2,
      opacity: 0.95,
      lineJoin: 'round',
      interactive: false,
    }).addTo(scopeLayerGroup)
  }
}

function renderRoutes() {
  if (!map) return
  if (routeLayerGroup) map.removeLayer(routeLayerGroup)
  routeLayerGroup = L.layerGroup().addTo(map)
  if (!props.showRoutes) return

  for (const feat of KALIMANTAN_ROUTES_GEOJSON.features) {
    const latlngs = feat.geometry.coordinates.map(toLatLng)
    const color = feat.properties.color
    // Subtle glow under-line
    L.polyline(latlngs, {
      color,
      weight: 7,
      opacity: 0.24,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: false,
    }).addTo(routeLayerGroup)

    // Crisp colored logistics corridor
    L.polyline(latlngs, {
      color,
      weight: 3,
      opacity: 0.95,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: false,
    }).addTo(routeLayerGroup)
  }
}

function renderMarkers() {
  if (!map) return
  if (markerLayerGroup) map.removeLayer(markerLayerGroup)
  markerLayerGroup = L.layerGroup().addTo(map)

  for (const loc of kalimantanLocations.value) {
    const isSelected = loc.id === props.selectedId
    const [lng, lat] = loc.coords
    const isBadge = loc.type === 'posko' && (loc.status === 'kritis' || loc.status === 'menipis')

    let html = ''
    let iconSize = [18, 18]
    if (isBadge) {
      const bg = loc.status === 'kritis' ? '#dc2626' : '#2563eb'
      const ring = isSelected
        ? '0 0 0 4px #c6f35c, 0 8px 20px rgba(0,0,0,0.45)'
        : '0 0 0 2.5px rgba(255,255,255,0.92), 0 6px 16px rgba(0,0,0,0.42)'
      iconSize = [36, 36]
      html = `<div style="
        width: 34px; height: 34px; border-radius: 999px;
        background: ${bg}; color: #fff; font-family: 'JetBrains Mono', monospace;
        font-size: 11.5px; font-weight: 700; display: flex; align-items: center; justify-content: center;
        box-shadow: ${ring}; cursor: pointer; transition: transform 150ms;
      ">${Math.round(loc.priorityScore)}</div>`
    } else {
      const dotBg = loc.type === 'gudang' ? '#0ea5e9' : '#22c55e'
      const ring = isSelected
        ? '0 0 0 4px #c6f35c, 0 6px 16px rgba(0,0,0,0.45)'
        : '0 0 0 2.5px #ffffff, 0 4px 12px rgba(0,0,0,0.42)'
      iconSize = [18, 18]
      html = `<div style="
        width: 16px; height: 16px; border-radius: 999px;
        background: ${dotBg}; box-shadow: ${ring}; cursor: pointer;
      "></div>`
    }

    const icon = L.divIcon({
      className: 'sigra-leaflet-marker',
      html,
      iconSize,
      iconAnchor: [iconSize[0] / 2, iconSize[1] / 2],
    })

    const m = L.marker([lat, lng], { icon }).addTo(markerLayerGroup)
    m.on('click', (e) => {
      L.DomEvent.stopPropagation(e)
      emit('select', loc.id === props.selectedId ? null : loc.id)
    })
  }

  updatePopupPosition()
}

function initMap() {
  if (!mapContainer.value) return
  map = L.map(mapContainer.value, {
    center: [-0.45, 114.2],
    zoom: 6,
    minZoom: 4,
    maxZoom: 13,
    zoomControl: false,
    attributionControl: false,
    maxBounds: [
      [-13.0, 92.0],
      [9.0, 144.0],
    ],
    maxBoundsViscosity: 0.7,
  })

  renderBasemap()
  renderScopeAndBoundary()
  renderRoutes()
  renderMarkers()

  map.on('move', updatePopupPosition)
  map.on('zoom', updatePopupPosition)
  map.on('click', () => emit('select', null))
}

function resetView() {
  if (!map) return
  map.flyTo([-0.45, 114.2], 6, { duration: 0.7 })
  emit('select', null)
}

function viewIndonesia() {
  if (!map) return
  map.flyTo([-2.2, 118.0], 5, { duration: 0.85 })
  emit('select', null)
}

function toggleMapTheme() {
  mapTheme.value = mapTheme.value === 'dark' ? 'light' : 'dark'
  renderBasemap()
  renderScopeAndBoundary()
}

function toggleSave(id) {
  const next = new Set(savedIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  savedIds.value = next
}

watch(
  () => [props.locations, props.routes],
  () => {
    renderMarkers()
    renderRoutes()
  },
  { deep: true }
)

watch(
  () => props.selectedId,
  () => {
    renderMarkers()
    if (map && selectedLocation.value) {
      const [lng, lat] = selectedLocation.value.coords
      map.panTo([lat, lng], { animate: true, duration: 0.5 })
    }
  }
)

watch(
  () => props.showRoutes,
  () => {
    renderRoutes()
  }
)

onMounted(() => {
  initMap()
})

onBeforeUnmount(() => {
  if (map) map.remove()
})
</script>

<template>
  <div class="relative w-full h-full overflow-hidden" :class="mapTheme === 'dark' ? 'bg-[#2a2d2c]' : 'bg-[#dfe3e0]'">
    <!-- Leaflet 2D Real Map -->
    <div ref="mapContainer" class="w-full h-full z-0" />

    <!-- Floating Detail Card when a Kalimantan marker is clicked -->
    <div
      v-if="selectedLocation && activePopupPos.visible"
      :key="selectedLocation.id"
      :style="{ left: `${activePopupPos.x}px`, top: `${activePopupPos.y}px` }"
      class="pointer-events-auto animate-card-pop absolute z-[500] w-[336px] rounded-2xl moss-glass-strong p-3 text-left text-[#10291a]"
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
          <div class="mt-3.5 pt-2.5 border-t border-[#10291a]/10 flex items-center justify-between">
            <span class="text-[10.5px] font-mono-num text-[#2c4434]/65">{{ selectedLocation.coordsLabel }}</span>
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

    <!-- Bottom-Left Scope Callout -->
    <div
      class="pointer-events-none absolute z-[400] hidden lg:block px-3.5 py-2 rounded-xl moss-glass border-l-4 border-l-[#c6f35c]"
      :class="embedded ? 'bottom-4 left-4' : 'bottom-6 left-20'"
    >
      <div class="font-mono-num text-[10.5px] uppercase tracking-[0.14em] text-[#10291a] font-semibold">
        Cakupan 2D: Seluruh Indonesia · Demo Aktif: Kalimantan
      </div>
      <div class="font-mono-num text-[10px] uppercase tracking-[0.1em] text-[#2c4434]/80 mt-0.5">
        Posko Karhutla &amp; Banjir Kalimantan · Peta 2D Interaktif
      </div>
    </div>

    <!-- Bottom-Right Legend + Dark/Light Basemap Switch -->
    <div class="absolute bottom-6 right-6 z-[400] flex items-center gap-2">
      <div class="hidden md:flex items-center gap-3 px-3.5 py-2 rounded-full moss-glass text-[11px] text-[#10291a]">
        <span class="inline-flex items-center gap-1.5">
          <span class="w-2.5 h-2.5 rounded-full bg-[#dc2626]" /> Kritis
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="w-2.5 h-2.5 rounded-full bg-[#2563eb]" /> Menipis
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="w-2.5 h-2.5 rounded-full bg-[#0ea5e9] ring-2 ring-white" /> Gudang
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="w-3 h-0.5 bg-[#b8f28b]" /> Zona Demo Aktif
        </span>
      </div>

      <button
        type="button"
        @click="toggleMapTheme"
        class="w-9 h-9 rounded-full moss-glass flex items-center justify-center text-[#10291a] hover:bg-white transition-colors"
        :title="mapTheme === 'dark' ? 'Ganti basemap terang' : 'Ganti basemap gelap (referensi)'"
      >
        <Sun v-if="mapTheme === 'dark'" class="w-4 h-4" />
        <Moon v-else class="w-4 h-4" />
      </button>
    </div>

    <!-- Bottom-Center Reset / Indonesia Scope Pill -->
    <div class="absolute bottom-6 left-1/2 -translate-x-1/2 z-[400] flex items-center gap-2">
      <button
        type="button"
        @click="selectedId ? emit('select', null) : resetView()"
        class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#10291a] hover:bg-[#2c4434] text-white font-mono-num uppercase tracking-[0.12em] text-[11px] font-medium shadow-[0_14px_34px_rgba(16,41,26,0.35)] transition-all active:scale-95"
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
        @click="viewIndonesia"
        class="hidden sm:inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full moss-glass hover:bg-white text-[#10291a] font-mono-num uppercase tracking-[0.12em] text-[11px] font-semibold transition-all active:scale-95"
      >
        Seluruh Indonesia
      </button>
    </div>
  </div>
</template>

<style scoped>
:deep(.sigra-leaflet-marker) {
  background: transparent;
  border: none;
}
:deep(.leaflet-container) {
  background: #232625;
  font-family: var(--sans);
}
</style>
