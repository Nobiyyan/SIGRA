<script setup>
import { computed } from 'vue'

const props = defineProps({
  size: {
    type: [Number, String],
    default: 26,
  },
  variant: {
    type: String,
    default: 'color', // 'color' | 'on-dark' | 'mono' | 'white'
  },
})

const isSmall = computed(() => Number(props.size) <= 28)

// Exact 30-deg isometric Hexa Route paths (Concept C)
const hexPath = computed(() =>
  isSmall.value
    ? 'M128 12 L228.5 70 L228.5 186 L128 244 L27.5 186 L27.5 70 Z'
    : 'M128 14 L226.7 71 L226.7 185 L128 242 L29.3 185 L29.3 71 Z'
)

const sPath = computed(() =>
  isSmall.value
    ? 'M204 79.9 L128 36 L52 79.9 L52 99.1 L168.7 166.5 L128 190 L52 146.1 L52 176.1 L128 220 L204 176.1 L204 156.9 L87.3 89.5 L128 66 L204 109.9 Z'
    : 'M202 80.7 L128 38 L54 80.7 L54 98.3 L172.2 166.5 L128 192 L54 149.3 L54 175.3 L128 218 L202 175.3 L202 157.7 L83.8 89.5 L128 64 L202 106.7 Z'
)

const hexFill = computed(() => {
  if (props.variant === 'on-dark') return '#c6f35c'
  if (props.variant === 'white') return '#ffffff'
  return 'currentColor'
})

const routeFill = computed(() => {
  if (props.variant === 'on-dark') return '#10291a'
  if (props.variant === 'color') return '#c6f35c'
  return 'none'
})
</script>

<template>
  <svg
    viewBox="0 0 256 256"
    :width="size"
    :height="size"
    aria-hidden="true"
    class="shrink-0"
  >
    <path :d="`${hexPath} ${sPath}`" :fill="hexFill" fill-rule="evenodd" />
    <path v-if="routeFill !== 'none'" :d="sPath" :fill="routeFill" />
  </svg>
</template>
