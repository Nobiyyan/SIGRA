<script setup>
import { RouterLink } from 'vue-router'

defineProps({
  chip: { type: String, required: true },
  title: { type: String, required: true },
  lead: { type: String, default: '' },
})
</script>

<template>
  <div class="auth">
    <aside class="side" aria-hidden="true">
      <RouterLink to="/" class="logo">
        <svg viewBox="0 0 256 256" width="26" height="26">
          <path d="M128 12 L228.5 70 L228.5 186 L128 244 L27.5 186 L27.5 70 Z M204 79.9 L128 36 L52 79.9 L52 99.1 L168.7 166.5 L128 190 L52 146.1 L52 176.1 L128 220 L204 176.1 L204 156.9 L87.3 89.5 L128 66 L204 109.9 Z" fill="currentColor" fill-rule="evenodd" />
          <path d="M204 79.9 L128 36 L52 79.9 L52 99.1 L168.7 166.5 L128 190 L52 146.1 L52 176.1 L128 220 L204 176.1 L204 156.9 L87.3 89.5 L128 66 L204 109.9 Z" fill="#c6f35c" />
        </svg>
        <span>SIGRA</span>
      </RouterLink>

      <svg class="topo" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice">
        <g fill="none" stroke="currentColor" stroke-width="1">
          <path v-for="i in 9" :key="i"
            :d="`M${200 - i * 19},${210} C${200 - i * 19},${120 - i * 6} ${260 + i * 12},${110 - i * 8} ${260 + i * 16},${200} S${180 + i * 4},${300 + i * 9} ${200 - i * 19},${210}Z`" />
        </g>
        <circle cx="268" cy="196" r="5" fill="#c6f35c" />
      </svg>

      <div class="side-copy">
        <p class="quote">Logistik bencana yang tepat sasaran dimulai dari data yang tercatat rapi.</p>
        <pre class="mono hud">FEFO · FIRST EXPIRED, FIRST OUT
KALIMANTAN · 5 PROVINSI
SIAGA SEGERA</pre>
      </div>
    </aside>

    <main class="main">
      <RouterLink to="/" class="back mono">‹ Kembali ke beranda</RouterLink>
      <div class="card">
        <span class="chip">{{ chip }}</span>
        <h1>{{ title }}</h1>
        <p v-if="lead" class="lead">{{ lead }}</p>
        <slot />
      </div>
      <div class="foot">
        <slot name="footer" />
      </div>
    </main>
  </div>
</template>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500&family=JetBrains+Mono:wght@400;500&display=swap');

.auth {
  --ink: #10291a; --ink2: #2c4434; --muted: #5a6d61;
  --mist: #e7ebe8; --paper: #f6f7f4; --lime: #c6f35c; --lime2: #a9dd3a;
  --line: rgba(16, 41, 26, 0.12);
  min-height: 100vh; display: grid; grid-template-columns: minmax(320px, 0.9fr) 1.1fr;
  background: var(--mist); color: var(--ink);
  font-family: 'Inter Tight', system-ui, sans-serif; -webkit-font-smoothing: antialiased;
}
.mono, .chip, .back { font-family: 'JetBrains Mono', ui-monospace, monospace; text-transform: uppercase; }

