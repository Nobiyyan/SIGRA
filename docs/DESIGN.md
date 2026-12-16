# SIGRA — Design System & Moodboard (`DESIGN.md`)

> **Arah Visual:** *Atmospheric Field-Science & Botanical Telemetry* — terinspirasi dari **Mossline** (*pale misty sky, deep forest ink, electric moss lime, frosted botanical glass, sculptural 3D terrain*) yang diterapkan ke **SIGRA (Siaga Segera: Sistem Basis Data Manajemen Logistik Bencana Kalimantan)**.

Dokumen ini menjadi patokan tunggal (moodboard + token desain) agar **Landing Page (`/`)**, **Peta Diorama 3D Kalimantan (`/peta`)**, dan seluruh halaman operasional (**Dashboard, Gudang FEFO, Distribusi, Donasi, Transparansi & Audit Log**) terasa satu kesatuan produk yang konsisten.

---

## 1. Moodboard & Prinsip Estetika

| Dimensi | Karakter Visual | Penerapan di SIGRA |
| :--- | :--- | :--- |
| **Atmosfer** | Kabut pagi hutan hujan Kalimantan (`#e7ebe8` / `#dfe3e0`), bersih, tenang tapi presisi tinggi | Latar belakang *misty pale-grey* di landing page & panggung diorama 3D Kalimantan — bukan dark-mode generik |
| **Kontras Utama** | Tinta hutan pekat (`#10291a`) di atas kertas kabut (`#f6f7f4`), bukan hitam murni `#000` | Tipografi judul tajam, mudah dibaca di ruang presentasi proyektor kelas |
| **Aksen Khas** | **Electric Moss Lime** (`#c6f35c` / `#a9dd3a`) | Tag `.chip`, hotspot berdenyut, tombol aksi utama, indikator FEFO & data live |
| **Kedalaman (Depth)** | *Layered parallax*, *cut-out* pakis di depan huruf headline, *fog bank*, dan diorama 3D mengambang | Transisi organik dari pulau lumut melayang (Landing) menuju pulau Kalimantan 3D (Command Center) |
| **Permukaan (Surface)** | Kaca buram tipis (*frosted light glass* & *tinted forest glass*) + panel putih membulat (`radius: 22px`) | Kartu HUD, kartu detail posko/gudang di peta 3D, dan drawer operasional |

---

## 2. Palet Warna & CSS Variables (`:root`)

```css
:root {
  /* Core Ink (Teks & Permukaan Gelap Hutan) */
  --ink: #10291a;
  --ink2: #2c4434;
  --ink-muted: #5a6d61;

  /* Atmosphere & Paper Surfaces */
  --mist: #e7ebe8;        /* Latar utama halaman & langit berkabut */
  --stage: #dfe3e0;       /* Latar panggung sticky & diorama 3D */
  --paper: #f6f7f4;       /* Permukaan kartu & drawer operasional */
  --white: #ffffff;       /* Panel #sol & permukaan bersih */

  /* Signature Moss Lime Accents */
  --lime: #c6f35c;        /* Chip, hotspot dot, badge, CTA */
  --lime2: #a9dd3a;       /* Hover link, progress bar */
  --lime-ink: #4f8a12;    /* Teks angka positif / status aman di atas latar terang */

  /* Glassmorphism & Hairlines */
  --glass: rgba(244, 247, 243, 0.16);
  --glass-light: rgba(246, 248, 245, 0.78);
  --glass-forest: rgba(22, 46, 31, 0.68);
  --line: rgba(255, 255, 255, 0.28);
  --line-ink: rgba(16, 41, 26, 0.12);

  /* Status Logistik Bencana (BR-17 & BR-41) — Diselaraskan ke palet Mossline */
  --status-kritis: #d93829;     /* Pemenuhan < 40% / Batch hampir kedaluwarsa */
  --status-menipis: #d97706;    /* Pemenuhan 40%–79% / Stok <= ambang */
  --status-aman: #4f8a12;       /* Pemenuhan >= 80% / Stok aman */
}
```

### Aturan Pemakaian Warna
1. **Jangan gunakan `#000000` murni** untuk teks atau bayangan; selalu gunakan `--ink` (`#10291a`) atau `rgba(16, 41, 26, ...)`.
2. **Proporsi 70 / 20 / 10**:
   - **70%** Mist & Paper (`#e7ebe8`, `#f6f7f4`, `#ffffff`)
   - **20%** Forest Ink & Moss Terrain (`#10291a`, `#2c4434`, `#4a6b2f`)
   - **10%** Electric Lime (`#c6f35c`) + indikator status darurat (`#d93829` / `#d97706`) hanya untuk elemen prioritas.
3. **Status Bencana Tetap Kontras**: Warna merah (`#d93829`) dan amber (`#d97706`) hanya muncul pada titik posko kritis/menipis, peringatan FEFO, dan busur pengiriman prioritas agar langsung terbaca tanpa merusak nuansa *misty botanical*.

---

## 3. Tipografi

| Peran | Font Family | Weight | Ukuran & Tracking | Contoh Penggunaan |
| :--- | :--- | :--- | :--- | :--- |
| **Hero Display (`h1`)** | `Inter Tight` | `500` | `clamp(44px, 6vw, 104px)`, `line-height: 0.92`, `letter-spacing: -0.045em` | *"Siaga Logistik Kalimantan"* / *"Measure the Living Planet"* |
| **Section Title (`h2`)** | `Inter Tight` | `500` | `clamp(34px, 3.9vw, 58px)`, `line-height: 1.0`, `letter-spacing: -0.04em` | Judul Beat Vision, Solutions, Panel Operasional |
| **Editorial Lead** | `Inter Tight` | `400`–`500` | `clamp(20px, 1.9vw, 29px)`, `line-height: 1.16`, `letter-spacing: -0.02em` | Paragraf word-by-word & heading posko |
| **Body UI** | `Inter Tight` | `400`–`500` | `13px`–`15px`, `line-height: 1.45` | Deskripsi kartu, tabel stok, formulir donasi |
| **Technical / Mono (`.mono`)** | `JetBrains Mono` | `400`–`500` | `10px`–`11.5px`, `uppercase`, `letter-spacing: 0.12em`–`0.16em`, `tabular-nums` | `.chip`, navigasi, koordinat LAT/LON, kode batch `BCH-2026-011`, skor `87.4` |

