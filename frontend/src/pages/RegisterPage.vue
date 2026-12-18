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

const form = reactive({ namaLengkap: '', email: '', noTelepon: '', password: '', konfirmasi: '' })
const showPassword = ref(false)
const loading = ref(false)
const error = ref('')
const invalid = ref('')

function validate() {
  if (form.namaLengkap.trim().length < 3) return ['namaLengkap', 'Nama lengkap minimal 3 karakter.']
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return ['email', 'Format email tidak valid.']
  if (form.noTelepon.trim() && !/^(\+62|0)8\d{7,12}$/.test(form.noTelepon.trim())) {
    return ['noTelepon', 'Nomor telepon tidak valid (contoh: 081234567890).']
  }
  if (form.password.length < 8) return ['password', 'Kata sandi minimal 8 karakter.']
  if (form.password !== form.konfirmasi) return ['konfirmasi', 'Konfirmasi kata sandi tidak sama.']
  return null
}

async function submit() {
  error.value = ''
  invalid.value = ''
  const problem = validate()
  if (problem) {
    ;[invalid.value, error.value] = problem
    return
  }
  loading.value = true
  try {
    await auth.register({
      namaLengkap: form.namaLengkap.trim(),
      email: form.email.trim(),
      noTelepon: form.noTelepon.trim(),
      password: form.password,
    })
    router.replace('/dashboard')
  } catch (err) {
    error.value = apiErrorMessage(err, 'Pendaftaran gagal. Coba lagi.')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthShell chip="Daftar donatur" title="Buat akun warga / donatur"
    lead="Pantau transparansi bantuan, ajukan donasi, dan lacak kode donasi Anda.">
    <form class="auth-form" novalidate @submit.prevent="submit">
      <div v-if="error" class="auth-error" role="alert">{{ error }}</div>

      <div class="auth-field">
        <label for="nama">Nama lengkap</label>
        <div class="auth-input">
          <input id="nama" v-model="form.namaLengkap" type="text" autocomplete="name" placeholder="Nama sesuai KTP"
            :aria-invalid="invalid === 'namaLengkap'" required />
        </div>
      </div>

      <div class="auth-field">
        <label for="email">Email</label>
        <div class="auth-input">
          <input id="email" v-model="form.email" type="email" autocomplete="email" placeholder="nama@email.com"
            :aria-invalid="invalid === 'email'" required />
        </div>
      </div>

      <div class="auth-field">
        <label for="telp">No. telepon <span class="hint">(opsional)</span></label>
        <div class="auth-input">
          <input id="telp" v-model="form.noTelepon" type="tel" autocomplete="tel" placeholder="081234567890"
            :aria-invalid="invalid === 'noTelepon'" />
        </div>
      </div>

      <div class="auth-field">
        <label for="password">Kata sandi</label>
        <div class="auth-input">
          <input id="password" v-model="form.password" :type="showPassword ? 'text' : 'password'"
            autocomplete="new-password" placeholder="Minimal 8 karakter" :aria-invalid="invalid === 'password'" required />
          <button type="button" class="toggle" :aria-label="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
            @click="showPassword = !showPassword">
            <component :is="showPassword ? EyeOff : Eye" :size="18" />
          </button>
        </div>
      </div>

      <div class="auth-field">
        <label for="konfirmasi">Ulangi kata sandi</label>
        <div class="auth-input">
          <input id="konfirmasi" v-model="form.konfirmasi" :type="showPassword ? 'text' : 'password'"
            autocomplete="new-password" placeholder="Ketik ulang kata sandi" :aria-invalid="invalid === 'konfirmasi'" required />
        </div>
      </div>

      <button type="submit" class="auth-submit" :disabled="loading">
        <span>{{ loading ? 'Mendaftarkan…' : 'Daftar' }}</span><span class="box">›</span>
      </button>
    </form>

    <p class="auth-demo">
      Akun petugas gudang, petugas posko, dan admin dibuat oleh Admin BPBD — tidak melalui pendaftaran ini.
    </p>

    <template #footer>
      Sudah punya akun?
      <RouterLink :to="{ name: 'login', query: route.query }" class="auth-link">Masuk</RouterLink>
    </template>
  </AuthShell>
</template>
