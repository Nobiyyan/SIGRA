<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import {
  ClipboardCheck, Database, Flag, ScrollText, PackagePlus, Truck, Trash2, Send,
  PackageCheck, Users, HandHeart, Search, Eye, MessageSquareWarning, Map, LogOut,
} from 'lucide-vue-next'
import { useAuthStore } from '../stores/auth'
import NotificationBell from '../components/NotificationBell.vue'
import StockAlertsPanel from '../components/StockAlertsPanel.vue'
import ThresholdSettingsModal from '../components/ThresholdSettingsModal.vue'

const auth = useAuthStore()
const router = useRouter()

// Modul per peran mengikuti pembagian tanggung jawab di landing page (#peran).
const MODULES = {
  admin: [
    { icon: ClipboardCheck, title: 'Persetujuan permintaan', d: 'Tinjau dan setujui permintaan logistik dari posko.' },
    { icon: Flag, title: 'Prioritas posko', d: 'Tetapkan prioritas berdasarkan tingkat pemenuhan kebutuhan.' },
    { icon: Database, title: 'Master data', d: 'Kelola bencana, gudang, posko, barang, dan akun petugas.' },
    { icon: ScrollText, title: 'Audit log', d: 'Awasi seluruh perubahan data di sistem.' },
  ],
  petugas_gudang: [
    { icon: PackagePlus, title: 'Stok masuk', d: 'Catat batch barang yang diterima beserta tanggal kedaluwarsa.' },
    { icon: Truck, title: 'Distribusi FEFO', d: 'Proses permintaan yang disetujui dengan batch terdekat kedaluwarsa.' },
    { icon: Trash2, title: 'Disposal', d: 'Catat barang rusak atau kedaluwarsa yang dimusnahkan.' },
  ],
  petugas_posko: [
    { icon: Send, title: 'Ajukan permintaan', d: 'Minta logistik ke gudang sesuai kebutuhan posko.' },
    { icon: PackageCheck, title: 'Konfirmasi penerimaan', d: 'Konfirmasi barang yang tiba dari gudang.' },
    { icon: Users, title: 'Data pengungsi', d: 'Perbarui jumlah dan kelompok rentan pengungsi.' },
  ],
  warga_donatur: [
    { icon: HandHeart, title: 'Ajukan donasi', d: 'Kirim donasi barang ke gudang BPBD terdekat.' },
    { icon: Search, title: 'Lacak donasi', d: 'Pantau status donasi lewat kodenya hingga diterima.' },
    { icon: Eye, title: 'Transparansi', d: 'Lihat penyaluran bantuan ke setiap posko.' },
    { icon: MessageSquareWarning, title: 'Laporan warga', d: 'Laporkan kebutuhan atau kendala di lapangan.' },
  ],
}

const user = computed(() => auth.user || {})
const isAdmin = computed(() => user.value.peran === 'admin')
const modules = computed(() => MODULES[user.value.peran] || [])
const unit = computed(() => {
  if (user.value.namaGudang) return { label: 'Gudang', value: `${user.value.namaGudang} · ${user.value.idGudang}` }
  if (user.value.namaPosko) return { label: 'Posko', value: `${user.value.namaPosko} · ${user.value.idPosko}` }
  return null
})

// State Peringatan Stok Admin (BR-17 & BR-18)
const alertRefreshKey = ref(0)
const settingsOpen = ref(false)
const thresholdMeta = ref({ nearExpiryDays: 30, commodities: [] })

function handleAlertsLoaded(payload) {
  if (!payload) return
  thresholdMeta.value = {
    nearExpiryDays: Number(payload.ambang_hampir_kedaluwarsa_hari || 30),
    commodities: payload.commodities || [],
  }
}

function openSettings(payload) {
  if (payload) handleAlertsLoaded(payload)
  settingsOpen.value = true
}

function handleThresholdSaved() {
  alertRefreshKey.value += 1
}

function logout() {
  auth.logout()
  router.replace('/login')
}

onMounted(async () => {
  await auth.refresh()
  if (!auth.isLoggedIn) router.replace({ name: 'login', query: { redirect: '/dashboard' } })
})
</script>

