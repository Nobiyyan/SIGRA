<script setup>
import { ref } from 'vue'
import StockAlertsPanel from '../../components/StockAlertsPanel.vue'
import ThresholdSettingsModal from '../../components/ThresholdSettingsModal.vue'
import { useAdmin } from './useAdmin'

const { muatDashboard } = useAdmin()

const data = ref(null)
const bukaAmbang = ref(false)
const segarkan = ref(0)

// Ambang baru mengubah daftar peringatan, ringkasan, dan notifikasi.
function tersimpan() {
  segarkan.value++
  muatDashboard()
}
</script>

<template>
  <StockAlertsPanel :refresh-key="segarkan" @loaded="data = $event" @open-settings="bukaAmbang = true" />
  <ThresholdSettingsModal
    :open="bukaAmbang"
    :near-expiry-days="data?.ambang_hampir_kedaluwarsa_hari"
    :commodities="data?.commodities"
    @close="bukaAmbang = false"
    @saved="tersimpan"
  />
</template>
