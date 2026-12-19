import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import { getDriver, queryOne } from './config/db.js';
import sigraRoutes from './routes/sigraRoutes.js';
import authRoutes from './routes/authRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import gudangRoutes from './routes/gudangRoutes.js';
import poskoRoutes from './routes/poskoRoutes.js';
import wargaRoutes from './routes/wargaRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', async (_req, res) => {
  try {
    const driver = await getDriver();
    const row = await queryOne('SELECT COUNT(*) AS posko FROM posko');
    res.json({ status: 'ok', db: true, driver, poskoCount: Number(row.posko) });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/gudang', gudangRoutes);
app.use('/api/posko', poskoRoutes);
app.use('/api/warga', wargaRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api', sigraRoutes);

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`SIGRA API jalan di port ${port}`));
