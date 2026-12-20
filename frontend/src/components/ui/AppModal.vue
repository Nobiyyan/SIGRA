<script setup>
import { ref, onMounted, watch } from 'vue'
import { X } from 'lucide-vue-next'

// Dipasang dengan v-if oleh induknya; <dialog> bawaan mengurus fokus dan tombol Esc.
const props = defineProps({
  title: { type: String, required: true },
  error: { type: String, default: '' },
  submitLabel: { type: String, default: 'Simpan' },
  submitClass: { type: String, default: 'is-main' },
  busy: { type: Boolean, default: false },
  wide: { type: Boolean, default: false },
  readonly: { type: Boolean, default: false },
})
const emit = defineEmits(['close', 'submit'])

const dialog = ref(null)
onMounted(() => dialog.value.showModal())

// Pesan error disembunyikan begitu isian diperbaiki, sampai dikirim lagi.
const basi = ref(false)
watch(() => props.error, () => (basi.value = false))
function kirim() {
  basi.value = false
  emit('submit')
}
</script>

<template>
  <dialog ref="dialog" class="modal" :class="{ wide }" :aria-label="title" @close="emit('close')">
    <form class="modal-body" novalidate @submit.prevent="kirim" @input="basi = true">
      <header class="modal-head">
        <h2 class="adm-sub">{{ title }}</h2>
        <button type="button" class="modal-x" aria-label="Tutup" @click="dialog.close()"><X :size="18" /></button>
      </header>
      <div class="modal-scroll">
        <slot />
      </div>
      <footer v-if="!readonly" class="modal-foot">
        <div v-if="error && !basi" class="adm-error" role="alert">{{ error }}</div>
        <div class="modal-actions">
          <button type="button" class="adm-btn" @click="dialog.close()">Batal</button>
          <button type="submit" class="adm-btn" :class="submitClass" :disabled="busy">
            {{ busy ? 'Menyimpan…' : submitLabel }}
          </button>
        </div>
      </footer>
    </form>
  </dialog>
</template>

<style scoped>
.modal { width: min(480px, calc(100vw - 32px)); max-height: calc(100dvh - 48px); margin: auto; padding: 0; border: 0; border-radius: 22px; background: #fff; color: var(--ink); box-shadow: 0 30px 80px rgba(16, 41, 26, 0.3); overflow: hidden; }
.modal.wide { width: min(920px, calc(100vw - 32px)); }
.modal::backdrop { background: rgba(16, 41, 26, 0.45); backdrop-filter: blur(4px); }
.modal-body { display: flex; flex-direction: column; max-height: calc(100dvh - 48px); }
.modal-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 20px; border-bottom: 1px solid var(--line-ink); }
.modal-x { display: grid; place-items: center; width: 34px; height: 34px; border: 0; border-radius: 8px; background: none; color: inherit; cursor: pointer; }
.modal-x:hover { background: var(--mist); }
.modal-x:focus-visible { outline: 2px solid var(--lime-ink); }
.modal-scroll { padding: 20px; overflow-y: auto; }
.modal-foot { display: grid; gap: 12px; padding: 14px 20px; border-top: 1px solid var(--line-ink); }
.modal-actions { display: flex; justify-content: flex-end; gap: 8px; }
</style>
