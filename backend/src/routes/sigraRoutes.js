import { Router } from 'express';
import { requireAuth, requireRole } from '../middlewares/authMiddleware.js';
import { createDonationInDb, getSigraOverview } from '../services/sigraService.js';
import { handle } from '../utils/httpError.js';
import { donationCreateSchema, parseOrThrow } from '../validators/sigraValidators.js';

const router = Router();

// Publik: data peta & transparansi
router.get('/overview', handle(() => getSigraOverview()));

// Persetujuan permintaan ada di /api/admin, pengiriman barang ada di /api/gudang.
router.post(
  '/donations',
  requireAuth,
  requireRole('warga_donatur'),
  handle(
    (req) => createDonationInDb(req.user.id_akun, parseOrThrow(donationCreateSchema, req.body || {})),
    201
  )
);

export default router;
