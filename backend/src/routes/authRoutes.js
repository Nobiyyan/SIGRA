import { Router } from 'express';
import { z } from 'zod';
import { signToken } from '../config/jwt.js';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { AuthError, loginAkun, registerDonatur, findAkunById, updateProfilAkun } from '../services/authService.js';
import { updateProfileSchema } from '../validators/sigraValidators.js';

const router = Router();

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email wajib diisi.').email('Format email tidak valid.'),
  password: z.string().min(1, 'Kata sandi wajib diisi.'),
});

const registerSchema = z.object({
  namaLengkap: z.string().trim().min(3, 'Nama lengkap minimal 3 karakter.').max(150),
  email: z.string().trim().email('Format email tidak valid.').max(150),
  noTelepon: z
    .string()
    .trim()
    .regex(/^(\+62|0)8\d{7,12}$/, 'Nomor telepon tidak valid (contoh: 081234567890).')
    .optional()
    .or(z.literal('')),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter.').max(72),
});

function handle(fn) {
  return async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ status: 'error', message: err.issues[0]?.message || 'Data tidak valid.' });
      }
      if (err instanceof AuthError) {
        return res.status(err.status).json({ status: 'error', message: err.message });
      }
      console.error('[SIGRA AUTH]', err);
      res.status(500).json({ status: 'error', message: 'Terjadi kesalahan pada server.' });
    }
  };
}

router.post(
  '/login',
  handle(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body ?? {});
    const user = await loginAkun(email, password);
    res.json({ status: 'ok', data: { token: signToken({ id_akun: user.idAkun, peran: user.peran }), user } });
  })
);

router.post(
  '/register',
  handle(async (req, res) => {
    const input = registerSchema.parse(req.body ?? {});
    const user = await registerDonatur(input);
    res
      .status(201)
      .json({ status: 'ok', data: { token: signToken({ id_akun: user.idAkun, peran: user.peran }), user } });
  })
);

router.get(
  '/me',
  requireAuth,
  handle(async (req, res) => {
    const user = await findAkunById(req.user.id_akun);
    if (!user) throw new AuthError('Akun tidak ditemukan atau nonaktif.', 401);
    res.json({ status: 'ok', data: user });
  })
);

router.patch(
  '/profile',
  requireAuth,
  handle(async (req, res) => {
    const input = updateProfileSchema.parse(req.body ?? {});
    const user = await updateProfilAkun(req.user.id_akun, input);
    res.json({ status: 'ok', data: user });
  })
);

export default router;
