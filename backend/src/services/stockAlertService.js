import { queryAll, queryOne, withTransaction } from '../config/db.js';
import {
  daysUntil,
  getSettingNumber,
  nowDateTimeStr,
  sendNotification,
  todayDateStr,
  writeAuditLog,
} from './auditHelper.js';

function httpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

export async function getNearExpiryThresholdDays(db = { queryOne }) {
  return getSettingNumber(db, 'ambang_hampir_kedaluwarsa_hari', 30);
}

/**
 * BR-17: Hitung peringatan stok secara terpusat (single source of truth),
 * kompatibel MySQL 8 & SQLite 3.
 *
 * - Stok menipis: total jumlah_sisa batch 'tersedia' (belum kedaluwarsa) per
 *   (id_gudang, id_komoditas) <= komoditas.ambang_menipis.
 * - Hampir kedaluwarsa: batch 'tersedia', jumlah_sisa > 0, tgl_kedaluwarsa IS NOT NULL,
 *   0 <= (tgl_kedaluwarsa - today) <= ambang_hampir_kedaluwarsa_hari.
 * - Kedaluwarsa (wajib disposal): batch 'kedaluwarsa' atau sisa_hari < 0 dengan jumlah_sisa > 0.
 */
export async function computeStockAlerts(db = { queryAll, queryOne }, options = {}) {
  const { idGudang = null, todayStr = todayDateStr(), filters = {} } = options;
  const nearExpiryDays = await getNearExpiryThresholdDays(db);

  const params = [];
  let gudangWhere = 'g.is_aktif = 1';
  if (idGudang) {
    gudangWhere += ' AND g.id_gudang = ?';
    params.push(idGudang);
  }

  const rawBatches = await db.queryAll(
    `SELECT b.id_batch, b.id_gudang, g.nama_gudang,
            b.id_komoditas, k.nama_komoditas, k.punya_kedaluwarsa, k.ambang_menipis,
            kat.id_kategori, kat.nama_kategori, s.nama_satuan,
            b.kode_donasi, b.asal_stok, b.tgl_masuk, b.tgl_kedaluwarsa,
            b.jumlah_awal, b.jumlah_sisa, b.status
     FROM batch_stok b
     JOIN gudang g ON g.id_gudang = b.id_gudang
     JOIN komoditas k ON k.id_komoditas = b.id_komoditas
     JOIN kategori_komoditas kat ON kat.id_kategori = k.id_kategori
     JOIN satuan s ON s.id_satuan = k.id_satuan
     WHERE ${gudangWhere}
     ORDER BY (b.tgl_kedaluwarsa IS NULL) ASC, b.tgl_kedaluwarsa ASC, b.tgl_masuk ASC, b.id_batch ASC`,
    params
  );

  // Agregasi stok tersedia (non-expired) per (id_gudang, id_komoditas)
  const stockMap = new Map();
  const seenPairs = new Map();

  const nearExpiry = [];
  const expiredPendingDisposal = [];

  for (const b of rawBatches) {
    const sisa = Number(b.jumlah_sisa || 0);
    const dl = daysUntil(b.tgl_kedaluwarsa);
    const isExpiredByDate = dl !== null && dl < 0;
    const isExpired = b.status === 'kedaluwarsa' || isExpiredByDate;
    const isAvailable = b.status === 'tersedia' && !isExpiredByDate;

    const pairKey = `${b.id_gudang}::${b.id_komoditas}`;
    if (!seenPairs.has(pairKey)) {
      seenPairs.set(pairKey, {
        id_gudang: b.id_gudang,
        nama_gudang: b.nama_gudang,
        id_komoditas: b.id_komoditas,
        nama_komoditas: b.nama_komoditas,
        id_kategori: b.id_kategori,
        nama_kategori: b.nama_kategori,
        nama_satuan: b.nama_satuan,
        ambang_menipis: Number(b.ambang_menipis),
      });
    }

    if (isAvailable) {
      stockMap.set(pairKey, (stockMap.get(pairKey) || 0) + sisa);
      if (dl !== null && dl >= 0 && dl <= nearExpiryDays && sisa > 0) {
        nearExpiry.push({
          id_batch: b.id_batch,
          id_gudang: b.id_gudang,
          nama_gudang: b.nama_gudang,
          id_komoditas: b.id_komoditas,
          nama_komoditas: b.nama_komoditas,
          id_kategori: b.id_kategori,
          nama_kategori: b.nama_kategori,
          nama_satuan: b.nama_satuan,
          jumlah_sisa: sisa,
          tgl_masuk: b.tgl_masuk,
          tgl_kedaluwarsa: b.tgl_kedaluwarsa,
          days_left: dl,
          asal_stok: b.asal_stok,
          kode_donasi: b.kode_donasi,
          jenis_peringatan: 'hampir_kedaluwarsa',
        });
      }
    } else if (isExpired && sisa > 0) {
      expiredPendingDisposal.push({
        id_batch: b.id_batch,
        id_gudang: b.id_gudang,
        nama_gudang: b.nama_gudang,
        id_komoditas: b.id_komoditas,
        nama_komoditas: b.nama_komoditas,
        id_kategori: b.id_kategori,
        nama_kategori: b.nama_kategori,
        nama_satuan: b.nama_satuan,
        jumlah_sisa: sisa,
        tgl_masuk: b.tgl_masuk,
        tgl_kedaluwarsa: b.tgl_kedaluwarsa,
        days_left: dl,
        asal_stok: b.asal_stok,
        kode_donasi: b.kode_donasi,
        jenis_peringatan: 'kedaluwarsa',
      });
    }
  }

  let lowStock = [];
  for (const [pairKey, meta] of seenPairs.entries()) {
    const total = stockMap.get(pairKey) || 0;
    if (total <= meta.ambang_menipis) {
      lowStock.push({
        ...meta,
        total_stok_tersedia: total,
        selisih_ambang: total - meta.ambang_menipis,
        jenis_peringatan: 'menipis',
      });
    }
  }

  // Sort: paling kritis dulu
  lowStock.sort(
    (a, b) => a.total_stok_tersedia - b.total_stok_tersedia || a.nama_komoditas.localeCompare(b.nama_komoditas)
  );
  nearExpiry.sort((a, b) => a.days_left - b.days_left || a.id_batch.localeCompare(b.id_batch));
  expiredPendingDisposal.sort(
    (a, b) => (a.days_left ?? -9999) - (b.days_left ?? -9999) || a.id_batch.localeCompare(b.id_batch)
  );

  let filteredLow = lowStock;
  let filteredNear = nearExpiry;
  let filteredExp = expiredPendingDisposal;

  if (filters.category && filters.category !== 'semua') {
    const cat = String(filters.category).trim().toLowerCase();
    filteredLow = filteredLow.filter((x) => x.nama_kategori.toLowerCase() === cat);
    filteredNear = filteredNear.filter((x) => x.nama_kategori.toLowerCase() === cat);
    filteredExp = filteredExp.filter((x) => x.nama_kategori.toLowerCase() === cat);
  }

  if (filters.search && String(filters.search).trim()) {
    const q = String(filters.search).trim().toLowerCase();
    const match = (x) =>
      String(x.nama_komoditas || '').toLowerCase().includes(q) ||
      String(x.nama_gudang || '').toLowerCase().includes(q) ||
      String(x.id_gudang || '').toLowerCase().includes(q) ||
      String(x.id_komoditas || '').toLowerCase().includes(q) ||
      String(x.id_batch || '').toLowerCase().includes(q) ||
      String(x.nama_kategori || '').toLowerCase().includes(q);
    filteredLow = filteredLow.filter(match);
    filteredNear = filteredNear.filter(match);
    filteredExp = filteredExp.filter(match);
  }

  if (filters.type && filters.type !== 'semua') {
    const t = String(filters.type).trim().toLowerCase();
    if (t === 'menipis') {
      filteredNear = [];
      filteredExp = [];
    } else if (t === 'hampir_kedaluwarsa') {
      filteredLow = [];
      filteredExp = [];
    } else if (t === 'kedaluwarsa') {
      filteredLow = [];
      filteredNear = [];
    }
  }

  const affectedWarehouses = new Set([
    ...filteredLow.map((x) => x.id_gudang),
    ...filteredNear.map((x) => x.id_gudang),
    ...filteredExp.map((x) => x.id_gudang),
  ]);

  return {
    as_of: todayStr,
    ambang_hampir_kedaluwarsa_hari: nearExpiryDays,
    lowStock: filteredLow,
    nearExpiry: filteredNear,
    expiredPendingDisposal: filteredExp,
    summary: {
      low_stock_count: filteredLow.length,
      near_expiry_count: filteredNear.length,
      expired_count: filteredExp.length,
      affected_warehouses_count: affectedWarehouses.size,
      total_alerts: filteredLow.length + filteredNear.length + filteredExp.length,
    },
  };
}

