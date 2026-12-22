# Brag Plan: SIGRA (Siaga Segera)

## What is this app?
SIGRA (*Siaga Segera*) is an Indonesian disaster-relief logistics platform that tracks warehouse stock by expiry batch, ranks critical refugee posts by a 0–100 priority score, and lets public donors track aid in real time on an interactive 2D/3D map.

## The angle
Disaster aid fails when stock sits in spreadsheets while critical posts run dry. SIGRA replaces scattered chats and files with one live operational pipeline—from earliest-expiry batch allocation to priority-ranked dispatch and public donation tracking.

## Hook (first 2–3 seconds)
A bold, calm typographic statement on SIGRA's misty grey canvas: **"Logistik bencana, tepat sasaran."** with a crisp electric-lime highlight sweeping beneath *"tepat sasaran."*—setting an earnest, high-craft humanitarian-tech tone immediately.

## Key moments (the middle)
- **Live Archipelago Map Reveal:** The real Kalimantan GeoJSON island rises with 5 connected logistics corridors and 6 warehouse/post nodes, spotlighting `Posko Samarinda · Skor 87.4 · Kritis`.
- **Smart Expiry Batch Allocation (FEFO in action):** A 600-dus mineral water dispatch counts up as `BCH-011` (9 hari) and `BCH-014` (41 hari) auto-fill while `BCH-019` (118 hari) stays untouched.
- **Priority Command & Live Donation Tracking:** Deep forest control panel (`84% tersalur` + ranked critical posts) paired with a live simulated lookup of `DON-2026-001` resolving all 5 stages to `Diterima Posko` (using fictional stand-in donor `"Donatur Publik"`).

## Outro / punchline
Deep forest `#10291a` closing slate with the SIGRA Hexa-Route emblem, **"Siaga Segera · Logistik Bencana Indonesia"**, and a crisp closing badge: **"Peta 3D · Prioritas Wilayah · Transparan"**.

## User flow worth showing
1. **Monitor:** Spot critical refugee post (`Posko Samarinda · Skor 87.4`) on the connected logistics map.
2. **Allocate:** Automatically pull 600 dus from the earliest-expiring warehouse batches (`BCH-011`, `BCH-014`).
3. **Verify & Track:** Rank priority dispatch and publicly track `DON-2026-001` from submission through `Diterima Posko`.

## Tone
- Preset: `polished`
- Creative direction: Crisp humanitarian-tech product launch film
- Interpretation: Confident pacing, generous reading holds, zero gimmicks, tactile micro-interactions, and clean beat-locked cuts.

## Format: landscape — 1920×1080 (30fps)
## Duration: 20.0s (600 frames)

## Visual identity (from the project)
- Background: `#e7ebe8` (mist), `#f6f7f4` (paper), `#10291a` (deep forest)
- Accent: `#c6f35c` (lime), `#a9dd3a` (lime2), `#d93829` (critical), `#b45309` (warning)
- Text: `#10291a` (ink), `#2c4434` (ink2), `#4b5d52` (muted)
- Display font: `Inter Tight` (with crisp local sans fallback `Segoe UI Variable Display`, `Segoe UI`)
- Body / Mono font: `Inter Tight` / `JetBrains Mono` (with `Cascadia Mono`, `Consolas` fallback)
- Strongest visual element: Real `KALIMANTAN_HOLES` GeoJSON extruded island with connected logistics routes + SIGRA Hexa-Route emblem + dark priority command panel.

## Share copy (draft)
SIGRA (Siaga Segera): koordinasi stok per batch kedaluwarsa, pengiriman berdasarkan skor prioritas wilayah, dan pelacakan donasi bencana secara transparan dalam satu platform.

## Audio direction
- Role: Steady, clean corporate-cinematic music bed with restrained, motion-matched UI & impact SFX.
- Music: `happy-beats-business-moves-vol-12-by-ende-dot-app.mp3` (109.96 BPM)
- Music treatment: Starts at 0.0s at volume `0.32`, gentle 0.4s fade-in, smooth 1.4s fade-out ending cleanly at 20.0s.
- Music cue guidance: Bundled preset `happy-beats-business-moves-vol-12-by-ende-dot-app.music-cues.md` (109.96 BPM).
  - Strong cue targets: `8.74s` (Scene 2 → Scene 3 cut), `13.11s` (Scene 3 → Scene 4 cut), `17.47s` (Scene 4 → Scene 5 logo landing).
  - Beat-grid windows: `4.39s / 4.91s / 5.34s` (map pins), `9.29s / 9.83s / 10.37s` (3 batch cards), `14.73s` (simulated Track button click), `18.56s` (outro badge).
- Audio-reactive treatment: Subtle bass-driven breathing on the Scene 5 logo halo & Scene 2 route pulse brightness (computed from music envelope; no waveform/EQ bars).
- SFX posture: Minimal, polished, low/medium HF risk only (`impactSoft_medium_001.ogg`, `card-slide-1.ogg`, `click_003.ogg`, `impactBell_heavy_000.ogg`).
- Audio-coupled moments: Map pin pop-ins, batch card slides, simulated donation code typing & click, final logo resonant bell.
- Restraint rule: Never harsh, spiky, or overlapping on the same track; SFX stay softly mixed under the music bed.

## Storyboard

