import { Router } from 'express';
import { requireAuth, requireRole } from '../middlewares/authMiddleware.js';
import { handle } from '../utils/httpError.js';
import {
  donationCreateSchema,
  laporanWargaCreateSchema,
  parseOrThrow,
} from '../validators/sigraValidators.js';
import {
  buildTransparansiCsv,
  cancelMyDonation,
  createLaporanWarga,
  getBencanaAktif,
  getBuktiPenerimaanDonasi,
  getKebutuhanMendesak,
  getMyDonations,
  getMyLaporanWarga,
  getPoskoPublikTerdekat,
  getTransparansiPublik,
  getWargaDashboard,
  submitWargaDonation,
  trackDonationByCode,
} from '../services/wargaService.js';

const router = Router();

// ==================== ENDPOINT PUBLIK ====================
router.get('/public/bencana-aktif', handle((req) => getBencanaAktif(req.query)));
router.get('/public/posko', handle((req) => getPoskoPublikTerdekat(req.query)));
router.get('/public/kebutuhan-mendesak', handle((req) => getKebutuhanMendesak(req.query)));
router.get('/public/donations/track/:kode', handle((req) => trackDonationByCode(req.params.kode)));
router.get('/public/donations/:kode/bukti', handle((req) => getBuktiPenerimaanDonasi(req.params.kode, null)));
router.get('/public/transparansi', handle((req) => getTransparansiPublik(req.query)));

router.get('/public/transparansi/export', async (req, res) => {
  try {
    const csv = await buildTransparansiCsv(req.query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="transparansi-logistik-sigra.csv"');
    res.send(csv);
  } catch (err) {
    res.status(err.statusCode || 500).json({ status: 'error', message: err.message });
  }
});

// ==================== ENDPOINT WARGA / DONATUR ====================
router.use(requireAuth, requireRole('warga_donatur'));

router.get('/dashboard', handle((req) => getWargaDashboard(req.user)));
router.get('/donations', handle((req) => getMyDonations(req.user, req.query)));
router.post(
  '/donations',
  handle(
    (req) => submitWargaDonation(req.user, parseOrThrow(donationCreateSchema, req.body || {})),
    201
  )
);
router.post('/donations/:kode/cancel', handle((req) => cancelMyDonation(req.user, req.params.kode)));
router.get('/donations/:kode/bukti', handle((req) => getBuktiPenerimaanDonasi(req.params.kode, req.user)));
router.get('/laporan', handle((req) => getMyLaporanWarga(req.user, req.query)));
router.post(
  '/laporan',
  handle(
    (req) => createLaporanWarga(req.user, parseOrThrow(laporanWargaCreateSchema, req.body || {})),
    201
  )
);

export default router;
