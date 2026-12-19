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
  id_admin_persetujuan: z.string().optional().nullable(),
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

export const commodityThresholdSchema = z.object({
  ambang_menipis: z.coerce
    .number()
    .int('Ambang menipis harus bilangan bulat')
    .min(0, 'Ambang menipis tidak boleh negatif')
    .max(1000000, 'Ambang menipis terlalu besar'),
});

export const nearExpirySettingSchema = z.object({
  ambang_hampir_kedaluwarsa_hari: z.coerce
    .number()
    .int('Ambang hari harus bilangan bulat')
    .min(1, 'Ambang hampir kedaluwarsa minimal 1 hari')
    .max(365, 'Ambang hampir kedaluwarsa maksimal 365 hari'),
});

export function parseOrThrow(schema, payload) {
  const res = schema.safeParse(payload);
  if (!res.success) {
    const msg = res.error.issues.map((i) => i.message).join('; ');
    const err = new Error(msg);
    err.statusCode = 400;
    throw err;
  }
  return res.data;
}
