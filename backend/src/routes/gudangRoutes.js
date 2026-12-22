import { Router } from 'express';
import { requireAuth, requireRole } from '../middlewares/authMiddleware.js';
import {
  confirmIncomingTransfer,
  createDistributionOrTransfer,
  getApprovedRequestsForGudang,
  getGudangDashboard,
  getGudangDistributions,
  getSuratJalanDetail,
  previewFefoForGudang,
  recordIncomingBatch,
  recordStockAdjustment,
} from '../services/gudangService.js';
import { computeStockAlerts } from '../services/stockAlertService.js';
import { ajukanTransfer, listPengajuanGudang } from '../services/transferService.js';
import { queryAll, queryOne } from '../config/db.js';
import {
  confirmReceiptSchema,
  distributionSchema,
  fefoPreviewSchema,
  incomingBatchSchema,
  parseOrThrow,
  pengajuanTransferSchema,
  stockAdjustmentSchema,
} from '../validators/sigraValidators.js';

const router = Router();

// Strictly isolated to Petugas Gudang role & bound warehouse (BR-01, BR-02)
router.use(requireAuth, requireRole('petugas_gudang'));

router.get('/dashboard', async (req, res) => {
  try {
    const data = await getGudangDashboard(req.user, req.query);
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 500).json({ status: 'error', message: err.message });
  }
});

router.get('/alerts', async (req, res) => {
  try {
    const data = await computeStockAlerts(
      { queryAll, queryOne },
      {
        idGudang: req.user.id_gudang,
        filters: {
          type: req.query.type || 'semua',
          category: req.query.category || 'semua',
          search: req.query.search || '',
        },
      }
    );
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 500).json({ status: 'error', message: err.message });
  }
});

router.post('/batches', async (req, res) => {
  try {
    const payload = parseOrThrow(incomingBatchSchema, req.body || {});
    const data = await recordIncomingBatch(req.user, payload);
    res.status(201).json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 400).json({ status: 'error', message: err.message });
  }
});

router.get('/requests', async (req, res) => {
  try {
    const data = await getApprovedRequestsForGudang(req.user);
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 500).json({ status: 'error', message: err.message });
  }
});

router.post('/fefo-preview', async (req, res) => {
  try {
    const payload = parseOrThrow(fefoPreviewSchema, req.body || {});
    const data = await previewFefoForGudang(req.user, payload);
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 400).json({ status: 'error', message: err.message });
  }
});

router.post('/distributions', async (req, res) => {
  try {
    const payload = parseOrThrow(distributionSchema, req.body || {});
    const data = await createDistributionOrTransfer(req.user, payload);
    res.status(201).json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 400).json({ status: 'error', message: err.message });
  }
});

// Pengajuan transfer antar gudang: diajukan di sini, diputuskan admin (BR-30)
router.get('/transfer-requests', async (req, res) => {
  try {
    const data = await listPengajuanGudang(req.user);
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 400).json({ status: 'error', message: err.message });
  }
});

router.post('/transfer-requests', async (req, res) => {
  try {
    const payload = parseOrThrow(pengajuanTransferSchema, req.body || {});
    const data = await ajukanTransfer(req.user, payload);
    res.status(201).json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 400).json({ status: 'error', message: err.message });
  }
});

router.get('/distributions', async (req, res) => {
  try {
    const data = await getGudangDistributions(req.user);
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 500).json({ status: 'error', message: err.message });
  }
});

router.get('/distributions/:noSuratJalan', async (req, res) => {
  try {
    const data = await getSuratJalanDetail(req.user, req.params.noSuratJalan);
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 404).json({ status: 'error', message: err.message });
  }
});

router.post('/transfers/:noSuratJalan/confirm', async (req, res) => {
  try {
    const payload = parseOrThrow(confirmReceiptSchema, req.body || {});
    const data = await confirmIncomingTransfer(req.user, req.params.noSuratJalan, payload);
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 400).json({ status: 'error', message: err.message });
  }
});

router.post('/adjustments', async (req, res) => {
  try {
    const payload = parseOrThrow(stockAdjustmentSchema, req.body || {});
    const data = await recordStockAdjustment(req.user, payload);
    res.status(201).json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 400).json({ status: 'error', message: err.message });
  }
});

export default router;
