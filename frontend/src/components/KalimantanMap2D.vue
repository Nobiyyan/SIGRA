<script setup>
import { ref, onMounted, onBeforeUnmount, watch, computed } from 'vue'
import { Map as MapLibreMap, Marker } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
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
  KALIMANTAN_BOUNDARY_GEOJSON,
  KALIMANTAN_COORDS,
  KALIMANTAN_PROVINCE_LINES_GEOJSON,
  KALIMANTAN_ROUTES_GEOJSON,
  OUTSIDE_KALIMANTAN_MASK_GEOJSON,
} from '../data/kalimantanGeo.js'

const props = defineProps({
  locations: {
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
const mapTheme = ref('dark') // 'dark' (matches reference image) | 'light' (Mossline mist)
const savedIds = ref(new Set(['pos-samarinda']))
const activePopupPos = ref({ x: 0, y: 0, visible: false })

// Use Kalimantan locations with real [lng, lat] coordinates (auto-includes any DB locations inside Kalimantan bounds)
const kalimantanLocations = computed(() => {
  const fromProps = props.locations
    .filter((l) => l.coords && l.coords[0] >= 108.5 && l.coords[0] <= 119.5 && l.coords[1] >= -4.5 && l.coords[1] <= 4.5)
  if (fromProps.length > 0) return fromProps

  return KALIMANTAN_FALLBACK_LOCATIONS.map((l) => ({
    ...l,
    coords: KALIMANTAN_COORDS[l.id] || [114.5, -0.5],
  }))
})

const selectedLocation = computed(
  () => kalimantanLocations.value.find((l) => l.id === props.selectedId) || null
)

let map = null
let markerInstances = []

const TILE_URLS = {
  dark: 'https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
  light: 'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png',
}

function createStyle(theme) {
  const isDark = theme === 'dark'
  return {
    version: 8,
    sources: {
      basemap: {
        type: 'raster',
        tiles: [TILE_URLS[theme]],
        tileSize: 256,
        attribution: '© OpenStreetMap · © CARTO',
      },
    },
    layers: [
      {
        id: 'basemap-layer',
        type: 'raster',
        source: 'basemap',
        paint: {
          'raster-saturation': isDark ? -0.25 : -0.35,
          'raster-contrast': isDark ? 0.08 : 0.02,
          'raster-brightness-max': isDark ? 0.92 : 0.96,
        },
      },
    ],
  }
}

function addScopeAndRouteLayers() {
  if (!map) return
  const isDark = mapTheme.value === 'dark'

  // 1. Grey-out inverted world mask outside Kalimantan
  if (!map.getSource('outside-mask')) {
    map.addSource('outside-mask', {
      type: 'geojson',
      data: OUTSIDE_KALIMANTAN_MASK_GEOJSON,
    })
  }
  if (!map.getLayer('outside-mask-fill')) {
    map.addLayer({
      id: 'outside-mask-fill',
      type: 'fill',
      source: 'outside-mask',
      paint: {
        'fill-color': isDark ? '#3a3d3b' : '#cdd4cf',
        'fill-opacity': isDark ? 0.68 : 0.72,
      },
    })
  }

  // 2. Subtle tint inside Kalimantan scope
  if (!map.getSource('kalimantan-boundary')) {
    map.addSource('kalimantan-boundary', {
      type: 'geojson',
      data: KALIMANTAN_BOUNDARY_GEOJSON,
    })
  }
  if (!map.getLayer('kalimantan-inner-tint')) {
    map.addLayer({
      id: 'kalimantan-inner-tint',
      type: 'fill',
      source: 'kalimantan-boundary',
      paint: {
        'fill-color': isDark ? '#10291a' : '#c6f35c',
        'fill-opacity': isDark ? 0.14 : 0.06,
      },
    })
  }

  // 3. Internal provincial boundaries inside Kalimantan
  if (!map.getSource('kalimantan-provinces')) {
    map.addSource('kalimantan-provinces', {
      type: 'geojson',
      data: KALIMANTAN_PROVINCE_LINES_GEOJSON,
    })
  }
  if (!map.getLayer('kalimantan-provinces-line')) {
    map.addLayer({
      id: 'kalimantan-provinces-line',
      type: 'line',
      source: 'kalimantan-provinces',
      paint: {
        'line-color': isDark ? 'rgba(198, 243, 92, 0.35)' : 'rgba(16, 41, 26, 0.25)',
        'line-width': 1.2,
        'line-dasharray': [3, 3],
      },
    })
  }

  // 4. Glowing pastel-lime boundary around Kalimantan (matching reference image!)
  if (!map.getLayer('kalimantan-border-glow')) {
    map.addLayer({
      id: 'kalimantan-border-glow',
      type: 'line',
      source: 'kalimantan-boundary',
      paint: {
        'line-color': '#a9dd3a',
        'line-width': 10,
        'line-blur': 7,
        'line-opacity': isDark ? 0.48 : 0.35,
      },
    })
  }
  if (!map.getLayer('kalimantan-border-line')) {
    map.addLayer({
      id: 'kalimantan-border-line',
      type: 'line',
      source: 'kalimantan-boundary',
      paint: {
        'line-color': isDark ? '#b8f28b' : '#10291a',
        'line-width': 2.4,
        'line-opacity': 0.95,
      },
    })
  }

  // 5. Colored Logistics Route Corridors (matching blue/purple/green corridors in reference image)
  if (!map.getSource('kalimantan-routes')) {
    map.addSource('kalimantan-routes', {
      type: 'geojson',
      data: KALIMANTAN_ROUTES_GEOJSON,
    })
  }
  if (!map.getLayer('kalimantan-routes-glow')) {
    map.addLayer({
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
        'line-width': 7,
        'line-blur': 5,
        'line-opacity': 0.32,
      },
    })
  }
  if (!map.getLayer('kalimantan-routes-line')) {
    map.addLayer({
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
        'line-width': 3,
        'line-opacity': 0.95,
      },
    })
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
  const clampedY = Math.max(365, Math.min(h - 96, pt.y - 26))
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
    el.className = 'sigra-2d-marker focus:outline-none cursor-pointer transition-transform duration-150 hover:scale-110'
    el.title = `${loc.name} (${loc.pillText})`

    // Reference-image marker grammar:
    // - Kritis / Menipis posko: bold circular numeric badge (red/blue like 327 & 18)
    // - Gudang / Aman node: crisp white-ringed blue/green node dot
    if (loc.type === 'posko' && (loc.status === 'kritis' || loc.status === 'menipis')) {
      const bg = loc.status === 'kritis' ? '#dc2626' : '#2563eb'
      const ring = isSelected ? '0 0 0 4px #c6f35c, 0 8px 20px rgba(0,0,0,0.45)' : '0 0 0 2.5px rgba(255,255,255,0.9), 0 6px 16px rgba(0,0,0,0.4)'
      el.innerHTML = `
        <div style="
          min-width: 34px; height: 34px; padding: 0 7px; border-radius: 999px;
          background: ${bg}; color: #fff; font-family: 'JetBrains Mono', monospace;
          font-size: 11.5px; font-weight: 700; display: flex; align-items: center; justify-content: center;
          box-shadow: ${ring};
        ">${Math.round(loc.priorityScore)}</div>
      `
    } else {
      const dotBg = loc.type === 'gudang' ? '#0ea5e9' : '#22c55e'
      const ring = isSelected ? '0 0 0 4px #c6f35c, 0 6px 16px rgba(0,0,0,0.45)' : '0 0 0 2.5px #ffffff, 0 4px 12px rgba(0,0,0,0.4)'
      el.innerHTML = `
        <div style="
          width: 16px; height: 16px; border-radius: 999px;
          background: ${dotBg}; box-shadow: ${ring};
        "></div>
      `
    }

    el.addEventListener('click', (e) => {
      e.stopPropagation()
      emit('select', loc.id === props.selectedId ? null : loc.id)
    })

    const marker = new Marker({ element: el, anchor: 'center' })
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
    style: createStyle(mapTheme.value),
    center: [114.2, -0.4],
    zoom: 5.35,
    minZoom: 4.5,
    maxZoom: 13,
    maxBounds: [
      [104.5, -6.5],
      [123.0, 7.2],
    ],
    attributionControl: false,
  })

  map.on('load', () => {
    addScopeAndRouteLayers()
    renderMarkers()
  })

  map.on('move', updatePopupPosition)
  map.on('zoom', updatePopupPosition)
  map.on('click', () => emit('select', null))
}