### Scene 1 — Hook — 3.27s (0.00s – 3.27s)
Mist `#e7ebe8` canvas. Top-left SIGRA mark + `SIAGA SEGERA · INDONESIA` chip (`0.15s`). Huge display headline rises smoothly: **"Logistik bencana, tepat sasaran."** (`0.56s`, lime sweep under *"tepat sasaran."*). Concise subtitle fades in (`1.10s`): *"Stok gudang, prioritas wilayah, dan donasi bencana dalam satu platform."* Clean reading hold through `3.05s`.
Sequential/interaction: Highlight sweep + staggered headline lines.
Audio intent: Clean musical intro + soft drop accent on headline land.
Audio-coupled idea: Soft drop (`impactSoft_medium_001.ogg`) at `0.56s` beat.
Transition mood: Clean fade-slide → Scene 2 at `3.27s`.

### Scene 2 — Live Map Reveal — 5.47s (3.27s – 8.74s)
Split layout showcasing the actual SIGRA Kalimantan logistics map (`KALIMANTAN_HOLES` extruded island + 5 connected red/lime corridors + 6 warehouse/post pins). Left column: `PETA LOGISTIK 3D` chip, **"Pantau gudang & posko dari atas."**, and 3 compact status indicators (`Gudang Induk`, `Posko Kritis`, `Stok Menipis`). Right column: island enters (`3.40s`), routes draw smoothly (`3.90s`), pins pop on beat grid (`4.39s, 4.91s, 5.34s`), and interactive card **`Posko Samarinda · Skor 87.4 · Kritis`** opens at `6.00s` and holds settled (also serves as our strongest poster frame around `6.60s`).
Sequential/interaction: Sequential route draw + pin pop-ins + tooltip reveal.
Audio intent: Crisp placement clicks as network nodes lock in.
Audio-coupled idea: Beat-grid pin clicks (`click_003.ogg`) + soft reveal on tooltip (`6.00s`).
Transition mood: Clean cut on strong cue `8.74s` → Scene 3.

### Scene 3 — Smart Expiry Allocation — 4.37s (8.74s – 13.11s)
Paper `#f6f7f4` working-app view of SIGRA's expiry-first allocation. Left: `PRIORITAS KEDALUWARSA` chip, **"Yang cepat kedaluwarsa, keluar duluan."**, and live counter **0 → 600 dus air mineral**. Right: 3 real batch cards slide in on consecutive beats (`9.29s, 9.83s, 10.37s`): `BCH-011` (9 hari, `250/250`, `DIPILIH`), `BCH-014` (41 hari, `350/400`, `DIPILIH`), `BCH-019` (118 hari, `0/500`, `Masih lama` dimmed). Settles cleanly through `12.90s`.
Sequential/interaction: Sequential 3-card arrival + animated progress bars + counter roll-up.
Audio intent: Tactile card-slide accents synced to beat grid.
Audio-coupled idea: `card-slide-1.ogg` on batch cards at `9.29s, 9.83s, 10.37s`.
Transition mood: Dramatic dark wipe on strong cue `13.11s` → Scene 4.

### Scene 4 — Priority Control & Public Donation Tracking — 4.36s (13.11s – 17.47s)
Deep forest `#10291a` command view pairing two live SIGRA panels. Left: **Prioritas Wilayah** with **`84% tersalur`** sparkline card and 4 animated priority bars (`Posko Samarinda 87.4`, `Posko Sebangau 81.2`, `Posko Sintang 52.6`, `Posko Pontianak 31.9`). Right: **Lacak Donasi Publik** interactive mockup—simulated typing `DON-2026-001` (`13.6s–14.4s`), simulated cursor click on `Lacak` (`14.73s` beat), revealing **`200 kg Beras Medium · Donatur Publik · Posko GOR Segiri`** with all 5 stages illuminated to **`Diterima Posko`**. Holds cleanly settled until `17.30s`.
Sequential/interaction: Simulated typing + cursor click + 5-stage tracker illumination.
Audio intent: Soft key clicks + crisp confirmation tap.
Audio-coupled idea: `click_003.ogg` at `14.73s` click + subtle confirmation accent.
Transition mood: Clean dissolve on strong cue `17.47s` → Scene 5.

### Scene 5 — Brand Payoff & Outro — 2.53s (17.47s – 20.00s)
Full-bleed deep forest `#10291a` closing frame with subtle lime ambient halo. On strong cue `17.47s`, the crisp **SIGRA Hexa-Route Emblem** + **`SIGRA`** display lockup lands center. At `18.02s`, subtitle **"Siaga Segera · Logistik Bencana Indonesia"** rises smoothly. At `18.56s` (strong cue), pill badge **"Peta 3D · Prioritas Wilayah · Transparan"** settles and holds cleanly until `20.00s`.
Sequential/interaction: Emblem lock + staggered tagline + CTA pill.
Audio intent: Resonant bell payoff (`impactBell_heavy_000.ogg`) at `17.47s` as music fades smoothly out.
Audio-coupled idea: Beat-locked logo landing on `17.47s`.

**Music mood for this video:** `polished` (`happy-beats-business-moves-vol-12-by-ende-dot-app.mp3`)
**Audio summary:** A steady 110 BPM clean instrumental bed supports beat-locked transitions at 8.74s, 13.11s, and 17.47s, accented sparingly by soft low-HF UI clicks, card slides, and a single resonant bell on the closing SIGRA mark.
