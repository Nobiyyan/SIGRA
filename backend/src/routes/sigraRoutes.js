import { Router } from 'express';
import {
  getSigraOverview,
  approveRequestInDb,
  dispatchFefoInDb,
  createDonationInDb,
} from '../services/sigraService.js';

const router = Router();

router.get('/overview', async (_req, res) => {
  try {
    const data = await getSigraOverview();
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.post('/requests/:id/approve', async (req, res) => {
  try {
    const result = await approveRequestInDb(req.params.id, req.body?.idAdmin || 'USR-01');
    res.json({ status: 'ok', data: result });
  } catch (err) {
    res.status(400).json({ status: 'error', message: err.message });
  }
});

router.post('/requests/:id/dispatch', async (req, res) => {
  try {
    const result = await dispatchFefoInDb(req.params.id, req.body?.idPetugasGudang || 'USR-04');
    res.json({ status: 'ok', data: result });
  } catch (err) {
    res.status(400).json({ status: 'error', message: err.message });
  }
});

router.post('/donations', async (req, res) => {
  try {
    const result = await createDonationInDb(req.body || {});
    res.status(201).json({ status: 'ok', data: result });
  } catch (err) {
    res.status(400).json({ status: 'error', message: err.message });
  }
});

export default router;
