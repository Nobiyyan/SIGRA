import { Router } from 'express';
import { requireAuth, requireRole } from '../middlewares/authMiddleware.js';
import {
  getSigraOverview,
  getDonationsByDonor,
  approveRequestInDb,
  dispatchFefoInDb,
  createDonationInDb,
} from '../services/sigraService.js';

const router = Router();

// Publik — boleh diakses tanpa login untuk melihat peta 3D/2D & transparansi
router.get('/overview', async (_req, res) => {
  try {
    const data = await getSigraOverview();
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// Wajib login sebagai Admin BPBD
router.post('/requests/:id/approve', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const result = await approveRequestInDb(req.params.id, req.user.id_akun);
    res.json({ status: 'ok', data: result });
  } catch (err) {
    res.status(400).json({ status: 'error', message: err.message });
  }
});

// Wajib login sebagai Petugas Gudang atau Admin BPBD
router.post(
  '/requests/:id/dispatch',
  requireAuth,
  requireRole('petugas_gudang', 'admin'),
  async (req, res) => {
    try {
      const result = await dispatchFefoInDb(req.params.id, req.user.id_akun);
      res.json({ status: 'ok', data: result });
    } catch (err) {
      res.status(400).json({ status: 'error', message: err.message });
    }
  }
);

// Daftar donasi milik akun yang sedang login (termasuk donasi anonim miliknya)
router.get('/donations/mine', requireAuth, async (req, res) => {
  try {
    const data = await getDonationsByDonor(req.user.id_akun);
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// Wajib login (Warga/Donatur atau akun terautentikasi) untuk mengajukan donasi barang
router.post('/donations', requireAuth, async (req, res) => {
  try {
    const result = await createDonationInDb({
      ...(req.body || {}),
      idDonatur: req.user.id_akun,
    });
    res.status(201).json({ status: 'ok', data: result });
  } catch (err) {
    res.status(400).json({ status: 'error', message: err.message });
  }
});

export default router;
