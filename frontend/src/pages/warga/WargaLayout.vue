<script setup>
import { ref, provide } from 'vue'
import {
  Eye,
  HandHeart,
  LayoutDashboard,
  MapPin,
  MessageSquareWarning,
  Search,
  UserCog,
} from 'lucide-vue-next'
import AppShell from '../../components/ui/AppShell.vue'
import { fetchWargaDashboard } from '../../api/wargaApi'
import { apiErrorMessage } from '../../api/sigraApi'
import { WARGA_KEY, pesan } from './useWarga'

const dashboard = ref(null)
const galat = ref('')

const menu = [
  { to: '/dashboard', label: 'Ringkasan', icon: LayoutDashboard },
  { to: '/dashboard/posko', label: 'Posko Terdekat', icon: MapPin },
  { to: '/dashboard/donasi', label: 'Donasi', icon: HandHeart },
  { to: '/dashboard/lacak', label: 'Lacak & Bukti', icon: Search },
  { to: '/dashboard/transparansi', label: 'Transparansi', icon: Eye },
  { to: '/dashboard/laporan', label: 'Laporan Warga', icon: MessageSquareWarning },
  { to: '/dashboard/profil', label: 'Profil', icon: UserCog },
]

async function muatDashboard() {
  try {
    dashboard.value = await fetchWargaDashboard()
    galat.value = ''
  } catch (err) {
    galat.value = apiErrorMessage(err, 'Gagal memuat data warga/donatur.')
  }
}

provide(WARGA_KEY, { dashboard, muatDashboard, pesan })
</script>

<template>
  <AppShell
    peran="Warga / Donatur"
    :menu="menu"
    :notifikasi="dashboard?.notifikasi"
    :galat="galat"
    :muat="muatDashboard"
  />
</template>
