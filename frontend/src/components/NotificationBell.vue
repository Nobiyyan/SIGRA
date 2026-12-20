<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { Bell, CheckCheck, X, AlertTriangle, Clock } from 'lucide-vue-next'
import {
  fetchMyNotificationsApi,
  markAllNotificationsReadApi,
  markNotificationReadApi,
} from '../api/alertApi.js'
import { tanggal } from './ui/ui'

const props = defineProps({
  title: { type: String, default: 'Notifikasi' },
  refreshKey: { type: [Number, String], default: 0 },
  filterJenis: { type: String, default: 'semua' },
})

const emit = defineEmits(['updated'])

const open = ref(false)
const loading = ref(false)
const items = ref([])
const unreadCount = ref(0)
const rootEl = ref(null)

async function load() {
  loading.value = true
  try {
    const data = await fetchMyNotificationsApi({
      jenis: props.filterJenis !== 'semua' ? props.filterJenis : undefined,
      limit: 25,
    })
    items.value = data?.items || []
    unreadCount.value = Number(data?.unread_count || 0)
  } catch {
    // Biarkan state sebelumnya agar header tidak terganggu
  } finally {
    loading.value = false
  }
}

async function toggle() {
  open.value = !open.value
  if (open.value) await load()
}

async function markRead(item) {
  if (item.is_dibaca) return
  try {
    const res = await markNotificationReadApi(item.id_notifikasi)
    item.is_dibaca = true
    unreadCount.value = Number(res?.unread_count ?? Math.max(0, unreadCount.value - 1))
    emit('updated', unreadCount.value)
  } catch {
    // abaikan error sementara
  }
}

async function markAll() {
  if (unreadCount.value === 0) return
  try {
    await markAllNotificationsReadApi(props.filterJenis !== 'semua' ? props.filterJenis : null)
    items.value = items.value.map((n) => ({ ...n, is_dibaca: true }))
    unreadCount.value = 0
    emit('updated', 0)
  } catch {
    // abaikan
  }
}

function formatJenis(jenis) {
  return String(jenis || 'info').replace(/_/g, ' ')
}

// Pesan stok diawali kode "[GDG-01][KMD-03]" untuk cegah notifikasi dobel; tidak perlu dilihat pengguna.
const tanpaKode = (pesan) => String(pesan || '').replace(/^(\[[^\]]*\])+\s*/, '')

function onDocClick(e) {
  if (open.value && rootEl.value && !rootEl.value.contains(e.target)) {
    open.value = false
  }
}

watch(
  () => props.refreshKey,
  () => {
    load()
  }
)

onMounted(() => {
  load()
  document.addEventListener('click', onDocClick)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
})

defineExpose({ reload: load })
</script>

<template>
  <div ref="rootEl">
    <button
      type="button"
      class="relative w-[38px] h-9 rounded-lg bg-white border border-[#10291a]/10 hover:border-[#10291a]/35 flex items-center justify-center text-[#10291a] transition-colors"
      :aria-label="title"
      :aria-expanded="open"
      @click="toggle"
    >
      <Bell class="w-4 h-4" />
      <span
        v-if="unreadCount > 0"
        class="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#d93829] text-white font-mono-num text-[10px] font-semibold flex items-center justify-center leading-none border-2 border-[#e7ebe8]"
      >
        {{ unreadCount > 99 ? '99+' : unreadCount }}
      </span>
    </button>

    <div
      v-if="open"
      class="absolute right-0 top-12 w-96 max-w-[calc(100vw-40px)] rounded-2xl bg-white border border-[#10291a]/10 shadow-2xl p-3 space-y-2 z-50 text-[#10291a]"
    >
      <div class="flex items-center justify-between gap-2 pb-2 border-b border-[#10291a]/10">
        <div>
          <p class="text-xs font-semibold leading-tight">{{ title }}</p>
          <p class="font-mono-num text-[10px] text-[#5a6d61] mt-0.5">
            {{ unreadCount }} belum dibaca
          </p>
        </div>
        <div class="flex items-center gap-1.5">
          <button
            v-if="unreadCount > 0"
            type="button"
            class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#c6f35c]/70 hover:bg-[#c6f35c] text-[#10291a] font-mono-num text-[10px] uppercase tracking-wider"
            @click="markAll"
          >
            <CheckCheck class="w-3 h-3" />
            Baca semua
          </button>
          <button
            type="button"
            class="p-1 rounded-lg text-[#5a6d61] hover:text-[#10291a] hover:bg-[#10291a]/5"
            aria-label="Tutup notifikasi"
            @click="open = false"
          >
            <X class="w-4 h-4" />
          </button>
        </div>
      </div>

      <div class="max-h-80 overflow-y-auto moss-scroll space-y-1.5">
        <p v-if="loading && items.length === 0" class="text-xs text-center py-6 text-[#5a6d61]">
          Memuat notifikasi…
        </p>

        <button
          v-for="n in items"
          :key="n.id_notifikasi"
          type="button"
          class="w-full text-left p-2.5 rounded-xl border transition-colors text-xs"
          :class="
            n.is_dibaca
              ? 'bg-white/75 border-[#10291a]/8 text-[#5a6d61]'
              : n.jenis_notifikasi === 'peringatan_stok'
                ? 'bg-amber-50/95 border-amber-300/80 text-[#10291a]'
                : 'bg-white border-[#a9dd3a]/70 text-[#10291a]'
          "
          @click="markRead(n)"
        >
          <div class="flex items-center justify-between gap-2">
            <span
              class="inline-flex items-center gap-1 font-mono-num text-[10px] uppercase font-semibold"
              :class="
                n.jenis_notifikasi === 'peringatan_stok'
                  ? 'text-[#b45309]'
                  : 'text-[#4f8a12]'
              "
            >
              <AlertTriangle v-if="n.jenis_notifikasi === 'peringatan_stok'" class="w-3 h-3" />
              <Clock v-else class="w-3 h-3" />
              {{ formatJenis(n.jenis_notifikasi) }}
            </span>
            <span class="font-mono-num text-[10px] text-[#5a6d61] flex items-center gap-1">
              <span v-if="!n.is_dibaca" class="w-1.5 h-1.5 rounded-full bg-[#d93829]" />
              {{ tanggal(n.waktu_kirim) }}
            </span>
          </div>
          <p class="mt-1 leading-relaxed">{{ tanpaKode(n.pesan) }}</p>
        </button>

        <p v-if="!loading && items.length === 0" class="text-xs text-center py-6 text-[#5a6d61]">
          Belum ada notifikasi.
        </p>
      </div>
    </div>
  </div>
</template>
