import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware.js';
import {
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService.js';

const router = Router();

router.use(requireAuth);

router.get('/', async (req, res) => {
  try {
    const data = await getMyNotifications(req.user, {
      unreadOnly: req.query.unreadOnly,
      jenis: req.query.jenis,
      limit: req.query.limit,
    });
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 500).json({ status: 'error', message: err.message });
  }
});

router.patch('/read-all', async (req, res) => {
  try {
    const data = await markAllNotificationsRead(req.user, req.body?.jenis || req.query.jenis || null);
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 400).json({ status: 'error', message: err.message });
  }
});

router.patch('/:id/read', async (req, res) => {
  try {
    const data = await markNotificationRead(req.user, req.params.id);
    res.json({ status: 'ok', data });
  } catch (err) {
    res.status(err.statusCode || 400).json({ status: 'error', message: err.message });
  }
});

export default router;
