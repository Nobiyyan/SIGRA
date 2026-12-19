import { Router } from 'express';
import { requireAuth, requireRole } from '../middlewares/authMiddleware.js';
import {
  getAdminStockAlertsOverview,
  updateCommodityThreshold,
  updateNearExpirySetting,
} from '../services/stockAlertService.js';
import {
  commodityThresholdSchema,
  nearExpirySettingSchema,
  parseOrThrow,
} from '../validators/sigraValidators.js';

const router = Router();

// BR-18: Pengaturan ambang & monitoring alert lintas gudang khusus Admin aktif
router.use(requireAuth, requireRole('admin'));

router.get('/stock-alerts', async (req, res) => {
  try {
    const data = await getAdminStockAlertsOverview({
      id_gudang: req.query.id_gudang || null,
      type: req.query.type || 'semua',
      category: req.query.category || 'semua',
      search: req.query.search || '',
    });
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 500).json({ status: 'error', message: err.message });
  }
});

router.patch('/commodities/:id/threshold', async (req, res) => {
  try {
    const payload = parseOrThrow(commodityThresholdSchema, req.body || {});
    const data = await updateCommodityThreshold(
      req.user,
      req.params.id,
      payload.ambang_menipis
    );
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 400).json({ status: 'error', message: err.message });
  }
});

router.patch('/settings/near-expiry', async (req, res) => {
  try {
    const payload = parseOrThrow(nearExpirySettingSchema, req.body || {});
    const data = await updateNearExpirySetting(
      req.user,
      payload.ambang_hampir_kedaluwarsa_hari
    );
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 400).json({ status: 'error', message: err.message });
  }
});

export default router;
