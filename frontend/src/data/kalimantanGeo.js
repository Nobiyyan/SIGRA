// GeoJSON boundary & real-world [lng, lat] logistics corridors for Indonesian Kalimantan
// Covers Kalbar, Kalteng, Kalsel, Kaltim, and Kaltara (excluding Sarawak, Sabah, Brunei)

export const KALIMANTAN_RING = [
  // West coast (Sambas -> Singkawang -> Pontianak -> Ketapang)
  [109.64, 2.08],
  [109.12, 1.56],
  [108.92, 0.92],
  [109.18, 0.14],
  [109.26, -0.45],
  [109.95, -1.12],
  [109.98, -1.85],
  [110.22, -2.98],
  // South coast (Pangkalan Bun -> Sampit -> Sebangau -> Banjarmasin -> Pelaihari)
  [111.15, -3.02],
  [111.72, -3.48],
  [112.95, -3.12],
  [113.68, -3.35],
  [114.48, -3.55],
  [114.62, -4.18],
  [115.65, -3.88],
  [116.18, -3.32],
  // East coast (Balikpapan -> Samarinda/Mahakam Delta -> Bontang -> Mangkalihat -> Berau -> Tarakan -> Nunukan)
  [116.45, -2.15],
  [116.86, -1.26],
  [117.46, -0.82],
  [117.56, 0.15],
  [117.92, 0.88],
  [118.96, 1.02],
  [118.62, 1.78],
  [117.95, 2.24],
  [117.78, 3.32],
  [117.88, 4.16],
  // Indonesia-Malaysia (Sabah & Sarawak) international border going west-southwest
  [116.45, 4.35],
  [115.65, 4.24],
  [115.38, 3.25],
  [114.95, 2.55],
  [114.52, 1.88],
  [113.85, 1.48],
  [112.95, 1.24],
  [111.88, 1.04],
  [110.95, 1.02],
  [110.35, 1.28],
  [109.64, 2.08],
]

// Inverted world polygon: greys out everything OUTSIDE Indonesian Kalimantan
export const OUTSIDE_KALIMANTAN_MASK_GEOJSON = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'Outside Scope' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-180, -85],
            [180, -85],
            [180, 85],
            [-180, 85],
            [-180, -85],
          ],
          [...KALIMANTAN_RING].reverse(),
        ],
      },
    },
  ],
}

export const KALIMANTAN_BOUNDARY_GEOJSON = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'Cakupan Proyek: Kalimantan' },
      geometry: {
        type: 'Polygon',
        coordinates: [KALIMANTAN_RING],
      },
    },
  ],
}

// Subtle internal provincial borders inside Kalimantan (Kalbar, Kalteng, Kalsel, Kaltim, Kaltara)
export const KALIMANTAN_PROVINCE_LINES_GEOJSON = {
  type: 'FeatureCollection',
  features: [
    // Kalbar <-> Kalteng
    {
      type: 'Feature',
      properties: { name: 'Batas Kalbar-Kalteng' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [110.72, -3.0],
          [111.35, -1.85],
          [112.25, -0.95],
          [113.55, -0.52],
          [113.85, 1.48],
        ],
      },
    },
    // Kalteng <-> Kalsel
    {
      type: 'Feature',
      properties: { name: 'Batas Kalteng-Kalsel' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [114.48, -3.55],
          [114.68, -2.55],
          [115.25, -1.95],
          [115.62, -1.65],
        ],
      },
    },
    // Kalsel <-> Kaltim
    {
      type: 'Feature',
      properties: { name: 'Batas Kalsel-Kaltim' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [115.62, -1.65],
          [116.15, -2.05],
          [116.45, -2.15],
        ],
      },
    },
    // Kalteng <-> Kaltim
    {
      type: 'Feature',
      properties: { name: 'Batas Kalteng-Kaltim' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [113.55, -0.52],
          [114.35, -0.35],
          [115.22, -0.88],
          [115.62, -1.65],
        ],
      },
    },
    // Kaltim <-> Kaltara
    {
      type: 'Feature',
      properties: { name: 'Batas Kaltim-Kaltara' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [114.95, 2.55],
          [115.85, 2.15],
          [116.85, 2.38],
          [117.85, 2.52],
        ],
      },
    },
  ],
}

// Real-world [lng, lat] coordinates for Kalimantan locations
export const KALIMANTAN_COORDS = {
  'pos-samarinda': [117.145, -0.517],
  'pos-palangka': [113.921, -2.268],
  'pos-sintang': [111.498, 0.072],
  'pos-martapura': [114.846, -3.411],
  'pos-tenggarong': [116.988, -0.431],
  'gdg-balikpapan': [116.866, -1.168],
  'gdg-pontianak': [109.378, -0.062],
}

// Multi-waypoint logistics corridor routes across Kalimantan (matching colored corridors in reference image)
export const KALIMANTAN_ROUTES_GEOJSON = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {
        id: 'rt-1',
        name: 'Balikpapan → Samarinda Seberang (SJ/BPBD-KTM/2026/0841)',
        color: '#0ea5e9',
        priority: 'kritis',
      },
      geometry: {
        type: 'LineString',
        coordinates: [
          [116.866, -1.168],
          [116.98, -0.92],
          [117.09, -0.68],
          [117.145, -0.517],
          [116.988, -0.431],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {
        id: 'rt-2',
        name: 'Balikpapan → Martapura Barito (SJ/BPBD-KTM/2026/0839)',
        color: '#8b5cf6',
        priority: 'tinggi',
      },
      geometry: {
        type: 'LineString',
        coordinates: [
          [116.866, -1.168],
          [116.22, -1.85],
          [115.52, -2.42],
          [115.12, -3.02],
          [114.846, -3.411],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {
        id: 'rt-3',
        name: 'Pontianak → Sintang Kapuas (SJ/BPBD-KLB/2026/0412)',
        color: '#06b6d4',
        priority: 'tinggi',
      },
      geometry: {
        type: 'LineString',
        coordinates: [
          [109.378, -0.062],
          [110.12, 0.14],
          [110.75, 0.11],
          [111.498, 0.072],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {
        id: 'rt-4',
        name: 'Pontianak → Palangka Sebangau (SJ/BPBD-KLB/2026/0415)',
        color: '#22c55e',
        priority: 'kritis',
      },
      geometry: {
        type: 'LineString',
        coordinates: [
          [109.378, -0.062],
          [110.45, -1.25],
          [111.62, -2.25],
          [112.95, -2.52],
          [113.921, -2.268],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {
        id: 'rt-5',
        name: 'Koneksi Lintas Tengah: Martapura ↔ Palangka Raya',
        color: '#a9dd3a',
        priority: 'normal',
      },
      geometry: {
        type: 'LineString',
        coordinates: [
          [114.846, -3.411],
          [114.38, -3.05],
          [113.921, -2.268],
        ],
      },
    },
  ],
}
