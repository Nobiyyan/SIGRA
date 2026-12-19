<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { Bell, LogOut, Map as MapIcon, X } from 'lucide-vue-next'
import './app.css'
import { useAuthStore } from '../../stores/auth'
import { tanggal, toast } from './ui'

// Kerangka bersama untuk halaman admin, gudang, dan posko: navbar, notifikasi, pesan singkat.
const props = defineProps({
  peran: { type: String, required: true },
  /** [{ to | id, label, icon, hitung? }]: `to` untuk rute, `id` untuk tab di halaman yang sama. Menu pertama adalah beranda. */
  menu: { type: Array, required: true },
  /** id tab yang sedang dibuka (v-model), hanya untuk menu dengan `id`. */
  aktif: { type: String, default: '' },
  notifikasi: { type: Array, default: () => [] },
  galat: { type: String, default: '' },
  /** Dipanggil saat pertama dibuka dan tombol "Coba lagi". */
  muat: { type: Function, required: true },
})
const emit = defineEmits(['update:aktif'])

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const tabs = ref(null)
const bukaNotif = ref(false)
const adaNotifBaru = computed(() => props.notifikasi.some((n) => !Number(n.is_dibaca)))

// Di layar sempit, geser menu agar tab yang aktif terlihat.
watch(
  () => [route.path, props.aktif, tabs.value],
  () => {
    bukaNotif.value = false
    tabs.value?.querySelector('.aktif')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  },
  { flush: 'post' }
)

function keluar() {
  auth.logout()
  router.push('/')
}

onMounted(async () => {
  await auth.refresh()
  if (!auth.isLoggedIn) return router.replace({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } })
  props.muat()
})
</script>

<template>
  <div class="adm">
    <header class="bar">
      <div class="bar-in">
        <RouterLink :to="menu[0].to || route.path" class="logo" @click="menu[0].id && emit('update:aktif', menu[0].id)">
          <svg viewBox="0 0 32 32" width="24" height="24" aria-hidden="true">
            <path d="M16 2l12 7v14l-12 7-12-7V9z" fill="currentColor" />
            <path d="M16 8c-4 4-5 9-1 16 1-5 4-9 8-11-3 0-5 1-7 3 0-3 0-5 0-8z" fill="#c6f35c" />
          </svg>
          <span>SIGRA</span>
          <span class="peran">{{ peran }}</span>
        </RouterLink>

        <div class="aksi">
          <RouterLink to="/peta" class="nav-btn" aria-label="Peta"><MapIcon :size="16" /> <span class="sm-hide">Peta</span></RouterLink>
          <button type="button" class="nav-btn ikon" aria-label="Notifikasi" :aria-expanded="bukaNotif" @click="bukaNotif = !bukaNotif">
            <Bell :size="16" /><i v-if="adaNotifBaru" class="titik" />
          </button>
          <span class="nama">{{ auth.user?.namaLengkap }}</span>
          <button type="button" class="nav-btn" aria-label="Keluar" @click="keluar"><LogOut :size="16" /> <span class="sm-hide">Keluar</span></button>

          <div v-if="bukaNotif" class="notif">
            <div class="notif-head">
              <strong>Notifikasi</strong>
              <button type="button" aria-label="Tutup notifikasi" @click="bukaNotif = false"><X :size="16" /></button>
            </div>
            <ul>
              <li v-for="n in notifikasi" :key="n.id_notifikasi">
                <p>{{ n.pesan }}</p>
                <time class="waktu">{{ tanggal(n.waktu_kirim) }}</time>
              </li>
            </ul>
            <p v-if="!notifikasi.length" class="kosong">Belum ada notifikasi.</p>
          </div>
        </div>
      </div>

      <nav ref="tabs" class="tabs" aria-label="Menu utama">
        <component
          :is="m.to ? RouterLink : 'button'" v-for="m in menu" :key="m.to || m.id" class="adm-tab"
          v-bind="m.to ? { to: m.to, exactActiveClass: 'aktif' } : { type: 'button', class: { aktif: m.id === aktif }, 'aria-current': m.id === aktif ? 'page' : undefined }"
          @click="m.id && emit('update:aktif', m.id)"
        >
          <component :is="m.icon" :size="16" />
          {{ m.label }}
          <span v-if="m.hitung" class="hitung" :aria-label="`${m.hitung} menunggu`">{{ m.hitung }}</span>
        </component>
      </nav>
    </header>

    <main class="isi">
      <div v-if="galat" class="adm-error" role="alert">
        {{ galat }} <button type="button" class="ulang" @click="muat()">Coba lagi</button>
      </div>
      <slot><RouterView /></slot>
    </main>

    <div v-if="toast" class="toast" :class="toast.jenis" role="status">{{ toast.teks }}</div>
  </div>
