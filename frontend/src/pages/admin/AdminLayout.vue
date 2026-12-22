<script setup>
import { ref, computed, provide } from 'vue'
import {
  AlertTriangle, ClipboardCheck, Flame, LayoutDashboard, ListChecks, MapPin, Package, ScrollText, Settings, UserCog, Users,
} from 'lucide-vue-next'
import AppShell from '../../components/ui/AppShell.vue'
import { fetchAdminDashboard } from '../../api/adminApi'
import { apiErrorMessage } from '../../api/sigraApi'
import { ADMIN_KEY, pesan } from './useAdmin'

const dashboard = ref(null)
const galat = ref('')

const menu = computed(() => {
  const m = dashboard.value?.metrics
  return [
    { to: '/admin', label: 'Ringkasan', icon: LayoutDashboard },
    {
      to: '/admin/persetujuan', label: 'Persetujuan', icon: ClipboardCheck,
      hitung: m ? m.permintaan_menunggu + m.donasi_menunggu + m.transfer_menunggu : 0,
    },
    { to: '/admin/tindak-lanjut', label: 'Tindak Lanjut', icon: ListChecks, hitung: m ? m.laporan_terbuka + m.selisih_belum : 0 },
    { to: '/admin/peringatan', label: 'Peringatan Stok', icon: AlertTriangle },
    { to: '/admin/lokasi', label: 'Gudang & Posko', icon: MapPin },
    { to: '/admin/komoditas', label: 'Komoditas', icon: Package },
    { to: '/admin/akun', label: 'Akun', icon: UserCog },
    { to: '/admin/bencana', label: 'Bencana', icon: Flame },
    { to: '/admin/pengungsi', label: 'Pengungsi', icon: Users },
    { to: '/admin/audit-log', label: 'Audit Log', icon: ScrollText },
    { to: '/admin/pengaturan', label: 'Pengaturan', icon: Settings },
  ]
})

async function muatDashboard() {
  try {
    dashboard.value = await fetchAdminDashboard()
    galat.value = ''
  } catch (err) {
    galat.value = apiErrorMessage(err, 'Gagal memuat data admin.')
  }
}

provide(ADMIN_KEY, { dashboard, muatDashboard, pesan })
</script>

<template>
  <AppShell peran="Admin BPBD" :menu="menu" :notifikasi="dashboard?.notifikasi" :galat="galat" :muat="muatDashboard" />
</template>
