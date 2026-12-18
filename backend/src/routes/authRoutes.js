import { Router } from 'express';
import {
  demoLoginByAccountId,
  listActiveAccountsForDemo,
  loginWithCredentials,
  registerWargaAccount,
} from '../services/authService.js';
import { requireAuth } from '../middlewares/authMiddleware.js';
import {
  demoLoginSchema,
  loginSchema,
  parseOrThrow,
  registerWargaSchema,
} from '../validators/sigraValidators.js';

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

router.get('/me', requireAuth, (req, res) => {
  res.json({ status: 'ok', data: req.user });
});

export default router;