function resetView() {
  if (!map) return
  map.flyTo({ center: [114.2, -0.4], zoom: 5.35, duration: 750 })
  emit('select', null)
}

function toggleMapTheme() {
  mapTheme.value = mapTheme.value === 'dark' ? 'light' : 'dark'
  if (!map) return
  map.setStyle(createStyle(mapTheme.value))
  map.once('style.load', () => {
    addScopeAndRouteLayers()
    renderMarkers()
  })
}

function toggleSave(id) {
  const next = new Set(savedIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  savedIds.value = next
}

watch(
  () => props.selectedId,
  () => {
    renderMarkers()
    if (map && selectedLocation.value) {
      map.easeTo({ center: selectedLocation.value.coords, duration: 550 })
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
  <div class="relative w-full h-full overflow-hidden" :class="mapTheme === 'dark' ? 'bg-[#2a2d2c]' : 'bg-[#dfe3e0]'">
    <!-- MapLibre GL JS 2D Real Map -->
    <div ref="mapContainer" class="w-full h-full" />

    <!-- Floating Detail Card when a Kalimantan marker is clicked -->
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

    <!-- Bottom-Left Scope Callout -->
    <div class="pointer-events-none absolute bottom-6 left-20 hidden lg:block px-3.5 py-2 rounded-xl moss-glass border-l-4 border-l-[#c6f35c]">
      <div class="font-mono-num text-[10.5px] uppercase tracking-[0.14em] text-[#10291a] font-semibold">
        Cakupan 2D: Pulau Kalimantan (5 Provinsi)
      </div>
      <div class="font-mono-num text-[10px] uppercase tracking-[0.1em] text-[#2c4434]/80 mt-0.5">
        Area luar digelapkan · MapLibre GL JS + CARTO
      </div>
    </div>

    <!-- Bottom-Right Legend + Dark/Light Basemap Switch -->
    <div class="absolute bottom-6 right-6 z-40 flex items-center gap-2">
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
          <span class="w-3 h-0.5 bg-[#b8f28b]" /> Batas Cakupan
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

    <!-- Bottom-Center Reset Pill -->
    <div class="absolute bottom-6 left-1/2 -translate-x-1/2 z-40">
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
          <span>Fokus Kalimantan</span>
        </template>
      </button>
    </div>
  </div>
</template>
