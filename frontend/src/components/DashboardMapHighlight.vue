<script setup>
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Cuboid, Expand, Map as MapIcon, MapPin, Route } from 'lucide-vue-next'
import KalimantanMap2D from './KalimantanMap2D.vue'
import KalimantanMap3D from './KalimantanMap3D.vue'

const props = defineProps({
  badge: {
    type: String,
    default: 'Peta Interaktif SIGRA',
  },
  title: {
    type: String,
    required: true,
  },
  subtitle: {
    type: String,
    default: '',
  },
  locations: {
    type: Array,
    default: () => [],
  },
  routes: {
    type: Array,
    default: () => [],
  },
  focusId: {
    type: String,
    default: null,
  },
  roleId: {
    type: String,
    default: 'admin',
  },
  defaultMode: {
    type: String,
    default: '3d', // '3d' | '2d'
  },
  heightClass: {
    type: String,
    default: 'h-[400px] sm:h-[450px]',
  },
})

const emit = defineEmits(['select', 'open-action'])
const router = useRouter()

const mapMode = ref(props.defaultMode === '2d' ? '2d' : '3d')
const showRoutes = ref(true)
const selectedId = ref(null)

watch(
  () => props.focusId,
  (id) => {
    if (id && !selectedId.value) {
      // Allow map to focus on the bound location smoothly when requested via button
    }
  }
)

const poskoCount = computed(() => props.locations.filter((l) => l.type === 'posko').length)
const gudangCount = computed(() => props.locations.filter((l) => l.type === 'gudang').length)
const kritisCount = computed(
  () => props.locations.filter((l) => l.type === 'posko' && l.status === 'kritis').length
)

const focusLocationObj = computed(() =>
  props.focusId ? props.locations.find((l) => l.id === props.focusId) || null : null
)

function handleSelect(id) {
  selectedId.value = id
  emit('select', id)
}

function handleOpenAction(actionTab, loc) {
  emit('open-action', actionTab, loc)
}

function focusOwnLocation() {
  if (!props.focusId) return
  selectedId.value = props.focusId
  emit('select', props.focusId)
}

function openFullscreenMap() {
  router.push({ path: '/peta', query: { mode: mapMode.value } })
}
</script>

<template>
  <section class="rounded-[22px] bg-white border border-[#10291a]/12 overflow-hidden shadow-[0_20px_50px_rgba(16,41,26,0.08)]">
    <!-- Highlight Header -->
    <div class="px-5 py-4 bg-gradient-to-r from-[#10291a] via-[#173524] to-[#10291a] text-white flex flex-wrap items-center justify-between gap-3">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <span class="chip">{{ badge }}</span>
          <span class="font-mono-num text-[10px] uppercase tracking-[0.14em] text-white/65">
            {{ poskoCount }} Posko · {{ gudangCount }} Gudang · {{ kritisCount }} Kritis
          </span>
        </div>
        <h2 class="font-display text-lg sm:text-xl font-medium tracking-[-0.02em] text-white mt-1.5">
          {{ title }}
        </h2>
        <p v-if="subtitle" class="text-xs text-white/75 mt-0.5 max-w-2xl">
          {{ subtitle }}
        </p>
      </div>

      <!-- Controls -->
      <div class="flex flex-wrap items-center gap-2">
        <button
          v-if="focusLocationObj"
          type="button"
          @click="focusOwnLocation"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#c6f35c]/15 hover:bg-[#c6f35c]/25 border border-[#c6f35c]/40 text-[#c6f35c] text-[11px] font-mono-num uppercase tracking-wider font-semibold transition-colors"
        >
          <MapPin class="w-3.5 h-3.5" />
          Lokasi Saya
        </button>

        <div class="inline-flex items-center p-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-mono-num uppercase tracking-wider">
          <button
            type="button"
            @click="mapMode = '3d'; selectedId = null"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full transition-colors"
            :class="mapMode === '3d' ? 'bg-[#c6f35c] text-[#10291a] font-semibold' : 'text-white/75 hover:text-white'"
          >
            <Cuboid class="w-3 h-3" />
            3D
          </button>
          <button
            type="button"
            @click="mapMode = '2d'; selectedId = null"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full transition-colors"
            :class="mapMode === '2d' ? 'bg-[#c6f35c] text-[#10291a] font-semibold' : 'text-white/75 hover:text-white'"
          >
            <MapIcon class="w-3 h-3" />
            2D
          </button>
        </div>

        <button
          type="button"
          @click="showRoutes = !showRoutes"
          class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-mono-num uppercase tracking-wider transition-colors"
          :class="
            showRoutes
              ? 'bg-white/15 border-white/25 text-white'
              : 'bg-transparent border-white/15 text-white/55 hover:text-white'
          "
        >
          <Route class="w-3.5 h-3.5 text-[#c6f35c]" />
          Rute
        </button>

        <button
          type="button"
          @click="openFullscreenMap"
          class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#c6f35c] hover:bg-[#a9dd3a] text-[#10291a] text-[11px] font-mono-num uppercase tracking-wider font-semibold transition-colors"
        >
          <Expand class="w-3.5 h-3.5" />
          Layar Penuh
        </button>
      </div>
    </div>

    <!-- Embedded Live Map Viewport -->
    <div class="relative w-full overflow-hidden bg-[#1e2521]" :class="heightClass">
      <KalimantanMap3D
        v-if="mapMode === '3d'"
        :locations="locations"
        :routes="routes"
        :selected-id="selectedId"
        :show-routes="showRoutes"
        :role-id="roleId"
        embedded
        @select="handleSelect"
        @open-action="handleOpenAction"
      />
      <KalimantanMap2D
        v-else
        :locations="locations"
        :routes="routes"
        :selected-id="selectedId"
        :show-routes="showRoutes"
        :role-id="roleId"
        embedded
        @select="handleSelect"
        @open-action="handleOpenAction"
      />
    </div>
  </section>
</template>