---

## 4. Arsitektur 5 Beat Landing Page (`/`)

Landing page menggunakan panggung *pinned scroll* sepanjang **`640vh`** dengan transisi halus berbasis `requestAnimationFrame` + video frame-cache scrubbing (24 fps):

1. **Beat 1 — Hero (`0%–10%`)**: Pulau lumut melayang di langit `#dfe3e0`, headline 1 baris di belakang ujung daun pakis (*cut-out foreground mask*), HUD koordinat berbingkai siku, caption bergaris kiri lime, dan *scroll hint*.
2. **Beat 2 — Fly-In & Vision (`10%–42%`)**: Scroll mendorong kamera menembus kabut melintasi puncak pulau; dua batu lumut melayang melewati kamera (*parallax + blur*); teks visi muncul dari blur per kata di tengah penerbangan.
3. **Beat 3 — Landscape & Hotspots (`42%–68%`)**: *Fog bank* bergulir dari kiri agar teks sisi kiri bersih; paragraf akuntansi/logistik menulis masuk per kata; **4 lime hotspots** berdenyut muncul di atas lanskap dan bisa diklik untuk melihat metrik real-time.
4. **Beat 4 — Station & Telemetry (`68%–92%`)**: Heading kredibilitas di kiri, **kartu kaca transparan** (*frosted forest glass*) di tengah dengan *count-up* angka + *drawing SVG sparkline* (efek miring 3D mengikuti kursor), dan **daftar 5 fitur utama** bergaya mono di kanan.
5. **Beat 5 — Solutions Sheet (`margin-top: -30vh`)**: Panel putih membulat (`radius: 22px 22px 0 0`) meluncur naik menutup panggung dengan 3 kartu gambar miring 3D (*pointer tilt*) + 4 statistik *count-up* + tombol **Masuk ke Peta 3D Kalimantan (`/peta`)**.

---

## 5. Harmonisasi Peta Diorama 3D Kalimantan (`/peta`)

Agar perpindahan dari Landing Page ke Peta 3D Kalimantan terasa mulus tanpa "lompatan tema":

- **Langit & Panggung 3D**:
  - Background & exponential fog: `#dfe3e0` (sama persis dengan `--stage` di landing page!).
  - Meja/alas diorama: permukaan batu mineral pucat matte (`#d4dad6`) yang menerima bayangan lembut dari potongan pulau Kalimantan.
- **Pulau Kalimantan 3D**:
  - Sisi tebing potongan pulau: batuan hijau-gelap (`#17291f` → `#243b2d`).
  - Permukaan hutan hujan: gradasi lumut subur (`#2d4a26` → `#567530` → `#84a842`) yang selaras dengan foto pulau lumut di landing page.
  - Sungai Kapuas, Mahakam, Barito: biru-toska mineral pucat (`#6eb4c2` → `#b6e4ec`) memantulkan cahaya langit kabut.
  - Busur rute logistik 3D: warna `--lime` (`#a9dd3a`) untuk distribusi rutin/aman dan `#d93829` untuk pengiriman prioritas kritis.
- **UI Chrome & Marker 3D**:
  - **Top Bar & Left Icon Rail**: *frosted light glass* (`rgba(246, 248, 245, 0.78)`, `backdrop-filter: blur(18px)`, border `rgba(16, 41, 26, 0.1)`), teks `--ink`, tombol pencarian bulat berlatar `--lime` dengan ikon `--ink`.
  - **Pin Tidak Aktif**: pill *frosted paper* (`rgba(246, 248, 245, 0.9)`) dengan teks `--ink` dan titik status.
  - **Pin Aktif**: pill `--ink` (`#10291a`) dengan teks putih/lime dan cincin putih-lime di bawahnya.
  - **Kartu Detail Posko/Gudang**: kartu kaca terang `#f6f7f4/90` dengan header visual lanskap berkabut, tag `.chip` lime, dan tombol aksi `--ink` + panah lime `›`.
  - **Panel Operasional (`SigraPanels`)**: mengadopsi gaya panel putih `#f6f7f4` / `#ffffff` dari bagian `#sol` landing page, lengkap dengan tabel bergaris tipis `rgba(16, 41, 26, 0.12)` dan badge mono.

---

## 6. Komponen Kunci (Pattern Library)

- **`.chip`**: `height: 22px; padding: 0 9px; background: #c6f35c; color: #10291a; border-radius: 3px; font: 10.5px JetBrains Mono; text-transform: uppercase; letter-spacing: 0.16em;`
- **CTA Button (`MASUK PETA 3D ›`)**: Teks mono uppercase `11.5px` + kotak lime `20×20px` (`border-radius: 3px`) berisi panah `›` yang bergeser `+3px` saat hover.
- **Hotspot Dot**: Lingkaran lime `22px` berisi tanda `+` warna `--ink` dengan animasi *ping shadow* setiap `2.4s`.
- **Progress Indicator**: Garis `120×2px` di tengah bawah layar, track `rgba(16, 41, 26, 0.18)`, fill `--lime2` (`#a9dd3a`).
