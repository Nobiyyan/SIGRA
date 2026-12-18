<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, ArrowRight, KeyRound, Lock, ShieldCheck, Tent, Warehouse } from 'lucide-vue-next'
import { fetchDemoAccountsApi } from '../api/authApi.js'
import { extractApiError } from '../api/httpClient.js'
import { useAuthStore } from '../stores/authStore.js'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const email = ref(route.query.role === 'posko' ? 'posko@sigra.id' : 'gudang@sigra.id')
const password = ref('password')
const loading = ref(false)
const errorMsg = ref('')
const accounts = ref([])
const activeRoleTab = ref(route.query.role === 'posko' ? 'petugas_posko' : 'petugas_gudang')

const filteredAccounts = computed(() =>
  accounts.value.filter((a) => a.peran === activeRoleTab.value)
)

onMounted(async () => {
  try {
    accounts.value = await fetchDemoAccountsApi()
  } catch {
    accounts.value = []
  }
})

async function handleLogin() {
  errorMsg.value = ''
  loading.value = true
  try {
    const u = await auth.login(email.value, password.value)
    const redirect = route.query.redirect ? String(route.query.redirect) : auth.defaultHomeForUser(u)
    router.push(redirect)
  } catch (err) {
    errorMsg.value = extractApiError(err, 'Gagal login')
  } finally {
    loading.value = false
  }
}

