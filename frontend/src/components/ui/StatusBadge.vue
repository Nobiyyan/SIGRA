<script setup>
import { computed } from 'vue'

const props = defineProps({ status: { type: String, required: true } })

const NADA = {
  kritis: 'bad', ditolak: 'bad', 'tanggap darurat': 'bad', selisih: 'bad',
  menipis: 'warn', diajukan: 'warn', menunggu: 'warn', baru: 'warn', 'dipenuhi sebagian': 'warn', aktif: 'warn', belum: 'warn',
  aman: 'ok', disetujui: 'ok', dipenuhi: 'ok', diverifikasi: 'ok', 'masuk gudang': 'ok',
  didistribusikan: 'ok', 'diterima posko': 'ok', diterima: 'ok', sudah: 'ok', ditangani: 'ok',
}
const nada = computed(() => NADA[props.status] || 'mute')
</script>

<template>
  <span class="badge" :class="nada">{{ status }}</span>
</template>

<style scoped>
.badge { display: inline-block; padding: 3px 8px; border-radius: 4px; font-family: var(--mono); font-size: 10px; font-weight: 600; line-height: 1.5; text-transform: uppercase; white-space: nowrap; }
.bad { background: rgba(217, 56, 41, 0.15); color: #b3261a; }
.warn { background: #fef3c7; color: #92400e; }
.ok { background: rgba(198, 243, 92, 0.75); color: var(--ink); }
.mute { background: var(--mist); color: #46574d; }
</style>
