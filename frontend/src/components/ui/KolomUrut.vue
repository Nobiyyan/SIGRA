<script setup>
import { computed } from 'vue'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-vue-next'

// `urut` adalah hasil useUrut(); `kolom` kunci yang diurutkan.
const props = defineProps({
  label: { type: String, required: true },
  kolom: { type: String, required: true },
  urut: { type: Object, required: true },
  num: { type: Boolean, default: false },
})
const status = computed(() => props.urut.tanda(props.kolom))
const ikon = computed(() => ({ ascending: ArrowUp, descending: ArrowDown }[status.value] || ArrowUpDown))
</script>

<template>
  <th :class="{ num }" :aria-sort="status">
    <button type="button" class="adm-sort" @click="urut.urutkan(kolom)">
      {{ label }} <component :is="ikon" :size="12" aria-hidden="true" />
    </button>
  </th>
</template>
