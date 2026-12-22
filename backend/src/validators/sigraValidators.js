import { z } from 'zod';

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD');

export const loginSchema = z.object({
  email: z.string().email('Email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
});

export const demoLoginSchema = z.object({
  id_akun: z.string().min(3, 'ID akun wajib diisi'),
});

export const registerWargaSchema = z.object({
  nama_lengkap: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(100),
  email: z.string().trim().email('Format email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter').max(100),
  no_telepon: z.string().trim().max(25).optional().default(''),
});

export const incomingBatchSchema = z.object({
  id_komoditas: z.string().min(1, 'Komoditas wajib dipilih'),
  jumlah: z.coerce.number().int().positive('Jumlah harus bilangan bulat lebih dari 0'),
  tgl_masuk: isoDate,
  tgl_kedaluwarsa: z.union([isoDate, z.literal(''), z.null()]).optional(),
  asal_stok: z.enum(['pengadaan', 'donasi']),
  kode_donasi: z.union([z.string().min(1), z.literal(''), z.null()]).optional(),
});

export const fefoPreviewSchema = z.object({
  id_komoditas: z.string().min(1, 'Komoditas wajib dipilih'),
  jumlah: z.coerce.number().int().positive('Jumlah harus lebih dari 0'),
});

export const distributionSchema = z.object({
  jenis_distribusi: z.enum(['permintaan_posko', 'transfer_gudang']),
  id_permintaan: z.string().optional().nullable(),
  id_gudang_tujuan: z.string().optional().nullable(),
  id_komoditas: z.string().optional().nullable(),
  id_pengajuan: z.string().optional().nullable(),
  jumlah: z.coerce.number().int().positive('Jumlah kirim harus lebih dari 0'),
  allocations: z
    .array(
      z.object({
        id_batch: z.string().min(1),
        jumlah_dikirim: z.coerce.number().int().positive(),
      })
    )
    .optional(),
  alasan_override: z.string().optional().nullable(),
});

export const stockAdjustmentSchema = z.object({
  id_batch: z.string().min(1, 'Batch wajib dipilih'),
  jenis_penyesuaian: z.enum(['disposal', 'koreksi']),
  jumlah: z.coerce.number().int().positive('Jumlah penyesuaian harus lebih dari 0'),
  alasan: z.string().trim().min(5, 'Alasan wajib diisi minimal 5 karakter'),
});

export const poskoRequestCreateSchema = z.object({
  id_komoditas: z.string().min(1, 'Komoditas wajib dipilih'),
  jumlah_diminta: z.coerce.number().int().positive('Jumlah diminta harus lebih dari 0'),
});

export const poskoRequestUpdateSchema = z.object({
  id_komoditas: z.string().min(1, 'Komoditas wajib dipilih').optional(),
  jumlah_diminta: z.coerce.number().int().positive('Jumlah diminta harus lebih dari 0'),
});

export const confirmReceiptSchema = z.object({
  jumlah_baik: z.coerce.number().int().min(0, 'Jumlah baik tidak boleh negatif'),
  jumlah_rusak: z.coerce.number().int().min(0, 'Jumlah rusak tidak boleh negatif').default(0),
  catatan_kondisi: z.string().trim().max(500).optional().default(''),
});

export const refugeeUpdateSchema = z.object({
  jumlah_dewasa: z.coerce.number().int().min(0, 'Jumlah dewasa harus >= 0'),
  jumlah_anak: z.coerce.number().int().min(0, 'Jumlah anak harus >= 0'),
  jumlah_bayi: z.coerce.number().int().min(0, 'Jumlah bayi harus >= 0'),
  jumlah_lansia: z.coerce.number().int().min(0, 'Jumlah lansia harus >= 0'),
});

export const donationCreateSchema = z.object({
  idKomoditas: z.string().min(1, 'Komoditas wajib dipilih'),
  idBencana: z.string().min(1).optional().default('BNC-01'),
  idPoskoPreferensi: z.string().nullish(),
  isAnonim: z.coerce.boolean().optional().default(false),
  jumlah: z.coerce.number().int().positive('Jumlah donasi harus lebih dari 0'),
  perkiraanKedaluwarsa: z.union([isoDate, z.literal(''), z.null()]).optional(),
  jadwalAntar: z.union([isoDate, z.literal(''), z.null()]).optional(),
});

// ---------- Admin ----------

const koordinat = {
  latitude: z.number('Titik lokasi wajib dipilih di peta').min(-4.5, 'Titik lokasi harus di wilayah Kalimantan').max(4.5, 'Titik lokasi harus di wilayah Kalimantan'),
  longitude: z.number('Titik lokasi wajib dipilih di peta').min(108.5, 'Titik lokasi harus di wilayah Kalimantan').max(119.5, 'Titik lokasi harus di wilayah Kalimantan'),
};
const telepon = z
  .string()
  .trim()
  .regex(/^(\+62|0)8\d{7,12}$/, 'Nomor telepon tidak valid (contoh: 081234567890)')
  .or(z.literal(''))
  .nullish();

export const alasanSchema = z.object({
  alasan: z.string('Alasan wajib diisi').trim().min(5, 'Alasan wajib diisi minimal 5 karakter').max(500),
});

export const donationVerifySchema = z.object({
  id_posko_alokasi: z.string().nullish(),
  catatan_pengalihan: z.string().trim().max(500).nullish(),
});

export const penetapanPrioritasSchema = z.object({
  id_bencana: z.string('Bencana wajib dipilih').min(1, 'Bencana wajib dipilih'),
  urutan: z
    .array(
      z.object({
        id_posko: z.string('Posko wajib diisi').min(1),
        urutan_prioritas_admin: z.coerce
          .number()
          .int('Urutan prioritas harus bilangan bulat')
          .positive('Urutan prioritas harus lebih dari 0'),
      })
    )
    .min(1, 'Minimal 1 posko harus ditetapkan urutannya'),
  alasan_menyimpang: z.string().trim().max(500).nullish(),
});

export const statusAktifSchema = z.object({ is_aktif: z.boolean('Status aktif wajib diisi') });

export const gudangSchema = z.object({
  nama_gudang: z.string('Nama gudang wajib diisi').trim().min(3, 'Nama gudang minimal 3 karakter').max(150),
  alamat: z.string('Alamat wajib diisi').trim().min(5, 'Alamat minimal 5 karakter').max(500),
  ...koordinat,
  kapasitas_unit: z.coerce.number().int('Kapasitas harus bilangan bulat').positive('Kapasitas harus lebih dari 0').max(10_000_000),
});

export const poskoSchema = z.object({
  id_bencana: z.string('Bencana wajib dipilih').min(1, 'Bencana wajib dipilih'),
  nama_posko: z.string('Nama posko wajib diisi').trim().min(3, 'Nama posko minimal 3 karakter').max(150),
  alamat: z.string('Alamat wajib diisi').trim().min(5, 'Alamat minimal 5 karakter').max(500),
  ...koordinat,
  kapasitas_pengungsi: z.coerce.number().int('Kapasitas harus bilangan bulat').positive('Kapasitas harus lebih dari 0').max(1_000_000),
});

export const bencanaSchema = z.object({
  nama_bencana: z.string('Nama bencana wajib diisi').trim().min(3, 'Nama bencana minimal 3 karakter').max(150),
  jenis_bencana: z.string('Jenis bencana wajib diisi').trim().min(3, 'Jenis bencana wajib diisi').max(50),
  lokasi: z.string('Lokasi wajib diisi').trim().min(3, 'Lokasi wajib diisi').max(200),
  tgl_mulai: isoDate,
  status: z.enum(['aktif', 'tanggap darurat', 'pemulihan', 'selesai'], 'Status bencana tidak valid'),
});

const akunDasar = {
  nama_lengkap: z.string('Nama lengkap wajib diisi').trim().min(3, 'Nama lengkap minimal 3 karakter').max(150),
  email: z.string('Email wajib diisi').trim().toLowerCase().email('Format email tidak valid').max(150),
  no_telepon: telepon,
  id_unit: z.string().nullish(),
};
const kataSandi = z.string('Kata sandi wajib diisi').min(8, 'Kata sandi minimal 8 karakter').max(72);

export const akunCreateSchema = z.object({
  ...akunDasar,
  peran: z.enum(['admin', 'petugas_gudang', 'petugas_posko'], 'Peran tidak valid'),
  password: kataSandi,
});

export const akunUpdateSchema = z.object({
  ...akunDasar,
  password: kataSandi.or(z.literal('')).nullish(),
});

export const commodityThresholdSchema = z.object({
  ambang_menipis: z
    .number('Ambang menipis wajib diisi')
    .int('Ambang menipis harus bilangan bulat')
    .min(0, 'Ambang menipis tidak boleh negatif')
    .max(1_000_000, 'Ambang menipis terlalu besar'),
});

export const nearExpirySettingSchema = z.object({
  ambang_hampir_kedaluwarsa_hari: z
    .number('Ambang hari wajib diisi')
    .int('Ambang hari harus bilangan bulat')
    .min(1, 'Ambang hampir kedaluwarsa minimal 1 hari')
    .max(365, 'Ambang hampir kedaluwarsa maksimal 365 hari'),
});

// ---------- Warga / Donatur ----------

export const laporanWargaCreateSchema = z.object({
  id_bencana: z.string('Bencana wajib dipilih').min(1, 'Bencana wajib dipilih'),
  id_posko: z.string().nullish(),
  lokasi_wilayah: z
    .string('Lokasi wilayah wajib diisi')
    .trim()
    .min(5, 'Lokasi wilayah minimal 5 karakter')
    .max(200),
  jenis_masalah: z
    .string('Jenis masalah wajib diisi')
    .trim()
    .min(3, 'Jenis masalah minimal 3 karakter')
    .max(80),
  deskripsi: z
    .string('Deskripsi laporan wajib diisi')
    .trim()
    .min(10, 'Deskripsi laporan minimal 10 karakter')
    .max(1000),
});

export const updateProfileSchema = z
  .object({
    namaLengkap: z.string('Nama lengkap wajib diisi').trim().min(3, 'Nama lengkap minimal 3 karakter').max(150),
    noTelepon: telepon,
    passwordLama: z.string().optional().or(z.literal('')),
    passwordBaru: z.string().min(8, 'Kata sandi baru minimal 8 karakter').max(72).optional().or(z.literal('')),
  })
  .refine(
    (data) => !data.passwordBaru || Boolean(data.passwordLama),
    { message: 'Kata sandi lama wajib diisi untuk mengganti kata sandi.', path: ['passwordLama'] }
  );

export function parseOrThrow(schema, payload) {
  const res = schema.safeParse(payload);
  if (!res.success) {
    const msg = [...new Set(res.error.issues.map((i) => i.message))].join('; ');
    const err = new Error(msg);
    err.statusCode = 400;
    throw err;
  }
  return res.data;
}

// ---------- Admin: master komoditas, pengaturan, tindak lanjut, transfer ----------

export const komoditasSchema = z.object({
  nama_komoditas: z.string('Nama komoditas wajib diisi').trim().min(2, 'Nama komoditas minimal 2 karakter').max(150),
  id_kategori: z.string('Kategori wajib dipilih').min(1, 'Kategori wajib dipilih'),
  id_satuan: z.string('Satuan wajib dipilih').min(1, 'Satuan wajib dipilih'),
  punya_kedaluwarsa: z.boolean('Pilih apakah barang ini punya tanggal kedaluwarsa'),
  ambang_menipis: z
    .number('Ambang menipis wajib diisi')
    .int('Ambang menipis harus bilangan bulat')
    .min(0, 'Ambang menipis tidak boleh negatif')
    .max(1_000_000, 'Ambang menipis terlalu besar'),
});

export const kategoriSchema = z.object({
  nama: z.string('Nama kategori wajib diisi').trim().toLowerCase().min(2, 'Nama kategori minimal 2 karakter').max(60),
});

export const satuanSchema = z.object({
  nama: z.string('Nama satuan wajib diisi').trim().toLowerCase().min(1, 'Nama satuan wajib diisi').max(30),
});

export const pengaturanSchema = z.object({
  nilai: z.record(z.string(), z.number('Nilai pengaturan harus berupa angka'), 'Data pengaturan tidak valid'),
});

export const tanggapanLaporanSchema = z.object({
  status: z.enum(['diterima', 'diproses', 'selesai'], 'Status laporan tidak valid'),
  tanggapan_admin: z.string().trim().max(1000, 'Tanggapan maksimal 1000 karakter').nullish(),
});

export const tindakLanjutSchema = z.object({
  catatan: z
    .string('Catatan tindak lanjut wajib diisi')
    .trim()
    .min(5, 'Catatan tindak lanjut minimal 5 karakter')
    .max(1000, 'Catatan maksimal 1000 karakter'),
});

export const pengajuanTransferSchema = z.object({
  id_gudang_tujuan: z.string('Gudang tujuan wajib dipilih').min(1, 'Gudang tujuan wajib dipilih'),
  id_komoditas: z.string('Komoditas wajib dipilih').min(1, 'Komoditas wajib dipilih'),
  jumlah: z.coerce.number().int('Jumlah harus bilangan bulat').positive('Jumlah harus lebih dari 0'),
  alasan: z.string('Alasan transfer wajib diisi').trim().min(5, 'Alasan transfer minimal 5 karakter').max(500),
});
