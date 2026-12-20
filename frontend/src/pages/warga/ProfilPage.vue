<script setup>
import { ref, onMounted } from 'vue'
import { Save, UserCog } from 'lucide-vue-next'
import { useAuthStore } from '../../stores/auth'
import { apiErrorMessage } from '../../api/sigraApi'
import { useWarga } from './useWarga'

const auth = useAuthStore()
const { pesan } = useWarga()

const ANON_PREF_KEY = 'sigra.pref.anonim'

const form = ref({
  namaLengkap: '',
  noTelepon: '',
  passwordLama: '',
  passwordBaru: '',
})
const defaultAnonim = ref(localStorage.getItem(ANON_PREF_KEY) === '1')
const saving = ref(false)
const error = ref('')

async function simpan() {
  saving.value = true
  error.value = ''
  try {
    await auth.updateProfile({
      namaLengkap: form.value.namaLengkap,
      noTelepon: form.value.noTelepon,
      passwordLama: form.value.passwordLama || undefined,
      passwordBaru: form.value.passwordBaru || undefined,
    })
    localStorage.setItem(ANON_PREF_KEY, defaultAnonim.value ? '1' : '0')
    form.value.passwordLama = ''
    form.value.passwordBaru = ''
    pesan('Profil berhasil diperbarui.')
  } catch (err) {
    error.value = apiErrorMessage(err, 'Gagal memperbarui profil.')
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  form.value.namaLengkap = auth.user?.namaLengkap || ''
  form.value.noTelepon = auth.user?.noTelepon || ''
})
</script>

<template>
  <section class="space-y-5 max-w-2xl">
    <header>
      <span class="chip">Akun Saya</span>
      <h1 class="text-2xl sm:text-3xl font-medium tracking-tight text-[#10291a] mt-2">
        Profil &amp; Preferensi
      </h1>
      <p class="text-sm text-[#5a6d61] mt-1">
        Perbarui identitas kontak dan preferensi donasi anonim Anda.
      </p>
    </header>

    <form class="rounded-2xl bg-white border border-[#10291a]/10 p-5 space-y-4" @submit.prevent="simpan">
      <div class="flex items-center gap-2.5 pb-3 border-b border-[#10291a]/10">
        <div class="w-9 h-9 rounded-xl bg-[#10291a] text-[#c6f35c] flex items-center justify-center">
          <UserCog :size="18" />
        </div>
        <div>
          <p class="text-sm font-semibold text-[#10291a]">{{ auth.user?.email }}</p>
          <p class="font-mono-num text-[10px] uppercase text-[#5a6d61]">ID Akun: {{ auth.user?.idAkun }}</p>
        </div>
      </div>

      <div v-if="error" class="rounded-xl px-3.5 py-2.5 text-xs bg-[#d93829]/10 border border-[#d93829]/30 text-[#d93829]">
        {{ error }}
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label class="block text-xs space-y-1">
          <span class="font-medium text-[#2c4434]">Nama Lengkap *</span>
          <input v-model="form.namaLengkap" type="text" required class="w-full h-9 px-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/15 text-xs" />
        </label>

        <label class="block text-xs space-y-1">
          <span class="font-medium text-[#2c4434]">No. Telepon</span>
          <input v-model="form.noTelepon" type="tel" placeholder="081234567890" class="w-full h-9 px-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/15 text-xs font-mono-num" />
        </label>
      </div>

      <label class="flex items-center gap-2.5 text-xs text-[#2c4434] bg-[#f6f7f4] border border-[#10291a]/10 rounded-xl p-3 cursor-pointer">
        <input v-model="defaultAnonim" type="checkbox" class="rounded border-[#10291a]/30" />
        <span>Jadikan <strong>Donasi Anonim (Hamba Allah)</strong> sebagai pilihan awal saat mengajukan donasi baru.</span>
      </label>

      <div class="pt-3 border-t border-[#10291a]/10 space-y-3">
        <p class="font-mono-num text-[10.5px] uppercase tracking-wider text-[#5a6d61]">
          Ganti Kata Sandi (Opsional)
        </p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label class="block text-xs space-y-1">
            <span class="font-medium text-[#2c4434]">Kata Sandi Lama</span>
            <input v-model="form.passwordLama" type="password" autocomplete="current-password" class="w-full h-9 px-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/15 text-xs" />
          </label>
          <label class="block text-xs space-y-1">
            <span class="font-medium text-[#2c4434]">Kata Sandi Baru (min. 8 karakter)</span>
            <input v-model="form.passwordBaru" type="password" autocomplete="new-password" class="w-full h-9 px-3 rounded-lg bg-[#f6f7f4] border border-[#10291a]/15 text-xs" />
          </label>
        </div>
      </div>

      <button
        type="submit"
        :disabled="saving"
        class="inline-flex items-center gap-1.5 h-10 px-5 rounded-lg bg-[#10291a] text-[#c6f35c] text-xs font-semibold hover:bg-[#2c4434] disabled:opacity-60"
      >
        <Save :size="14" /> {{ saving ? 'Menyimpan…' : 'Simpan Perubahan' }}
      </button>
    </form>
  </section>
</template>
