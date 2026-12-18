<script setup>
import { ref, reactive } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { Eye, EyeOff } from 'lucide-vue-next'
import AuthShell from '../components/AuthShell.vue'
import { useAuthStore } from '../stores/auth'
import { apiErrorMessage } from '../api/sigraApi'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const form = reactive({ email: '', password: '' })
const showPassword = ref(false)
const loading = ref(false)
const error = ref('')

// Akun contoh dari data seed (kata sandi default: "password") untuk demo presentasi.
const demoAccounts = [
  { label: 'Admin', email: 'budi.admin@sigra.id' },
  { label: 'Gudang', email: 'siti.gdg01@sigra.id' },
  { label: 'Posko', email: 'rina.psk01@sigra.id' },
  { label: 'Donatur', email: 'hendra.w@mail.com' },
]

function useDemo(email) {
  form.email = email
  form.password = 'password'
  error.value = ''
}

function safeRedirect(target) {
  return typeof target === 'string' && target.startsWith('/') && !target.startsWith('//') ? target : '/dashboard'
}

async function submit() {
  error.value = ''
  if (!form.email.trim() || !form.password) {
    error.value = 'Email dan kata sandi wajib diisi.'
    return
  }
  loading.value = true
  try {
    await auth.login(form.email.trim(), form.password)
    router.replace(safeRedirect(route.query.redirect))
  } catch (err) {
    error.value = apiErrorMessage(err, 'Gagal masuk. Coba lagi.')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthShell chip="Masuk akun" title="Selamat datang kembali" lead="Masuk untuk mengelola stok, distribusi, dan donasi logistik bencana.">
    <form class="auth-form" novalidate @submit.prevent="submit">
      <div v-if="error" class="auth-error" role="alert">{{ error }}</div>

      <div class="auth-field">
        <label for="email">Email</label>
        <div class="auth-input">
          <input id="email" v-model="form.email" type="email" autocomplete="email" placeholder="nama@sigra.id"
            :aria-invalid="Boolean(error) && !form.email" required />
        </div>
      </div>

      <div class="auth-field">
        <label for="password">Kata sandi</label>
        <div class="auth-input">
          <input id="password" v-model="form.password" :type="showPassword ? 'text' : 'password'"
            autocomplete="current-password" placeholder="••••••••" :aria-invalid="Boolean(error) && !form.password" required />
          <button type="button" class="toggle" :aria-label="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
            @click="showPassword = !showPassword">
            <component :is="showPassword ? EyeOff : Eye" :size="18" />
          </button>
        </div>
      </div>

      <button type="submit" class="auth-submit" :disabled="loading">
        <span>{{ loading ? 'Memproses…' : 'Masuk' }}</span><span class="box">›</span>
      </button>
    </form>

    <div class="auth-demo">
      Akun demo (kata sandi <code>password</code>):
      <div class="demo-list">
        <button v-for="d in demoAccounts" :key="d.email" type="button" class="demo" @click="useDemo(d.email)">
          {{ d.label }}
        </button>
      </div>
    </div>

    <template #footer>
      Belum punya akun donatur?
      <RouterLink :to="{ name: 'daftar', query: route.query }" class="auth-link">Daftar sekarang</RouterLink>
    </template>
  </AuthShell>
</template>

<style scoped>
.demo-list { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.demo {
  height: 28px; padding: 0 10px; border: 1px solid rgba(16, 41, 26, 0.16); border-radius: 999px; background: #fff;
  color: #10291a; cursor: pointer; font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 11px;
  letter-spacing: 0.04em; text-transform: uppercase; transition: background 0.2s, border-color 0.2s;
}
.demo:hover { background: #c6f35c; border-color: #a9dd3a; }
.demo:focus-visible { outline: 2px solid #4f8a12; outline-offset: 2px; }
</style>
