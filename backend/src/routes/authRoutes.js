import { Router } from 'express';
import { z } from 'zod';
import { signToken } from '../config/jwt.js';
import { requireAuth } from '../middlewares/authMiddleware.js';
import { AuthError, loginAkun, registerDonatur, findAkunById } from '../services/authService.js';

const router = Router();

router.post('/login', async (req, res) => {
  try {
    const { email, password } = parseOrThrow(loginSchema, req.body || {});
    const data = await loginWithCredentials(email, password);
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 400).json({ status: 'error', message: err.message });
  }
});

router.post('/register', async (req, res) => {
  try {
    const payload = parseOrThrow(registerWargaSchema, req.body || {});
    const data = await registerWargaAccount(payload);
    res.status(201).json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 400).json({ status: 'error', message: err.message });
  }
});

router.post('/demo-login', async (req, res) => {
  try {
    const { id_akun } = parseOrThrow(demoLoginSchema, req.body || {});
    const data = await demoLoginByAccountId(id_akun);
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 400).json({ status: 'error', message: err.message });
  }
});

router.get('/accounts', async (_req, res) => {
  try {
    const accounts = await listActiveAccountsForDemo();
    res.json({ status: 'ok', data: accounts });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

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

export default router;