/* Panel hutan */
.side {
  position: sticky; top: 0; height: 100vh; overflow: hidden; display: flex; flex-direction: column;
  justify-content: space-between; padding: clamp(24px, 3vw, 44px); color: #fff;
  background: radial-gradient(80% 60% at 20% 0%, #2c4434, transparent 70%), var(--ink);
}
.logo { position: relative; z-index: 1; display: flex; align-items: center; gap: 9px; color: #fff; font-weight: 500; font-size: 18px; letter-spacing: -0.02em; }
.topo { position: absolute; inset: 0; width: 100%; height: 100%; color: rgba(198, 243, 92, 0.16); }
.side-copy { position: relative; z-index: 1; display: grid; gap: 22px; }
.quote { margin: 0; max-width: 22ch; font-size: clamp(22px, 2.2vw, 32px); line-height: 1.12; letter-spacing: -0.025em; }
.hud { margin: 0; padding: 10px 14px; width: fit-content; font-size: 10.5px; line-height: 1.7; color: rgba(255, 255, 255, 0.7); border-left: 2px solid var(--lime2); border-top: 2px solid var(--lime2); }

/* Area form */
.main { display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 18px; padding: clamp(24px, 5vw, 64px) clamp(16px, 4vw, 48px); }
.back { align-self: flex-start; font-size: 11px; letter-spacing: 0.06em; color: var(--ink2); }
.back:hover { color: var(--lime-ink, #4f8a12); }
.card { width: 100%; max-width: 440px; padding: clamp(24px, 3.5vw, 40px); background: var(--paper); border: 1px solid var(--line); border-radius: 22px; box-shadow: 0 30px 60px -40px rgba(16, 41, 26, 0.35); }
.chip { display: inline-flex; align-items: center; height: 22px; padding: 0 9px; background: var(--lime); color: var(--ink); border-radius: 3px; font-size: 10.5px; letter-spacing: 0.16em; }
h1 { margin: 16px 0 6px; font-weight: 500; font-size: clamp(28px, 3vw, 38px); line-height: 1.04; letter-spacing: -0.035em; }
.lead { margin: 0 0 24px; color: var(--muted); font-size: 15px; line-height: 1.4; }
.foot { width: 100%; max-width: 440px; text-align: center; font-size: 14px; color: var(--ink2); }

@media (max-width: 860px) {
  .auth { grid-template-columns: 1fr; }
  .side { display: none; }
}
</style>

<style>
/* Elemen form bersama untuk halaman auth (tidak scoped agar bisa dipakai di slot). */
.auth-form { display: grid; gap: 16px; }
.auth-field { display: grid; gap: 6px; }
.auth-field label { font-size: 13px; font-weight: 500; color: #10291a; }
.auth-field .hint { font-size: 12px; color: #5a6d61; }
.auth-input { position: relative; display: flex; align-items: center; }
.auth-input input {
  width: 100%; height: 46px; padding: 0 14px; border: 1px solid rgba(16, 41, 26, 0.18); border-radius: 12px;
  background: #fff; color: #10291a; font: inherit; font-size: 15px; transition: border-color 0.2s, box-shadow 0.2s;
}
.auth-input input::placeholder { color: #9aa79f; }
.auth-input input:focus { outline: none; border-color: #4f8a12; box-shadow: 0 0 0 3px rgba(198, 243, 92, 0.55); }
.auth-input input[aria-invalid='true'] { border-color: #d93829; }
.auth-input .toggle {
  position: absolute; right: 6px; height: 34px; width: 34px; display: grid; place-items: center;
  border: 0; border-radius: 8px; background: none; color: #5a6d61; cursor: pointer;
}
.auth-input .toggle:hover { background: rgba(16, 41, 26, 0.06); color: #10291a; }
.auth-input:has(.toggle) input { padding-right: 46px; }
.auth-error { display: flex; gap: 8px; padding: 10px 12px; border-radius: 10px; background: rgba(217, 56, 41, 0.08); color: #a32418; font-size: 13.5px; line-height: 1.35; border: 1px solid rgba(217, 56, 41, 0.25); }
.auth-submit {
  display: inline-flex; align-items: center; justify-content: center; gap: 12px; height: 48px; margin-top: 4px;
  border: 0; border-radius: 12px; background: #10291a; color: #fff; cursor: pointer;
  font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase;
  transition: background 0.2s;
}
.auth-submit:hover:not(:disabled) { background: #2c4434; }
.auth-submit:disabled { opacity: 0.65; cursor: progress; }
.auth-submit .box { width: 20px; height: 20px; display: grid; place-items: center; border-radius: 3px; background: #c6f35c; color: #10291a; font-size: 15px; line-height: 1; }
.auth-submit:focus-visible, .auth-input .toggle:focus-visible { outline: 2px solid #4f8a12; outline-offset: 3px; }
.auth-link { color: #10291a; font-weight: 500; text-decoration: underline; text-underline-offset: 4px; text-decoration-color: #a9dd3a; text-decoration-thickness: 2px; }
.auth-demo { margin-top: 20px; padding-top: 16px; border-top: 1px dashed rgba(16, 41, 26, 0.18); font-size: 12.5px; color: #5a6d61; line-height: 1.5; }
.auth-demo code { font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 11.5px; color: #10291a; background: rgba(198, 243, 92, 0.35); padding: 1px 5px; border-radius: 4px; }
</style>
