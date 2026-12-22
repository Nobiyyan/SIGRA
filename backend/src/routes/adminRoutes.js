import { Router } from 'express';
import { requireAuth, requireRole } from '../middlewares/authMiddleware.js';
import * as master from '../services/adminMasterService.js';
import {
  getAdminDashboard,
  getAuditLogs,
  getPersetujuan,
  getPrioritasWilayah,
  getRekapPengungsi,
  putuskanPermintaan,
  simpanPenetapanPrioritas,
  tolakDonasi,
  verifikasiDonasi,
} from '../services/adminVerifikasiService.js';
import {
  getAdminStockAlertsOverview,
  updateCommodityThreshold,
  updateNearExpirySetting,
} from '../services/stockAlertService.js';
import { handle } from '../utils/httpError.js';
import {
  akunCreateSchema,
  akunUpdateSchema,
  alasanSchema,
  bencanaSchema,
  commodityThresholdSchema,
  donationVerifySchema,
  gudangSchema,
  nearExpirySettingSchema,
  parseOrThrow,
  penetapanPrioritasSchema,
  poskoSchema,
  statusAktifSchema,
} from '../validators/sigraValidators.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

const body = (schema, req) => parseOrThrow(schema, req.body || {});

router.get('/dashboard', handle((req) => getAdminDashboard(req.user)));
router.get('/pengungsi', handle(() => getRekapPengungsi()));
router.get('/audit-log', handle((req) => getAuditLogs(req.query || {})));

// Peringatan stok semua gudang & pengaturan ambang (BR-17, BR-18)
router.get(
  '/stock-alerts',
  handle((req) => {
    const { id_gudang, type, category, search } = req.query;
    return getAdminStockAlertsOverview({ id_gudang, type, category, search });
  })
);
router.patch(
  '/commodities/:id/threshold',
  handle((req) =>
    updateCommodityThreshold(req.user, req.params.id, body(commodityThresholdSchema, req).ambang_menipis)
  )
);
router.patch(
  '/settings/near-expiry',
  handle((req) =>
    updateNearExpirySetting(req.user, body(nearExpirySettingSchema, req).ambang_hampir_kedaluwarsa_hari)
  )
);

// Persetujuan permintaan posko & verifikasi donasi
router.get('/persetujuan', handle(() => getPersetujuan()));
router.get('/prioritas', handle(() => getPrioritasWilayah()));
router.post(
  '/prioritas',
  handle((req) => simpanPenetapanPrioritas(req.user, body(penetapanPrioritasSchema, req)), 201)
);
router.post(
  '/permintaan/:id/setujui',
  handle((req) => putuskanPermintaan(req.user, req.params.id, { setuju: true }))
);
router.post(
  '/permintaan/:id/tolak',
  handle((req) =>
    putuskanPermintaan(req.user, req.params.id, { setuju: false, alasan: body(alasanSchema, req).alasan })
  )
);
router.post(
  '/donasi/:kode/verifikasi',
  handle((req) => verifikasiDonasi(req.user, req.params.kode, body(donationVerifySchema, req)))
);
router.post(
  '/donasi/:kode/tolak',
  handle((req) => tolakDonasi(req.user, req.params.kode, body(alasanSchema, req)))
);

// Data master
router.get('/bencana', handle(() => master.listBencana()));
router.post('/bencana', handle((req) => master.createBencana(req.user, body(bencanaSchema, req)), 201));
router.put('/bencana/:id', handle((req) => master.updateBencana(req.user, req.params.id, body(bencanaSchema, req))));

router.get('/gudang', handle(() => master.listGudang()));
router.post('/gudang', handle((req) => master.createGudang(req.user, body(gudangSchema, req)), 201));
router.put('/gudang/:id', handle((req) => master.updateGudang(req.user, req.params.id, body(gudangSchema, req))));
router.patch(
  '/gudang/:id/status',
  handle((req) => master.setStatusGudang(req.user, req.params.id, body(statusAktifSchema, req).is_aktif))
);

router.get('/posko', handle(() => master.listPosko()));
router.post('/posko', handle((req) => master.createPosko(req.user, body(poskoSchema, req)), 201));
router.put('/posko/:id', handle((req) => master.updatePosko(req.user, req.params.id, body(poskoSchema, req))));
router.patch(
  '/posko/:id/status',
  handle((req) => master.setStatusPosko(req.user, req.params.id, body(statusAktifSchema, req).is_aktif))
);

router.get('/akun', handle(() => master.listAkun()));
router.post('/akun', handle((req) => master.createAkun(req.user, body(akunCreateSchema, req)), 201));
router.put('/akun/:id', handle((req) => master.updateAkun(req.user, req.params.id, body(akunUpdateSchema, req))));
router.patch(
  '/akun/:id/status',
  handle((req) => master.setStatusAkun(req.user, req.params.id, body(statusAktifSchema, req).is_aktif))
);

export default router;
