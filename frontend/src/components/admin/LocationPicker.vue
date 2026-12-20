<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const props = defineProps({
  latitude: { type: [Number, String], default: null },
  longitude: { type: [Number, String], default: null },
  // Lokasi yang sudah ada, sebagai patokan: [{ id, nama, jenis, latitude, longitude }]
  others: { type: Array, default: () => [] },
})
const emit = defineEmits(['update:latitude', 'update:longitude'])

// Sama dengan batas validasi di backend (koordinat wilayah Kalimantan).
const BATAS = L.latLngBounds([-4.5, 108.5], [4.5, 119.5])
const TILE = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'

const el = ref(null)
let map = null
let marker = null
let pengamat = null

const titik = () => {
  const lat = parseFloat(props.latitude)
  const lng = parseFloat(props.longitude)
  return Number.isFinite(lat) && Number.isFinite(lng) ? L.latLng(lat, lng) : null
}

function pilih(latlng) {
  if (!BATAS.contains(latlng)) return
  emit('update:latitude', Number(latlng.lat.toFixed(6)))
  emit('update:longitude', Number(latlng.lng.toFixed(6)))
}

function gambarPenanda() {
  const t = titik()
  if (!t) {
    marker?.remove()
    marker = null
    return
  }
  if (marker) {
    marker.setLatLng(t)
    return
  }
  marker = L.marker(t, {
    draggable: true,
    icon: L.divIcon({ className: 'pin', html: '<span></span>', iconSize: [26, 34], iconAnchor: [13, 33] }),
  }).addTo(map)
  marker.on('dragend', () => {
    const pos = marker.getLatLng()
    if (BATAS.contains(pos)) pilih(pos)
    else marker.setLatLng(titik())
  })
}

onMounted(() => {
  map = L.map(el.value, { maxBounds: BATAS.pad(0.25), minZoom: 5, zoomSnap: 0.5 })
  L.tileLayer(TILE, { maxZoom: 18, attribution: '© Esri' }).addTo(map)
  for (const o of props.others) {
    L.circleMarker([o.latitude, o.longitude], {
      radius: 6, weight: 2, color: '#fff', fillColor: o.jenis === 'gudang' ? '#10291a' : '#d97706', fillOpacity: 1,
      bubblingMouseEvents: true,
    })
      .bindTooltip(o.nama)
      .addTo(map)
  }
  map.on('click', (e) => pilih(e.latlng))
  // Di dalam dialog, ukuran peta baru diketahui setelah dialog terbuka.
  let sudahDiatur = false
  pengamat = new ResizeObserver(() => {
    if (!el.value?.clientWidth) return
    map.invalidateSize({ animate: false })
    if (sudahDiatur) return
    sudahDiatur = true
    const t = titik()
    if (t) map.setView(t, 12)
    else map.fitBounds(BATAS)
    gambarPenanda()
  })
  pengamat.observe(el.value)
})
watch(() => [props.latitude, props.longitude], gambarPenanda)
onBeforeUnmount(() => {
  pengamat?.disconnect()
  map?.remove()
})
</script>

<template>
  <div ref="el" class="picker" aria-label="Peta untuk memilih titik lokasi" />
</template>

<style scoped>
.picker { width: 100%; height: 100%; min-height: 300px; border: 1px solid rgba(16, 41, 26, 0.2); border-radius: 10px; overflow: hidden; background: var(--mist); cursor: crosshair; z-index: 0; }
.picker :deep(.pin span) { display: block; width: 26px; height: 26px; border: 3px solid #fff; border-radius: 50% 50% 50% 0; background: var(--status-kritis); transform: rotate(-45deg); box-shadow: 0 3px 8px rgba(0, 0, 0, 0.35); }
</style>
