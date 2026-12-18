import { Router } from 'express';
import { requireAuth, requireRole } from '../middlewares/authMiddleware.js';
import {
  cancelPoskoRequest,
  confirmPoskoDelivery,
  createPoskoRequest,
  getPoskoDashboard,
  recordRefugeeUpdate,
  updatePoskoRequest,
} from '../services/poskoService.js';
import {
  confirmReceiptSchema,
  parseOrThrow,
  poskoRequestCreateSchema,
  poskoRequestUpdateSchema,
  refugeeUpdateSchema,
} from '../validators/sigraValidators.js';

const router = Router();

// Strictly isolated to Petugas Posko role & bound posko (BR-01, BR-02)
router.use(requireAuth, requireRole('petugas_posko'));

router.get('/dashboard', async (req, res) => {
  try {
    const data = await getPoskoDashboard(req.user);
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 500).json({ status: 'error', message: err.message });
  }
});

router.post('/requests', async (req, res) => {
  try {
    const payload = parseOrThrow(poskoRequestCreateSchema, req.body || {});
    const data = await createPoskoRequest(req.user, payload);
    res.status(201).json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 400).json({ status: 'error', message: err.message });
  }
});

router.put('/requests/:id', async (req, res) => {
  try {
    const payload = parseOrThrow(poskoRequestUpdateSchema, req.body || {});
    const data = await updatePoskoRequest(req.user, req.params.id, payload);
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 400).json({ status: 'error', message: err.message });
  }
});

router.post('/requests/:id/cancel', async (req, res) => {
  try {
    const data = await cancelPoskoRequest(req.user, req.params.id);
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 400).json({ status: 'error', message: err.message });
  }
});

router.post('/distributions/:noSuratJalan/confirm', async (req, res) => {
  try {
    const payload = parseOrThrow(confirmReceiptSchema, req.body || {});
    const data = await confirmPoskoDelivery(req.user, req.params.noSuratJalan, payload);
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 400).json({ status: 'error', message: err.message });
  }
});

router.post('/refugees', async (req, res) => {
  try {
    const payload = parseOrThrow(refugeeUpdateSchema, req.body || {});
    const data = await recordRefugeeUpdate(req.user, payload);
    res.status(201).json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 400).json({ status: 'error', message: err.message });
  }
});

export default router;