/**
 * Deduplikasi notifikasi 'peringatan_stok' per penerima dalam hari yang sama
 * selama notifikasi bertag sama masih belum dibaca.
 */
async function sendAlertOnce(tx, { idAkunPenerima, tag, pesan, todayStr }) {
  const existing = await tx.queryOne(
    `SELECT id_notifikasi
     FROM notifikasi
     WHERE id_akun_penerima = ?
       AND jenis_notifikasi = 'peringatan_stok'
       AND is_dibaca = 0
       AND waktu_kirim LIKE ?
       AND pesan LIKE ?
     LIMIT 1`,
    [idAkunPenerima, `${todayStr}%`, `%${tag}%`]
  );
  if (existing) return null;

  return sendNotification(tx, {
    idAkunPenerima,
    jenisNotifikasi: 'peringatan_stok',
    pesan,
  });
}

/**
 * BR-17 & BR-18: Evaluasi ulang alert stok di gudang (atau semua gudang jika null)
 * lalu kirim notifikasi ke petugas gudang terkait dan seluruh admin aktif.
 */
export async function evaluateAndNotifyStockAlerts(tx, options = {}) {
  const { idGudang = null, idKomoditas = null, todayStr = todayDateStr() } = options;
  const alerts = await computeStockAlerts(tx, { idGudang, todayStr });

  const admins = await tx.queryAll(
    `SELECT id_akun FROM akun WHERE peran = 'admin' AND is_aktif = 1`
  );
  const adminIds = admins.map((a) => a.id_akun);

  // Cache petugas gudang aktif per id_gudang
  const officersByGudang = new Map();
  async function getRecipients(targetGudangId) {
    if (!officersByGudang.has(targetGudangId)) {
      const officers = await tx.queryAll(
        `SELECT id_akun FROM akun WHERE peran = 'petugas_gudang' AND id_gudang = ? AND is_aktif = 1`,
        [targetGudangId]
      );
      officersByGudang.set(
        targetGudangId,
        officers.map((o) => o.id_akun)
      );
    }
    return [...new Set([...officersByGudang.get(targetGudangId), ...adminIds])];
  }

  let sentCount = 0;

  for (const ls of alerts.lowStock) {
    if (idKomoditas && ls.id_komoditas !== idKomoditas) continue;
    const tag = `[${ls.id_gudang}][${ls.id_komoditas}]`;
    const pesan = `${tag} Stok menipis di ${ls.nama_gudang}: ${ls.nama_komoditas} tersisa ${ls.total_stok_tersedia} ${ls.nama_satuan} (ambang ${ls.ambang_menipis}).`;
    const recipients = await getRecipients(ls.id_gudang);
    for (const idAkunPenerima of recipients) {
      const created = await sendAlertOnce(tx, { idAkunPenerima, tag, pesan, todayStr });
      if (created) sentCount += 1;
    }
  }

  for (const ne of alerts.nearExpiry) {
    if (idKomoditas && ne.id_komoditas !== idKomoditas) continue;
    const tag = `[${ne.id_gudang}][${ne.id_batch}]`;
    const pesan = `${tag} Batch hampir kedaluwarsa di ${ne.nama_gudang}: ${ne.nama_komoditas} sisa ${ne.jumlah_sisa} ${ne.nama_satuan}, exp ${ne.tgl_kedaluwarsa} (${ne.days_left} hari lagi).`;
    const recipients = await getRecipients(ne.id_gudang);
    for (const idAkunPenerima of recipients) {
      const created = await sendAlertOnce(tx, { idAkunPenerima, tag, pesan, todayStr });
      if (created) sentCount += 1;
    }
  }

  for (const exp of alerts.expiredPendingDisposal) {
    if (idKomoditas && exp.id_komoditas !== idKomoditas) continue;
    const tag = `[${exp.id_gudang}][${exp.id_batch}][EXP]`;
    const pesan = `${tag} Batch kedaluwarsa wajib disposal di ${exp.nama_gudang}: ${exp.nama_komoditas} sisa ${exp.jumlah_sisa} ${exp.nama_satuan} (exp ${exp.tgl_kedaluwarsa}).`;
    const recipients = await getRecipients(exp.id_gudang);
    for (const idAkunPenerima of recipients) {
      const created = await sendAlertOnce(tx, { idAkunPenerima, tag, pesan, todayStr });
      if (created) sentCount += 1;
    }
  }

  return { sentCount, summary: alerts.summary };
}

