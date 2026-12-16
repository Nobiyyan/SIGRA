<script setup>
defineProps({
  theme: {
    type: String,
    default: 'flood-mahakam',
  },
  badgeLabel: {
    type: String,
    default: '',
  },
})
</script>

<template>
  <div class="relative w-full h-36 overflow-hidden rounded-xl bg-[#dce2de] border border-[#10291a]/10">
    <!-- Mossline-harmonized Misty Kalimantan Landscape Art -->
    <svg
      v-if="theme === 'fire-sebangau'"
      viewBox="0 0 360 150"
      class="w-full h-full object-cover"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="mlFireSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#dfe4e0" />
          <stop offset="55%" stop-color="#d4cdc5" />
          <stop offset="100%" stop-color="#2c4434" />
        </linearGradient>
        <radialGradient id="mlFireGlow" cx="72%" cy="62%" r="44%">
          <stop offset="0%" stop-color="#e55a3c" stop-opacity="0.65" />
          <stop offset="55%" stop-color="#d97706" stop-opacity="0.22" />
          <stop offset="100%" stop-color="#2c4434" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="150" fill="url(#mlFireSky)" />
      <rect width="360" height="150" fill="url(#mlFireGlow)" />
      <path d="M0 95 Q65 72 135 86 T270 76 T360 88 L360 150 L0 150 Z" fill="#3a533e" opacity="0.72" />
      <path d="M0 112 Q95 96 185 108 T360 100 L360 150 L0 150 Z" fill="#1d3525" />
      <!-- Field Station / Posko Shelter -->
      <g transform="translate(112, 74)">
        <polygon points="0,34 62,10 124,34 114,38 62,18 10,38" fill="#10291a" stroke="#2c4434" stroke-width="1" />
        <rect x="14" y="34" width="96" height="30" fill="#173322" stroke="#2c4434" stroke-width="1" />
        <rect x="24" y="42" width="24" height="15" rx="1.5" fill="#c6f35c" opacity="0.9" />
        <rect x="54" y="42" width="26" height="15" rx="1.5" fill="#a9dd3a" opacity="0.82" />
        <rect x="86" y="42" width="16" height="15" rx="1.5" fill="#c6f35c" opacity="0.75" />
      </g>
      <g fill="#f97316">
        <circle cx="242" cy="58" r="2.2" opacity="0.9" />
        <circle cx="255" cy="44" r="1.5" opacity="0.75" />
        <circle cx="268" cy="66" r="2" opacity="0.85" />
      </g>
    </svg>

    <svg
      v-else-if="theme === 'warehouse-bpbd'"
      viewBox="0 0 360 150"
      class="w-full h-full object-cover"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="mlHubSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#e7ebe8" />
          <stop offset="65%" stop-color="#d2dbd5" />
          <stop offset="100%" stop-color="#2c4434" />
        </linearGradient>
      </defs>
      <rect width="360" height="150" fill="url(#mlHubSky)" />
      <path d="M0 98 L75 68 L150 86 L245 58 L360 92 L360 150 L0 150 Z" fill="#8ea394" opacity="0.45" />
      <path d="M0 112 Q110 98 220 108 T360 104 L360 150 L0 150 Z" fill="#2c4434" />
      <!-- Modern BPBD Warehouse Hub -->
      <g transform="translate(76, 60)">
        <polygon points="0,34 104,8 208,34 208,42 0,42" fill="#10291a" />
        <rect x="8" y="42" width="192" height="44" fill="#1c3827" stroke="#2c4434" stroke-width="1" />
        <rect x="22" y="54" width="38" height="32" rx="2" fill="#c6f35c" opacity="0.86" />
        <rect x="74" y="54" width="38" height="32" rx="2" fill="#e7ebe8" opacity="0.72" />
        <rect x="126" y="54" width="38" height="32" rx="2" fill="#c6f35c" opacity="0.78" />
        <circle cx="104" cy="14" r="3.5" fill="#c6f35c" />
      </g>
    </svg>

    <svg
      v-else
      viewBox="0 0 360 150"
      class="w-full h-full object-cover"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="mlMistSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#e7ebe8" />
          <stop offset="56%" stop-color="#d5ddd8" />
          <stop offset="100%" stop-color="#2c4434" />
        </linearGradient>
        <linearGradient id="mlRiver" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#4e8f9e" stop-opacity="0.75" />
          <stop offset="50%" stop-color="#a8e2eb" stop-opacity="0.92" />
          <stop offset="100%" stop-color="#3c7785" stop-opacity="0.72" />
        </linearGradient>
      </defs>
      <rect width="360" height="150" fill="url(#mlMistSky)" />
      <!-- Misty Kalimantan mountain silhouettes -->
      <path d="M0 88 L58 56 L112 74 L196 46 L268 72 L322 52 L360 72 L360 150 L0 150 Z" fill="#9eb0a3" opacity="0.55" />
      <!-- Mossy rainforest slopes -->
      <path d="M0 105 Q95 88 180 100 T360 94 L360 150 L0 150 Z" fill="#3a5d2c" />
      <!-- Glowing Mahakam / Kapuas / Barito river -->
      <path d="M0 136 Q95 120 185 128 T360 118 L360 150 L0 150 Z" fill="url(#mlRiver)" />
      <!-- Field Posko Shelter with lime telemetry beacon -->
      <g transform="translate(106, 62)">
        <polygon points="0,38 74,4 148,38" fill="#10291a" />
        <rect x="14" y="38" width="120" height="32" fill="#183322" stroke="#2c4434" stroke-width="1" />
        <rect x="24" y="44" width="22" height="20" rx="1" fill="#c6f35c" opacity="0.88" />
        <rect x="50" y="44" width="22" height="20" rx="1" fill="#f6f7f4" opacity="0.82" />
        <rect x="76" y="44" width="22" height="20" rx="1" fill="#c6f35c" opacity="0.84" />
        <rect x="102" y="44" width="22" height="20" rx="1" fill="#a9dd3a" opacity="0.78" />
        <line x1="74" y1="4" x2="74" y2="70" stroke="#10291a" stroke-width="2" />
      </g>
    </svg>

    <!-- Soft misty bottom fade into card -->
    <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#10291a]/50 via-transparent to-transparent" />

    <div
      v-if="badgeLabel"
      class="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded bg-[#10291a]/80 backdrop-blur-md text-[10px] font-mono-num uppercase tracking-wider text-[#f6f7f4]"
    >
      {{ badgeLabel }}
    </div>
  </div>
</template>