</template>

<style scoped>
.adm { min-height: 100vh; background: var(--mist); color: var(--ink); }
.bar { position: sticky; top: 0; z-index: 30; background: rgba(231, 235, 232, 0.94); backdrop-filter: blur(14px); border-bottom: 1px solid var(--line-ink); }
.bar-in { display: flex; align-items: center; justify-content: space-between; gap: 12px; max-width: 1280px; margin: 0 auto; padding: 12px 20px; }
.logo { display: flex; min-width: 0; align-items: center; gap: 9px; font-size: 18px; font-weight: 600; letter-spacing: -0.02em; }
.logo svg { flex-shrink: 0; }
.peran { padding-left: 10px; border-left: 1px solid rgba(16, 41, 26, 0.2); font-size: 14px; font-weight: 400; letter-spacing: 0; color: #46574d; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.aksi { position: relative; flex-shrink: 0; display: flex; align-items: center; gap: 8px; }
.nama { padding: 0 6px; font-size: 14px; white-space: nowrap; }
.titik { position: absolute; top: 7px; right: 8px; width: 8px; height: 8px; border-radius: 50%; background: var(--status-kritis); }
.nav-btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 36px; padding: 0 14px; border: 1px solid var(--line-ink); border-radius: 8px; background: #fff; color: var(--ink); font-size: 13px; font-weight: 500; white-space: nowrap; cursor: pointer; transition: border-color 0.15s; }
.nav-btn:hover { border-color: rgba(16, 41, 26, 0.35); }
.nav-btn:focus-visible, .adm-tab:focus-visible { outline: 2px solid var(--lime-ink); outline-offset: 2px; }
.nav-btn.ikon { position: relative; width: 38px; padding: 0; }
.tabs { display: flex; gap: 4px; max-width: 1280px; margin: 0 auto; padding: 0 20px; overflow-x: auto; scrollbar-width: none; }
.adm-tab { display: inline-flex; align-items: center; gap: 7px; padding: 10px 12px 11px; border: 0; border-bottom: 2px solid transparent; background: none; font-size: 14px; cursor: pointer; color: #46574d; white-space: nowrap; }
.adm-tab:hover { color: var(--ink); }
.adm-tab.aktif { border-color: var(--ink); color: var(--ink); font-weight: 500; }
.adm-tab:focus-visible { outline-offset: -2px; }
.hitung { min-width: 20px; padding: 1px 6px; border-radius: 99px; background: var(--status-kritis); color: #fff; font-size: 12px; font-weight: 600; text-align: center; }
.isi { display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px; max-width: 1280px; margin: 0 auto; padding: 24px 20px 64px; }
.ulang { margin-left: 8px; border: 0; background: none; color: inherit; font: inherit; text-decoration: underline; cursor: pointer; }

.notif { border: 1px solid var(--line-ink); border-radius: 16px; background: #fff; position: absolute; right: 0; top: 46px; width: min(380px, calc(100vw - 40px)); box-shadow: 0 20px 50px rgba(16, 41, 26, 0.2); }
.notif-head { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; border-bottom: 1px solid var(--line-ink); font-size: 14px; }
.notif-head strong { font-weight: 500; }
.notif-head button { border: 0; background: none; color: inherit; cursor: pointer; }
.notif ul { max-height: 340px; margin: 0; padding: 0; overflow-y: auto; list-style: none; }
.notif li { padding: 11px 16px; border-bottom: 1px solid rgba(16, 41, 26, 0.07); font-size: 13.5px; line-height: 1.45; }
.notif li p { margin: 0 0 3px; }
.waktu { font-size: 12.5px; color: #52645a; }
.kosong { padding: 32px 16px; text-align: center; font-size: 14px; color: #52645a; }

.toast { position: fixed; right: 20px; bottom: 20px; z-index: 50; max-width: min(420px, calc(100vw - 40px)); padding: 13px 18px; border-radius: 12px; background: var(--ink); color: #fff; font-size: 14px; box-shadow: 0 14px 40px rgba(16, 41, 26, 0.3); }
.toast.err { background: #a32217; }

@media (max-width: 760px) {
  .nama, .sm-hide { display: none; }
}
</style>