/**
 * Data lengkap panel Peringatan Stok Admin (lintas seluruh gudang aktif).
 */
export async function getAdminStockAlertsOverview(filters = {}) {
  const [alerts, warehouses, commodities, settingRow] = await Promise.all([
    computeStockAlerts(
      { queryAll, queryOne },
      { idGudang: filters.id_gudang || null, filters }
    ),
    queryAll(`SELECT id_gudang, nama_gudang, alamat FROM gudang WHERE is_aktif = 1 ORDER BY id_gudang`),
    queryAll(
      `SELECT k.id_komoditas, k.nama_komoditas, k.ambang_menipis, k.punya_kedaluwarsa,
              kat.nama_kategori, s.nama_satuan
       FROM komoditas k
       JOIN kategori_komoditas kat ON kat.id_kategori = k.id_kategori
       JOIN satuan s ON s.id_satuan = k.id_satuan
       ORDER BY k.id_komoditas`
    ),
    queryOne(
      `SELECT kunci_pengaturan, nilai_pengaturan, deskripsi, diperbarui_pada
       FROM pengaturan_sistem
       WHERE kunci_pengaturan = 'ambang_hampir_kedaluwarsa_hari'`
    ),
  ]);

  const categories = [...new Set(commodities.map((c) => c.nama_kategori))];

  return {
    ...alerts,
    warehouses,
    categories,
    commodities: commodities.map((c) => ({
      ...c,
      ambang_menipis: Number(c.ambang_menipis),
      punya_kedaluwarsa: Number(c.punya_kedaluwarsa) === 1,
    })),
    setting: settingRow
      ? {
          ...settingRow,
          nilai_pengaturan: Number(settingRow.nilai_pengaturan),
        }
      : {
          kunci_pengaturan: 'ambang_hampir_kedaluwarsa_hari',
          nilai_pengaturan: alerts.ambang_hampir_kedaluwarsa_hari,
          deskripsi: 'Batas sisa masa simpan (hari) untuk status hampir kedaluwarsa',
          diperbarui_pada: null,
        },
  };
}

