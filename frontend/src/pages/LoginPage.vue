<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  ArrowRight,
  Heart,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Tent,
  User,
  UserPlus,
  Warehouse,
} from 'lucide-vue-next'
import { fetchDemoAccountsApi } from '../api/authApi.js'
import { extractApiError } from '../api/httpClient.js'
import { useAuthStore } from '../stores/authStore.js'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const authMode = ref(route.query.mode === 'register' ? 'register' : 'login')
const email = ref(route.query.role === 'posko' ? 'posko@sigra.id' : 'gudang@sigra.id')
const password = ref('password')

// Register form (Warga / Donatur)
const regForm = ref({
  nama_lengkap: '',
  email: '',
  no_telepon: '',
  password: '',
  confirm_password: '',
})

const loading = ref(false)
const errorMsg = ref('')
const accounts = ref([])
const activeRoleTab = ref(
  route.query.role === 'posko'
    ? 'petugas_posko'
    : route.query.role === 'warga'
      ? 'warga_donatur'
      : route.query.role === 'admin'
        ? 'admin'
        : 'petugas_gudang'
)

watch(
  () => route.query.mode,
  (m) => {
    authMode.value = m === 'register' ? 'register' : 'login'
    errorMsg.value = ''
  }
)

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

function resolvePostAuthDestination(u) {
  return auth.defaultHomeForUser(u)
}

async function handleLogin() {
  errorMsg.value = ''
  loading.value = true
  try {
    const u = await auth.login(email.value, password.value)
    router.push(resolvePostAuthDestination(u))
  } catch (err) {
    errorMsg.value = extractApiError(err, 'Gagal login')
  } finally {
    loading.value = false
  }
}

async function handleRegister() {
  errorMsg.value = ''
  if (regForm.value.password.length < 6) {
    errorMsg.value = 'Password minimal 6 karakter.'
    return
  }
  if (regForm.value.password !== regForm.value.confirm_password) {
    errorMsg.value = 'Konfirmasi password tidak cocok.'
    return
  }
  loading.value = true
  try {
    const u = await auth.registerWarga({
      nama_lengkap: regForm.value.nama_lengkap,
      email: regForm.value.email,
      no_telepon: regForm.value.no_telepon,
      password: regForm.value.password,
    })
    router.push(resolvePostAuthDestination(u))
  } catch (err) {
    errorMsg.value = extractApiError(err, 'Gagal mendaftarkan akun warga/donatur')
  } finally {
    loading.value = false
  }
}