async function handleQuickLogin(acc) {
  errorMsg.value = ''
  loading.value = true
  try {
    const u = await auth.demoLogin(acc.id_akun)
    router.push(auth.defaultHomeForUser(u))
  } catch (err) {
    errorMsg.value = extractApiError(err, 'Gagal masuk dengan akun demo')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-[#e7ebe8] text-[#10291a] flex flex-col">
    <!-- Top Bar -->
    <header class="px-6 py-5 flex items-center justify-between max-w-6xl w-full mx-auto">
      <button
        type="button"
        @click="router.push('/')"
        class="inline-flex items-center gap-2.5 group focus:outline-none"
      >
        <svg viewBox="0 0 32 32" width="26" height="26" class="text-[#10291a]">
          <path d="M16 2l12 7v14l-12 7-12-7V9z" fill="currentColor" />
          <path d="M16 8c-4 4-5 9-1 16 1-5 4-9 8-11-3 0-5 1-7 3 0-3 0-5 0-8z" fill="#c6f35c" />
        </svg>
        <span class="font-display text-xl font-semibold tracking-tight">SIGRA</span>
      </button>

      <div class="flex items-center gap-3">
        <button
          type="button"
          @click="router.push('/peta')"
          class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full moss-glass text-xs font-mono-num uppercase tracking-wider text-[#2c4434] hover:text-[#10291a]"
        >
          <ArrowLeft class="w-3.5 h-3.5" />
          Kembali ke Peta
        </button>
      </div>
    </header>

    <!-- Main Two-Column Auth & Actor Picker -->
    <main class="flex-1 flex items-center justify-center px-6 pb-12 pt-2">
      <div class="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <!-- Left: Standard Credential Login -->
        <section class="lg:col-span-5 rounded-[22px] bg-white border border-[#10291a]/12 p-7 shadow-[0_24px_60px_rgba(16,41,26,0.08)] flex flex-col justify-between">
          <div>
            <span class="chip">Autentikasi RBAC · BR-01 &amp; BR-02</span>
            <h1 class="font-display text-3xl font-medium tracking-[-0.03em] text-[#10291a] mt-4 leading-tight">
              Masuk Portal Operasional SIGRA
            </h1>
            <p class="text-sm text-[#2c4434]/80 mt-2 leading-relaxed">
              Setiap petugas terikat ketat ke tepat satu gudang atau satu posko. Data lintas lokasi
              diisolasi di server melalui token JWT.
            </p>

            <form class="mt-6 space-y-4" @submit.prevent="handleLogin">
              <div>
                <label class="block text-[11px] font-mono-num uppercase tracking-wider text-[#2c4434]/75 mb-1.5">
                  Email Akun
                </label>
                <input
                  v-model="email"
                  type="email"
                  required
                  placeholder="gudang@sigra.id / posko@sigra.id"
                  class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 text-sm text-[#10291a] focus:outline-none focus:border-[#10291a]"
                />
              </div>

              <div>
                <label class="block text-[11px] font-mono-num uppercase tracking-wider text-[#2c4434]/75 mb-1.5">
                  Password
                </label>
                <div class="relative">
                  <Lock class="w-4 h-4 text-[#2c4434]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    v-model="password"
                    type="password"
                    required
                    placeholder="••••••••"
                    class="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 text-sm text-[#10291a] focus:outline-none focus:border-[#10291a]"
                  />
                </div>
                <p class="text-[11px] text-[#2c4434]/65 mt-1.5">
                  Akun utama: <code class="font-mono-num bg-[#e7ebe8] px-1.5 py-0.5 rounded">gudang@sigra.id</code> / <code class="font-mono-num bg-[#e7ebe8] px-1.5 py-0.5 rounded">posko@sigra.id</code> · Password: <code class="font-mono-num bg-[#e7ebe8] px-1.5 py-0.5 rounded">password</code>
                </p>
              </div>

              <div
                v-if="errorMsg"
                class="rounded-xl bg-[#d93829]/10 border border-[#d93829]/30 px-3.5 py-2.5 text-xs text-[#d93829] font-medium"
              >
                {{ errorMsg }}
              </div>

              <button
                type="submit"
                :disabled="loading"
                class="w-full py-3 rounded-lg bg-[#10291a] hover:bg-[#2c4434] disabled:opacity-50 text-white font-mono-num uppercase tracking-[0.14em] text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors"
              >
                <KeyRound class="w-4 h-4 text-[#c6f35c]" />
                <span>{{ loading ? 'Memverifikasi...' : 'Masuk dengan Email' }}</span>
                <ArrowRight class="w-4 h-4 text-[#c6f35c]" />
              </button>
            </form>
          </div>

          <div class="mt-6 pt-4 border-t border-[#10291a]/10 flex items-center gap-2 text-[11px] text-[#2c4434]/70">
            <ShieldCheck class="w-4 h-4 text-[#4f8a12] shrink-0" />
            <span>Semua mutasi stok, distribusi, disposal &amp; konfirmasi otomatis dicatat ke <strong class="text-[#10291a]">audit_log</strong>.</span>
          </div>
        </section>

        <!-- Right: 1-Click Demo Account Selector by Role (Petugas Gudang / Petugas Posko) -->
        <section class="lg:col-span-7 rounded-[22px] moss-glass-strong p-6 flex flex-col">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#10291a]/10">
            <div>
              <span class="font-mono-num text-[10.5px] uppercase tracking-[0.14em] text-[#4f8a12] font-semibold">
                Uji Isolasi Data Per Lokasi
              </span>
              <h2 class="font-display text-lg font-semibold text-[#10291a] mt-0.5">
                Pilih Akun Aktif dari Database 3NF
              </h2>
            </div>

            <div class="inline-flex p-1 rounded-lg bg-[#e7ebe8] border border-[#10291a]/10 text-[11px] font-mono-num uppercase tracking-wider">
              <button
                type="button"
                @click="activeRoleTab = 'petugas_gudang'"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors"
                :class="activeRoleTab === 'petugas_gudang' ? 'bg-[#10291a] text-[#c6f35c] font-semibold' : 'text-[#2c4434]'"
              >
                <Warehouse class="w-3.5 h-3.5" />
                Petugas Gudang
              </button>
              <button
                type="button"
                @click="activeRoleTab = 'petugas_posko'"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors"
                :class="activeRoleTab === 'petugas_posko' ? 'bg-[#10291a] text-[#c6f35c] font-semibold' : 'text-[#2c4434]'"
              >
                <Tent class="w-3.5 h-3.5" />
                Petugas Posko
              </button>
            </div>
          </div>

          <div class="mt-4 flex-1 overflow-y-auto moss-scroll max-h-[380px] pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              v-for="acc in filteredAccounts"
              :key="acc.id_akun"
              type="button"
              :disabled="loading"
              @click="handleQuickLogin(acc)"
              class="text-left p-3.5 rounded-xl bg-white hover:bg-[#10291a] hover:text-white border border-[#10291a]/10 transition-all group"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="font-mono-num text-[10.5px] font-semibold px-2 py-0.5 rounded bg-[#c6f35c] text-[#10291a]">
                  {{ acc.id_gudang || acc.id_posko }}
                </span>
                <span class="font-mono-num text-[10px] opacity-60">{{ acc.id_akun }}</span>
              </div>
              <div class="font-semibold text-sm mt-2 leading-snug">
                {{ acc.nama_gudang || acc.nama_posko }}
              </div>
              <div class="text-xs opacity-70 mt-0.5">
                {{ acc.nama_lengkap }} · {{ acc.email }}
              </div>
            </button>
          </div>

          <div
            v-if="filteredAccounts.length === 0"
            class="py-12 text-center text-xs text-[#2c4434]/70"
          >
            Memuat daftar akun dari backend (`http://localhost:3000/api/auth/accounts`)...
          </div>
        </section>
      </div>
    </main>
  </div>
</template>