/**
 * Admin mengubah ambang stok menipis per komoditas (BR-17), catat audit log, & evaluasi ulang.
 */
export async function updateCommodityThreshold(adminUser, idKomoditas, ambangMenipis) {
  return withTransaction(async (tx) => {
    const existing = await tx.queryOne(
      `SELECT k.*, s.nama_satuan FROM komoditas k JOIN satuan s ON s.id_satuan = k.id_satuan WHERE k.id_komoditas = ?`,
      [idKomoditas]
    );
    if (!existing) throw httpError('Komoditas tidak ditemukan', 404);

    const oldVal = Number(existing.ambang_menipis);
    const newVal = Number(ambangMenipis);

    await tx.executeSql(`UPDATE komoditas SET ambang_menipis = ? WHERE id_komoditas = ?`, [
      newVal,
      idKomoditas,
    ]);

    const auditId = await writeAuditLog(tx, {
      idAkun: adminUser.id_akun,
      namaTabel: 'komoditas',
      idRecord: idKomoditas,
      aksi: 'UPDATE',
      nilaiLama: `ambang_menipis=${oldVal}`,
      nilaiBaru: `ambang_menipis=${newVal} (${existing.nama_komoditas})`,
    });

    const evalRes = await evaluateAndNotifyStockAlerts(tx, {
      idKomoditas,
      triggerSource: 'ubah_ambang_komoditas',
    });

    return {
      id_komoditas: idKomoditas,
      nama_komoditas: existing.nama_komoditas,
      ambang_menipis_lama: oldVal,
      ambang_menipis_baru: newVal,
      audit_id: auditId,
      notifications_sent: evalRes.sentCount,
      summary: evalRes.summary,
    };
  });
}

/**
 * Admin mengubah ambang hampir kedaluwarsa global (BR-17), catat audit log, & evaluasi ulang.
 */
export async function updateNearExpirySetting(adminUser, days) {
  return withTransaction(async (tx) => {
    const key = 'ambang_hampir_kedaluwarsa_hari';
    const existing = await tx.queryOne(
      `SELECT * FROM pengaturan_sistem WHERE kunci_pengaturan = ?`,
      [key]
    );
    const oldVal = existing ? Number(existing.nilai_pengaturan) : 30;
    const newVal = Number(days);
    const nowStr = nowDateTimeStr();

    if (existing) {
      await tx.executeSql(
        `UPDATE pengaturan_sistem
         SET nilai_pengaturan = ?, diubah_oleh = ?, diperbarui_pada = ?
         WHERE kunci_pengaturan = ?`,
        [String(newVal), adminUser.id_akun, nowStr, key]
      );
    } else {
      await tx.executeSql(
        `INSERT INTO pengaturan_sistem (kunci_pengaturan, nilai_pengaturan, deskripsi, diubah_oleh, diperbarui_pada)
         VALUES (?, ?, 'Batas sisa masa simpan (hari) untuk status hampir kedaluwarsa', ?, ?)`,
        [key, String(newVal), adminUser.id_akun, nowStr]
      );
    }

    const auditId = await writeAuditLog(tx, {
      idAkun: adminUser.id_akun,
      namaTabel: 'pengaturan_sistem',
      idRecord: key,
      aksi: existing ? 'UPDATE' : 'INSERT',
      nilaiLama: existing ? `nilai=${oldVal}` : null,
      nilaiBaru: `nilai=${newVal} hari`,
    });

    const evalRes = await evaluateAndNotifyStockAlerts(tx, {
      triggerSource: 'ubah_ambang_kedaluwarsa',
    });

    return {
      kunci_pengaturan: key,
      nilai_lama: oldVal,
      nilai_baru: newVal,
      diperbarui_pada: nowStr,
      audit_id: auditId,
      notifications_sent: evalRes.sentCount,
      summary: evalRes.summary,
    };
  });
}