async function handleQuickLogin(acc) {
  errorMsg.value = ''
  loading.value = true
  try {
    const u = await auth.demoLogin(acc.id_akun)
    router.push(resolvePostAuthDestination(u))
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

      <div class="flex items-center gap-2.5">
        <button
          type="button"
          @click="router.push('/peta')"
          class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full moss-glass text-xs font-mono-num uppercase tracking-wider text-[#2c4434] hover:text-[#10291a]"
        >
          <ArrowLeft class="w-3.5 h-3.5" />
          Peta 3D Publik
        </button>
      </div>
    </header>

    <!-- Main Two-Column Auth & Actor Picker -->
    <main class="flex-1 flex items-center justify-center px-6 pb-12 pt-2">
      <div class="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <!-- Left: Login & Register Warga/Donatur -->
        <section class="lg:col-span-5 rounded-[22px] bg-white border border-[#10291a]/12 p-7 shadow-[0_24px_60px_rgba(16,41,26,0.08)] flex flex-col justify-between">
          <div>
            <!-- Mode Tabs -->
            <div class="grid grid-cols-2 p-1 rounded-xl bg-[#e7ebe8] border border-[#10291a]/10 text-xs font-mono-num uppercase tracking-wider">
              <button
                type="button"
                @click="authMode = 'login'; errorMsg = ''"
                class="py-2 rounded-lg transition-colors font-semibold"
                :class="authMode === 'login' ? 'bg-[#10291a] text-[#c6f35c]' : 'text-[#2c4434] hover:text-[#10291a]'"
              >
                Masuk
              </button>
              <button
                type="button"
                @click="authMode = 'register'; errorMsg = ''"
                class="py-2 rounded-lg transition-colors font-semibold"
                :class="authMode === 'register' ? 'bg-[#10291a] text-[#c6f35c]' : 'text-[#2c4434] hover:text-[#10291a]'"
              >
                Daftar Warga
              </button>
            </div>

            <!-- LOGIN FORM -->
            <template v-if="authMode === 'login'">
              <div class="mt-5">
                <span class="chip">Masuk Akun SIGRA</span>
                <h1 class="font-display text-2xl sm:text-3xl font-medium tracking-[-0.03em] text-[#10291a] mt-3 leading-tight">
                  Selamat Datang Kembali
                </h1>
                <p class="text-xs sm:text-sm text-[#2c4434]/80 mt-2 leading-relaxed">
                  Masuk sebagai <strong>Warga / Donatur</strong> untuk menyalurkan bantuan, atau sebagai
                  <strong>Petugas Gudang / Posko / Koordinator</strong> untuk mengelola pengiriman.
                </p>
              </div>

              <form class="mt-5 space-y-4" @submit.prevent="handleLogin">
                <div>
                  <label class="block text-[11px] font-mono-num uppercase tracking-wider text-[#2c4434]/75 mb-1.5">
                    Email Akun
                  </label>
                  <div class="relative">
                    <Mail class="w-4 h-4 text-[#2c4434]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      v-model="email"
                      type="email"
                      required
                      placeholder="gudang@sigra.id / posko@sigra.id"
                      class="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 text-sm text-[#10291a] focus:outline-none focus:border-[#10291a]"
                    />
                  </div>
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
                    Akun utama: <code class="font-mono-num bg-[#e7ebe8] px-1.5 py-0.5 rounded">gudang@sigra.id</code> /
                    <code class="font-mono-num bg-[#e7ebe8] px-1.5 py-0.5 rounded">posko@sigra.id</code> · Password:
                    <code class="font-mono-num bg-[#e7ebe8] px-1.5 py-0.5 rounded">password</code>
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
            </template>

            <!-- REGISTER WARGA / DONATUR FORM -->
            <template v-else>
              <div class="mt-5">
                <span class="chip">Registrasi Warga / Donatur</span>
                <h1 class="font-display text-2xl sm:text-3xl font-medium tracking-[-0.03em] text-[#10291a] mt-3 leading-tight">
                  Daftar Akun Donatur
                </h1>
                <p class="text-xs sm:text-sm text-[#2c4434]/80 mt-2 leading-relaxed">
                  Buat akun warga/donatur untuk mengajukan donasi barang bencana dan melacak status penyaluran
                  hingga diterima di posko.
                </p>
              </div>

              <form class="mt-5 space-y-3.5" @submit.prevent="handleRegister">
                <div>
                  <label class="block text-[11px] font-mono-num uppercase tracking-wider text-[#2c4434]/75 mb-1">
                    Nama Lengkap
                  </label>
                  <div class="relative">
                    <User class="w-4 h-4 text-[#2c4434]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      v-model="regForm.nama_lengkap"
                      type="text"
                      required
                      minlength="2"
                      placeholder="Mis. Andi Pratama"
                      class="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 text-sm text-[#10291a] focus:outline-none focus:border-[#10291a]"
                    />
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-[11px] font-mono-num uppercase tracking-wider text-[#2c4434]/75 mb-1">
                      Email
                    </label>
                    <div class="relative">
                      <Mail class="w-4 h-4 text-[#2c4434]/45 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        v-model="regForm.email"
                        type="email"
                        required
                        placeholder="nama@email.com"
                        class="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 text-sm text-[#10291a] focus:outline-none focus:border-[#10291a]"
                      />
                    </div>
                  </div>

                  <div>
                    <label class="block text-[11px] font-mono-num uppercase tracking-wider text-[#2c4434]/75 mb-1">
                      No. Telepon (Opsional)
                    </label>
                    <div class="relative">
                      <Phone class="w-4 h-4 text-[#2c4434]/45 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        v-model="regForm.no_telepon"
                        type="tel"
                        placeholder="0812xxxxxxxx"
                        class="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 text-sm text-[#10291a] focus:outline-none focus:border-[#10291a]"
                      />
                    </div>
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-[11px] font-mono-num uppercase tracking-wider text-[#2c4434]/75 mb-1">
                      Password
                    </label>
                    <input
                      v-model="regForm.password"
                      type="password"
                      required
                      minlength="6"
                      placeholder="Min. 6 karakter"
                      class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 text-sm text-[#10291a] focus:outline-none focus:border-[#10291a]"
                    />
                  </div>
                  <div>
                    <label class="block text-[11px] font-mono-num uppercase tracking-wider text-[#2c4434]/75 mb-1">
                      Ulangi Password
                    </label>
                    <input
                      v-model="regForm.confirm_password"
                      type="password"
                      required
                      minlength="6"
                      placeholder="Ulangi password"
                      class="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f4] border border-[#10291a]/15 text-sm text-[#10291a] focus:outline-none focus:border-[#10291a]"
                    />
                  </div>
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
                  <UserPlus class="w-4 h-4 text-[#c6f35c]" />
                  <span>{{ loading ? 'Mendaftarkan...' : 'Daftar & Masuk sebagai Donatur' }}</span>
                </button>
              </form>
            </template>
          </div>

          <div class="mt-6 pt-4 border-t border-[#10291a]/10 flex items-center gap-2 text-[11px] text-[#2c4434]/70">
            <ShieldCheck class="w-4 h-4 text-[#4f8a12] shrink-0" />
            <span>Melihat peta 3D &amp; transparansi gratis tanpa login. Login diperlukan untuk berdonasi atau mengelola stok.</span>
          </div>
        </section>

        <!-- Right: 1-Click Demo Account Selector by Role -->
        <section class="lg:col-span-7 rounded-[22px] moss-glass-strong p-6 flex flex-col">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#10291a]/10">
            <div>
              <span class="font-mono-num text-[10.5px] uppercase tracking-[0.14em] text-[#4f8a12] font-semibold">
                Coba Masuk Cepat
              </span>
              <h2 class="font-display text-lg font-semibold text-[#10291a] mt-0.5">
                Pilih Akun Demo (Petugas / Warga)
              </h2>
            </div>

            <div class="inline-flex flex-wrap p-1 rounded-lg bg-[#e7ebe8] border border-[#10291a]/10 text-[11px] font-mono-num uppercase tracking-wider">
              <button
                type="button"
                @click="activeRoleTab = 'admin'"
                class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-colors"
                :class="activeRoleTab === 'admin' ? 'bg-[#10291a] text-[#c6f35c] font-semibold' : 'text-[#2c4434]'"
              >
                <ShieldCheck class="w-3.5 h-3.5" />
                Admin
              </button>
              <button
                type="button"
                @click="activeRoleTab = 'petugas_gudang'"
                class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-colors"
                :class="activeRoleTab === 'petugas_gudang' ? 'bg-[#10291a] text-[#c6f35c] font-semibold' : 'text-[#2c4434]'"
              >
                <Warehouse class="w-3.5 h-3.5" />
                Gudang
              </button>
              <button
                type="button"
                @click="activeRoleTab = 'petugas_posko'"
                class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-colors"
                :class="activeRoleTab === 'petugas_posko' ? 'bg-[#10291a] text-[#c6f35c] font-semibold' : 'text-[#2c4434]'"
              >
                <Tent class="w-3.5 h-3.5" />
                Posko
              </button>
              <button
                type="button"
                @click="activeRoleTab = 'warga_donatur'"
                class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-colors"
                :class="activeRoleTab === 'warga_donatur' ? 'bg-[#10291a] text-[#c6f35c] font-semibold' : 'text-[#2c4434]'"
              >
                <Heart class="w-3.5 h-3.5" />
                Warga
              </button>
            </div>
          </div>

          <div class="mt-4 flex-1 overflow-y-auto moss-scroll max-h-[410px] pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                  {{ acc.id_gudang || acc.id_posko || (acc.peran === 'admin' ? 'ADMIN BPBD' : 'DONATUR') }}
                </span>
                <span class="font-mono-num text-[10px] opacity-60">{{ acc.id_akun }}</span>
              </div>
              <div class="font-semibold text-sm mt-2 leading-snug">
                {{ acc.nama_gudang || acc.nama_posko || acc.nama_lengkap }}
              </div>
              <div class="text-xs opacity-70 mt-0.5 truncate">
                {{ acc.nama_lengkap }} · {{ acc.email }}
              </div>
            </button>
          </div>

          <div
            v-if="filteredAccounts.length === 0"
            class="py-12 text-center text-xs text-[#2c4434]/70"
          >
            Memuat daftar akun demo...
          </div>
        </section>
      </div>
    </main>
  </div>
</template>