<template>
  <div class="dash">
    <nav class="nav">
      <RouterLink to="/" class="logo">
        <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
          <path d="M16 2l12 7v14l-12 7-12-7V9z" fill="currentColor" />
          <path d="M16 8c-4 4-5 9-1 16 1-5 4-9 8-11-3 0-5 1-7 3 0-3 0-5 0-8z" fill="#c6f35c" />
        </svg>
        <span>SIGRA</span>
      </RouterLink>
      <div class="nav-right">
        <NotificationBell
          v-if="isAdmin"
          title="Notifikasi Admin BPBD"
          :refresh-key="alertRefreshKey"
        />
        <RouterLink to="/peta" class="nav-link mono"><Map :size="15" /> Peta 3D</RouterLink>
        <button type="button" class="nav-link mono" @click="logout"><LogOut :size="15" /> Keluar</button>
      </div>
    </nav>

    <main class="wrap">
      <header class="head">
        <span class="chip">{{ auth.roleLabel }}</span>
        <h1>Halo, {{ auth.firstName }}</h1>
        <dl class="meta mono">
          <div><dt>ID akun</dt><dd>{{ user.idAkun }}</dd></div>
          <div><dt>Email</dt><dd>{{ user.email }}</dd></div>
          <div v-if="unit"><dt>{{ unit.label }}</dt><dd>{{ unit.value }}</dd></div>
        </dl>
      </header>

      <!-- BR-17 & BR-18: Panel Peringatan Stok Lintas Gudang khusus Admin -->
      <section v-if="isAdmin" class="alerts-section">
        <StockAlertsPanel
          scope="all"
          :refresh-key="alertRefreshKey"
          @loaded="handleAlertsLoaded"
          @open-settings="openSettings"
        />
      </section>

      <section class="grid" aria-label="Modul">
        <article v-for="m in modules" :key="m.title" class="mod">
          <component :is="m.icon" :size="22" class="mod-ic" />
          <h2>{{ m.title }}</h2>
          <p>{{ m.d }}</p>
          <span class="soon mono">Segera hadir</span>
        </article>
        <RouterLink to="/peta" class="mod map">
          <Map :size="22" class="mod-ic" />
          <h2>Peta diorama 3D</h2>
          <p>Lihat posko, gudang, dan rute distribusi Kalimantan.</p>
          <span class="go mono">Buka peta <span class="box">›</span></span>
        </RouterLink>
      </section>
    </main>

    <ThresholdSettingsModal
      v-if="isAdmin"
      :open="settingsOpen"
      :near-expiry-days="thresholdMeta.nearExpiryDays"
      :commodities="thresholdMeta.commodities"
      @close="settingsOpen = false"
      @saved="handleThresholdSaved"
    />
  </div>
</template>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500&family=JetBrains+Mono:wght@400;500&display=swap');

.dash {
  --ink: #10291a; --ink2: #2c4434; --muted: #5a6d61; --mist: #e7ebe8; --paper: #f6f7f4;
  --lime: #c6f35c; --lime2: #a9dd3a; --line: rgba(16, 41, 26, 0.12);
  min-height: 100vh; background: var(--mist); color: var(--ink);
  font-family: 'Inter Tight', system-ui, sans-serif; -webkit-font-smoothing: antialiased;
}
.mono, .chip { font-family: 'JetBrains Mono', ui-monospace, monospace; text-transform: uppercase; }
.nav { position: sticky; top: 0; z-index: 10; height: 60px; display: flex; align-items: center; justify-content: space-between; padding: 0 clamp(16px, 3vw, 40px); background: rgba(246, 248, 245, 0.78); backdrop-filter: blur(18px); border-bottom: 1px solid var(--line); }
.logo { display: flex; align-items: center; gap: 9px; color: var(--ink); font-weight: 500; font-size: 18px; letter-spacing: -0.02em; }
.nav-right { display: flex; gap: 6px; }
.nav-link { display: inline-flex; align-items: center; gap: 7px; height: 34px; padding: 0 12px; border: 1px solid transparent; border-radius: 8px; background: none; color: var(--ink); cursor: pointer; font-size: 11px; letter-spacing: 0.06em; }
.nav-link:hover { border-color: var(--line); background: #fff; }

.wrap { max-width: 1120px; margin: 0 auto; padding: clamp(32px, 5vw, 64px) clamp(16px, 3vw, 40px); }
.chip { display: inline-flex; align-items: center; height: 22px; padding: 0 9px; background: var(--lime); border-radius: 3px; font-size: 10.5px; letter-spacing: 0.16em; }
h1 { margin: 14px 0 18px; font-weight: 500; font-size: clamp(34px, 4.5vw, 56px); line-height: 1; letter-spacing: -0.04em; }
.meta { display: flex; flex-wrap: wrap; gap: 10px 28px; margin: 0 0 clamp(28px, 4vw, 48px); padding: 10px 14px; width: fit-content; border-left: 2px solid var(--lime2); border-top: 2px solid var(--lime2); font-size: 11px; }
.meta dt { color: var(--muted); letter-spacing: 0.1em; }
.meta dd { margin: 3px 0 0; color: var(--ink); text-transform: none; }

.alerts-section { margin-bottom: clamp(28px, 4vw, 44px); }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 14px; }
.mod { position: relative; display: flex; flex-direction: column; gap: 8px; padding: 22px; min-height: 190px; background: var(--paper); border: 1px solid var(--line); border-radius: 22px; color: var(--ink); }
.mod-ic { color: var(--ink2); margin-bottom: 6px; }
.mod h2 { margin: 0; font-size: 18px; font-weight: 500; letter-spacing: -0.02em; }
.mod p { margin: 0; flex: 1; font-size: 14px; line-height: 1.4; color: var(--muted); }
.soon { font-size: 10px; letter-spacing: 0.14em; color: var(--muted); }
.map { color: #fff; background: radial-gradient(80% 70% at 20% 0%, #2c4434, transparent 70%), var(--ink); border-color: transparent; transition: transform 0.2s; }
.map .mod-ic { color: var(--lime); }
.map p { color: rgba(255, 255, 255, 0.7); }
.map:hover { transform: translateY(-2px); }
.go { display: inline-flex; align-items: center; gap: 10px; font-size: 11px; letter-spacing: 0.08em; }
.box { width: 20px; height: 20px; display: grid; place-items: center; border-radius: 3px; background: var(--lime); color: var(--ink); font-size: 15px; }
.nav-link:focus-visible, .map:focus-visible, .logo:focus-visible { outline: 2px solid #4f8a12; outline-offset: 3px; }
</style>
