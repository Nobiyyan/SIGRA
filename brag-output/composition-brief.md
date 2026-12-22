# Hyperframes Composition Brief: SIGRA (Siaga Segera)

## Objective
Create a 20.0-second, 1920×1080 (30fps) polished launch video for **SIGRA (Siaga Segera)** showcasing its real Indonesian disaster-relief logistics map, earliest-expiry batch allocation, priority-scored dispatch, and public donation tracking.

## Output
- Composition directory: `brag-output/composition/`
- Rendered video: `brag-output/brag.mp4`
- Poster image: `brag-output/brag.jpg` (baked as frame 0)
- Share copy: `brag-output/share-copy.txt`
- Format: landscape — 1920×1080 @ 30fps
- Duration: 20.0 seconds (600 frames)

## Source Material
- Project root: `c:\Users\Azka\Documents\Azka\Kampus\Semester 3\Basis Data\Sigra`
- Primary files read: `frontend/index.html`, `frontend/src/pages/LandingPage.vue`, `frontend/src/components/SigraLogo.vue`, `frontend/src/data/kalimantanGeo.js`, `frontend/src/pages/GudangPage.vue`, `frontend/src/pages/PoskoPage.vue`, `frontend/src/pages/admin/PersetujuanPage.vue`
- Product name: **SIGRA (Siaga Segera)**
- Tagline / strongest claim: *"Logistik bencana, tepat sasaran."*
- Key UI or visual moments to recreate:
  1. Real Kalimantan GeoJSON extruded archipelago map (`KALIMANTAN_HOLES`) with 6 connected hubs, 5 red/lime logistics corridors, and `Posko Samarinda · Skor 87.4 · Kritis` pin card.
  2. Real expiry-first batch allocator (`600 dus air mineral` allocated across `BCH-011` and `BCH-014`, skipping `BCH-019`).
  3. Real dark Priority Wilayah control panel (`84% tersalur` + 4 ranked posko bars) + Public Donation Tracker (`DON-2026-001` → `Diterima Posko`, using placeholder `"Donatur Publik"` — no personal names/emails).
- Copy that must appear verbatim:
  - `Logistik bencana, tepat sasaran.`
  - `Yang cepat kedaluwarsa, keluar duluan.`
  - `Yang paling butuh, dikirim lebih dulu.`
  - `SIGRA` / `Siaga Segera`

## Creative Direction
- Tone preset: `polished`
- Creative direction: Crisp humanitarian-tech product launch film
- Look: Editorial moss-and-mist daylight (`#e7ebe8` / `#f6f7f4`) transitioning into authoritative deep-forest command (`#10291a`) with surgical electric-lime (`#c6f35c`) highlights.
- Avoid: Generic SaaS buzzwords, abstract blobs/waveforms, real personal names or emails from the database.

## Visual Identity
- Background: `#e7ebe8` (mist), `#f6f7f4` (paper), `#10291a` (forest dark)
- Text: `#10291a` (primary), `#2c4434` (secondary), `#4b5d52` (muted)
- Accent: `#c6f35c` (lime), `#a9dd3a` (lime2), `#d93829` (critical), `#b45309` (warning)
- Brand Mark: SIGRA Hexa-Route SVG (`frontend/src/components/SigraLogo.vue`)
- Typography: `Inter Tight` + `JetBrains Mono` (with clean local fallbacks)

## Storyboard & Beat Locks (109.96 BPM — vol-12)
1. **Scene 1 — Hook (`0.00s – 3.27s`)**: Headline slam at `0.56s` (`// beat-grid`), reading hold until `3.05s`.
2. **Scene 2 — Live Map Reveal (`3.27s – 8.74s`)**: Extruded Kalimantan map + 5 corridors + pins popping at `4.39s, 4.91s, 5.34s` (`// beat-grid`) + Samarinda critical tooltip at `6.00s`.
3. **Scene 3 — Expiry Allocation (`8.74s – 13.11s`)**: Cut on `8.74s` (`// beat-locked: 8.74s`), 3 batch cards sliding at `9.29s, 9.83s, 10.37s` (`// beat-grid`), 600 dus counter.
4. **Scene 4 — Priority Control & Donation Track (`13.11s – 17.47s`)**: Cut on `13.11s` (`// beat-locked: 13.11s`), priority bars + live typing `DON-2026-001` + click at `14.73s` (`// beat-grid`).
5. **Scene 5 — Brand Payoff (`17.47s – 20.00s`)**: Cut & emblem land on `17.47s` (`// beat-locked: 17.47s`), tagline at `18.02s`, badge at `18.56s` (`// beat-locked: 18.56s`).

## Audio Mix
- Music: `assets/music/happy-beats-business-moves-vol-12-by-ende-dot-app.mp3` (volume `0.32`, 0.4s fade-in, 1.4s fade-out at 18.6s–20.0s).
- SFX (copied locally into `assets/sfx/`):
  - `assets/sfx/impact/impactSoft_medium_001.ogg` at `0.52s`, `3.27s`, `8.72s`, `13.09s` (vol `0.55–0.65`)
  - `assets/sfx/interface/click_003.ogg` at `4.39s`, `4.91s`, `5.34s`, `6.00s`, `14.73s` (vol `0.50–0.65`)
  - `assets/sfx/casino/card-slide-1.ogg` at `9.27s`, `9.81s`, `10.35s` (vol `0.50`)
  - `assets/sfx/impact/impactBell_heavy_000.ogg` at `17.45s` (vol `0.72`, final SIGRA emblem landing)

## Rendering Strategy
Since the `hyperframes` CLI package is not pre-installed in this offline environment, render the deterministic pure-function-of-time HTML/CSS/SVG composition (`brag-output/composition/index.html`) directly via local **Playwright + Chrome** at 1920×1080 @ 30fps (600 frames), verify key scene & transition stills visually, encode & mix audio cleanly with **FFmpeg 9.1**, extract the best settled frame to `brag.jpg`, and bake `brag.jpg` onto frame 0 of `brag.mp4`.
