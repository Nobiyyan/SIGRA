<script setup>
import { ref, watch } from 'vue'
import { X, Save, SlidersHorizontal } from 'lucide-vue-next'
import {
  updateCommodityThresholdApi,
  updateNearExpirySettingApi,
} from '../api/alertApi.js'
import { apiErrorMessage } from '../api/sigraApi.js'

const props = defineProps({
  open: { type: Boolean, default: false },
  nearExpiryDays: { type: Number, default: 30 },
  commodities: { type: Array, default: () => [] },
})

const emit = defineEmits(['close', 'saved'])

const expiryInput = ref(30)
const draftThresholds = ref({})
const savingExpiry = ref(false)
const savingId = ref('')
const feedback = ref({ type: '', text: '' })

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    expiryInput.value = Number(props.nearExpiryDays || 30)
    const map = {}
    for (const c of props.commodities) {
      map[c.id_komoditas] = Number(c.ambang_menipis)
    }
    draftThresholds.value = map
    feedback.value = { type: '', text: '' }
  }
)

async function saveExpiry() {
  savingExpiry.value = true
  feedback.value = { type: '', text: '' }
  try {
    const res = await updateNearExpirySettingApi(expiryInput.value)
    feedback.value = {
      type: 'ok',
      text: `Ambang hampir kedaluwarsa diubah: ${res.nilai_lama} → ${res.nilai_baru} hari (Audit ${res.audit_id}).`,
    }
    emit('saved', res)
  } catch (err) {
    feedback.value = { type: 'err', text: apiErrorMessage(err, 'Gagal menyimpan ambang kedaluwarsa.') }
  } finally {
    savingExpiry.value = false
  }
}

async function saveCommodity(c) {
  savingId.value = c.id_komoditas
  feedback.value = { type: '', text: '' }
  try {
    const res = await updateCommodityThresholdApi(c.id_komoditas, draftThresholds.value[c.id_komoditas])
    feedback.value = {
      type: 'ok',
      text: `Ambang ${c.nama_komoditas} diubah: ${res.ambang_menipis_lama} → ${res.ambang_menipis_baru} ${c.nama_satuan} (Audit ${res.audit_id}).`,
    }
    emit('saved', res)
  } catch (err) {
    feedback.value = { type: 'err', text: apiErrorMessage(err, 'Gagal menyimpan ambang komoditas.') }
  } finally {
    savingId.value = ''
  }
}
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-50 bg-[#10291a]/45 backdrop-blur-sm flex items-center justify-center p-4"
    @click.self="emit('close')"
  >
    <div class="w-full max-w-2xl max-h-[88vh] rounded-2xl bg-[#f6f7f4] border border-[#10291a]/15 shadow-2xl flex flex-col overflow-hidden">
      <!-- Header -->
      <div class="px-5 py-4 bg-white border-b border-[#10291a]/10 flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-[#10291a] text-[#c6f35c] flex items-center justify-center">
            <SlidersHorizontal class="w-4 h-4" />
          </div>
          <div>
            <h3 class="text-base font-medium text-[#10291a] leading-tight">Pengaturan Ambang Peringatan</h3>
            <p class="font-mono-num text-[10px] uppercase tracking-wider text-[#5a6d61]">
              BR-17 · Setiap perubahan dicatat di audit log
            </p>
          </div>
        </div>
        <button
          type="button"
          class="p-1.5 rounded-lg text-[#5a6d61] hover:text-[#10291a] hover:bg-[#10291a]/5"
          @click="emit('close')"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <!-- Content -->
      <div class="p-5 overflow-y-auto moss-scroll space-y-5">
        <div
          v-if="feedback.text"
          class="rounded-xl px-3.5 py-2.5 text-xs font-medium border"
          :class="
            feedback.type === 'err'
              ? 'bg-[#d93829]/10 border-[#d93829]/30 text-[#d93829]'
              : 'bg-[#10291a] border-[#10291a] text-[#c6f35c]'
          "
        >
          {{ feedback.text }}
        </div>

        <!-- Global Near Expiry Threshold -->
        <div class="rounded-2xl bg-white border border-[#10291a]/10 p-4">
          <label class="block font-mono-num text-[10.5px] uppercase tracking-wider text-[#5a6d61]">
            Ambang Hampir Kedaluwarsa (Global, Hari)
          </label>
          <p class="text-xs text-[#5a6d61] mt-1">
            Batch dengan sisa masa simpan &le; nilai ini akan memicu peringatan untuk petugas gudang &amp; admin.
          </p>
          <div class="mt-3 flex items-center gap-2.5">
            <input
              v-model.number="expiryInput"
              type="number"
              min="1"
              max="365"
              class="w-28 h-9 px-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num text-sm text-[#10291a]"
            />
            <span class="text-xs text-[#5a6d61]">hari sebelum kedaluwarsa</span>
            <button
              type="button"
              class="ml-auto inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#10291a] text-[#c6f35c] font-mono-num text-[11px] uppercase tracking-wider hover:bg-[#2c4434] disabled:opacity-60"
              :disabled="savingExpiry"
              @click="saveExpiry"
            >
              <Save class="w-3.5 h-3.5" />
              {{ savingExpiry ? 'Menyimpan…' : 'Simpan' }}
            </button>
          </div>
        </div>

        <!-- Per-commodity low stock thresholds -->
        <div class="rounded-2xl bg-white border border-[#10291a]/10 overflow-hidden">
          <div class="px-4 py-3 border-b border-[#10291a]/10 bg-[#f6f7f4]/60">
            <p class="font-mono-num text-[10.5px] uppercase tracking-wider text-[#5a6d61]">
              Ambang Stok Menipis per Komoditas
            </p>
          </div>
          <div class="divide-y divide-[#10291a]/8">
            <div
              v-for="c in commodities"
              :key="c.id_komoditas"
              class="px-4 py-2.5 flex items-center justify-between gap-3"
            >
              <div class="min-w-0">
                <p class="text-xs font-medium text-[#10291a] truncate">{{ c.nama_komoditas }}</p>
                <p class="font-mono-num text-[10px] text-[#5a6d61] capitalize">
                  {{ c.id_komoditas }} · {{ c.nama_kategori }}
                </p>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <input
                  v-model.number="draftThresholds[c.id_komoditas]"
                  type="number"
                  min="0"
                  max="1000000"
                  class="w-24 h-8 px-2.5 rounded-lg bg-[#f6f7f4] border border-[#10291a]/15 font-mono-num text-xs text-right text-[#10291a]"
                />
                <span class="w-12 text-[11px] text-[#5a6d61]">{{ c.nama_satuan }}</span>
                <button
                  type="button"
                  class="h-8 px-2.5 rounded-lg bg-[#c6f35c] hover:bg-[#a9dd3a] text-[#10291a] font-mono-num text-[10px] uppercase font-semibold disabled:opacity-50"
                  :disabled="savingId === c.id_komoditas"
                  @click="saveCommodity(c)"
                >
                  {{ savingId === c.id_komoditas ? '…' : 'Simpan' }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
