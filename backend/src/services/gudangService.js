import { queryAll, queryOne, withTransaction } from '../config/db.js';
import {
  daysUntil,
  getSettingNumber,
  nextPrefixedId,
  notifyActiveAdmins,
  nowDateTimeStr,
  sendNotification,
  todayDateStr,
  writeAuditLog,
} from './auditHelper.js';
import { computeStockAlerts, evaluateAndNotifyStockAlerts } from './stockAlertService.js';

function httpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * BR-15: Batch yang melewati tanggal kedaluwarsa otomatis ditandai 'kedaluwarsa'
 * dan tidak dihitung sebagai stok tersedia.
 */
export async function syncExpiredBatchesForWarehouse(idGudang, idActor = null) {
  const today = todayDateStr();
  const expiredRows = await queryAll(
    `SELECT id_batch, id_komoditas, jumlah_sisa, tgl_kedaluwarsa
     FROM batch_stok
     WHERE id_gudang = ? AND status = 'tersedia' AND tgl_kedaluwarsa IS NOT NULL AND tgl_kedaluwarsa < ?`,
    [idGudang, today]
  );

  if (expiredRows.length === 0) return [];

  await withTransaction(async (tx) => {
    for (const row of expiredRows) {
      await tx.executeSql(`UPDATE batch_stok SET status = 'kedaluwarsa' WHERE id_batch = ?`, [
        row.id_batch,
      ]);
      if (idActor) {
        await writeAuditLog(tx, {
          idAkun: idActor,
          namaTabel: 'batch_stok',
          idRecord: row.id_batch,
          aksi: 'UPDATE',
          nilaiLama: `status=tersedia, sisa=${row.jumlah_sisa}`,
          nilaiBaru: `status=kedaluwarsa (otomatis melewati exp ${row.tgl_kedaluwarsa}, wajib disposal)`,
        });
      }
    }
    // BR-17 & BR-18: batch expired dapat menurunkan total stok tersedia <= ambang
    await evaluateAndNotifyStockAlerts(tx, {
      idGudang,
      triggerSource: 'sync_expired',
    });
  });

  return expiredRows;
}

/**
 * Menghitung alokasi otomatis FEFO (kedaluwarsa terdekat dulu, jika sama tanggal masuk lebih awal)
 * atau FIFO (untuk komoditas tanpa kedaluwarsa), mengecualikan batch kedaluwarsa (BR-32).
 */
export async function computeAutoFefoAllocation(db, idGudang, idKomoditas, requestedQty) {
  const today = todayDateStr();
  const availableBatches = await db.queryAll(
    `SELECT b.*, k.nama_komoditas, k.punya_kedaluwarsa, s.nama_satuan
     FROM batch_stok b
     JOIN komoditas k ON k.id_komoditas = b.id_komoditas
     JOIN satuan s ON s.id_satuan = k.id_satuan
     WHERE b.id_gudang = ?
       AND b.id_komoditas = ?
       AND b.status = 'tersedia'
       AND b.jumlah_sisa > 0
       AND (b.tgl_kedaluwarsa IS NULL OR b.tgl_kedaluwarsa >= ?)
     ORDER BY (b.tgl_kedaluwarsa IS NULL) ASC, b.tgl_kedaluwarsa ASC, b.tgl_masuk ASC, b.id_batch ASC`,
    [idGudang, idKomoditas, today]
  );

  const totalAvailable = availableBatches.reduce((sum, b) => sum + Number(b.jumlah_sisa), 0);
  const allocations = [];
  let remaining = Number(requestedQty);

  for (const b of availableBatches) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, Number(b.jumlah_sisa));
    if (take > 0) {
      allocations.push({
        id_batch: b.id_batch,
        jumlah_dikirim: take,
        jumlah_sisa_batch: Number(b.jumlah_sisa),
        tgl_masuk: b.tgl_masuk,
        tgl_kedaluwarsa: b.tgl_kedaluwarsa,
        days_left: daysUntil(b.tgl_kedaluwarsa),
        asal_stok: b.asal_stok,
        kode_donasi: b.kode_donasi,
      });
      remaining -= take;
    }
  }

  return {
    method: availableBatches[0]?.punya_kedaluwarsa === 0 ? 'FIFO' : 'FEFO',
    totalAvailable,
    allocatedTotal: Number(requestedQty) - remaining,
    shortfall: Math.max(0, remaining),
    allocations,
    availableBatches: availableBatches.map((b) => ({
      id_batch: b.id_batch,
      jumlah_sisa: Number(b.jumlah_sisa),
      tgl_masuk: b.tgl_masuk,
      tgl_kedaluwarsa: b.tgl_kedaluwarsa,
      days_left: daysUntil(b.tgl_kedaluwarsa),
      asal_stok: b.asal_stok,
      kode_donasi: b.kode_donasi,
    })),
  };
}

function isAllocationOverride(autoAllocs, manualAllocs) {
  if (autoAllocs.length !== manualAllocs.length) return true;
  const autoMap = new Map(autoAllocs.map((a) => [a.id_batch, Number(a.jumlah_dikirim)]));
  for (const m of manualAllocs) {
    if (autoMap.get(m.id_batch) !== Number(m.jumlah_dikirim)) return true;
  }
  return false;
}

export async function getGudangDashboard(user, filters = {}) {
  const idGudang = user.id_gudang;
  await syncExpiredBatchesForWarehouse(idGudang, user.id_akun);

  const nearExpiryDays = await getSettingNumber(
    { queryOne },
    'ambang_hampir_kedaluwarsa_hari',
    30
  );

  const [
    gudang,
    rawBatches,
    commodities,
    verifiedDonations,
    otherWarehouses,
    admins,
    adjustments,
    notifications,
  ] = await Promise.all([
    queryOne('SELECT * FROM gudang WHERE id_gudang = ?', [idGudang]),
    queryAll(
      `SELECT b.*, k.nama_komoditas, k.punya_kedaluwarsa, k.ambang_menipis,
              kat.id_kategori, kat.nama_kategori, s.nama_satuan,
              a.nama_lengkap AS nama_petugas_catat
       FROM batch_stok b
       JOIN komoditas k ON k.id_komoditas = b.id_komoditas
       JOIN kategori_komoditas kat ON kat.id_kategori = k.id_kategori
       JOIN satuan s ON s.id_satuan = k.id_satuan
       JOIN akun a ON a.id_akun = b.id_petugas_catat
       WHERE b.id_gudang = ?
       ORDER BY (b.tgl_kedaluwarsa IS NULL) ASC, b.tgl_kedaluwarsa ASC, b.tgl_masuk ASC`,
      [idGudang]
    ),
    queryAll(
      `SELECT k.*, kat.nama_kategori, s.nama_satuan
       FROM komoditas k
       JOIN kategori_komoditas kat ON kat.id_kategori = k.id_kategori
       JOIN satuan s ON s.id_satuan = k.id_satuan
       ORDER BY k.id_komoditas`
    ),
    queryAll(
      `SELECT d.kode_donasi, d.id_komoditas, d.jumlah, d.perkiraan_kedaluwarsa, d.jadwal_antar,
              d.is_anonim, a.nama_lengkap AS nama_donatur, k.nama_komoditas, s.nama_satuan,
              bnc.nama_bencana
       FROM donasi d
       JOIN akun a ON a.id_akun = d.id_donatur
       JOIN komoditas k ON k.id_komoditas = d.id_komoditas
       JOIN satuan s ON s.id_satuan = k.id_satuan
       JOIN bencana bnc ON bnc.id_bencana = d.id_bencana
       WHERE d.status = 'diverifikasi'
       ORDER BY d.jadwal_antar ASC, d.tgl_pengajuan ASC`
    ),
    queryAll(
      `SELECT id_gudang, nama_gudang, alamat, kapasitas_unit
       FROM gudang
       WHERE is_aktif = 1 AND id_gudang != ?
       ORDER BY id_gudang`,
      [idGudang]
    ),
    queryAll(
      `SELECT id_akun, nama_lengkap, email FROM akun WHERE peran = 'admin' AND is_aktif = 1 ORDER BY id_akun`
    ),
    queryAll(
      `SELECT ps.*, b.id_komoditas, k.nama_komoditas, s.nama_satuan, a.nama_lengkap AS nama_petugas
       FROM penyesuaian_stok ps
       JOIN batch_stok b ON b.id_batch = ps.id_batch
       JOIN komoditas k ON k.id_komoditas = b.id_komoditas
       JOIN satuan s ON s.id_satuan = k.id_satuan
       JOIN akun a ON a.id_akun = ps.id_petugas
       WHERE b.id_gudang = ?
       ORDER BY ps.tgl_penyesuaian DESC
       LIMIT 30`,
      [idGudang]
    ),
    queryAll(
      `SELECT * FROM notifikasi WHERE id_akun_penerima = ? ORDER BY waktu_kirim DESC LIMIT 20`,
      [user.id_akun]
    ),
  ]);

  if (!gudang) throw httpError('Gudang tidak ditemukan', 404);

  // Aggregate available stock per commodity in own warehouse
  const stockByCommodity = new Map();
  let totalStokTersedia = 0;

  for (const b of rawBatches) {
    const sisa = Number(b.jumlah_sisa || 0);
    if (b.status === 'tersedia') {
      totalStokTersedia += sisa;
      stockByCommodity.set(
        b.id_komoditas,
        (stockByCommodity.get(b.id_komoditas) || 0) + sisa
      );
    }
  }

  const commoditySummary = [];
  const lowStockAlerts = [];
  const seenCommodityIds = new Set(rawBatches.map((b) => b.id_komoditas));

  for (const c of commodities) {
    if (!seenCommodityIds.has(c.id_komoditas)) continue;
    const total = stockByCommodity.get(c.id_komoditas) || 0;
    const isLow = total <= Number(c.ambang_menipis);
    const entry = {
      id_komoditas: c.id_komoditas,
      nama_komoditas: c.nama_komoditas,
      nama_kategori: c.nama_kategori,
      nama_satuan: c.nama_satuan,
      total_stok_tersedia: total,
      ambang_menipis: Number(c.ambang_menipis),
      is_low_stock: isLow,
    };
    commoditySummary.push(entry);
    if (isLow) lowStockAlerts.push(entry);
  }

  const enrichedBatches = rawBatches.map((b) => {
    const dl = daysUntil(b.tgl_kedaluwarsa);
    const isExpired = b.status === 'kedaluwarsa' || (dl !== null && dl < 0);
    const isNearExpiry = b.status === 'tersedia' && dl !== null && dl >= 0 && dl <= nearExpiryDays;
    const totalCommStock = stockByCommodity.get(b.id_komoditas) || 0;
    const isLowStock = b.status === 'tersedia' && totalCommStock <= Number(b.ambang_menipis);
    return {
      ...b,
      jumlah_awal: Number(b.jumlah_awal),
      jumlah_sisa: Number(b.jumlah_sisa),
      ambang_menipis: Number(b.ambang_menipis),
      punya_kedaluwarsa: Number(b.punya_kedaluwarsa) === 1,
      days_left: dl,
      is_expired: isExpired,
      is_near_expiry: isNearExpiry,
      is_low_stock: isLowStock,
    };
  });

  const nearExpiryAlerts = enrichedBatches.filter((b) => b.is_near_expiry && b.jumlah_sisa > 0);
  const expiredPendingDisposal = enrichedBatches.filter((b) => b.status === 'kedaluwarsa' && b.jumlah_sisa > 0);

  // Optional server-side search / filter / sort on batches
  let filteredBatches = enrichedBatches;
  if (filters.search) {
    const q = String(filters.search).trim().toLowerCase();
    filteredBatches = filteredBatches.filter(
      (b) =>
        b.id_batch.toLowerCase().includes(q) ||
        b.nama_komoditas.toLowerCase().includes(q) ||
        b.nama_kategori.toLowerCase().includes(q) ||
        String(b.kode_donasi || '').toLowerCase().includes(q)
    );
  }
  if (filters.category && filters.category !== 'semua') {
    filteredBatches = filteredBatches.filter((b) => b.nama_kategori === filters.category);
  }
  if (filters.status && filters.status !== 'semua') {
    if (filters.status === 'hampir_kedaluwarsa') {
      filteredBatches = filteredBatches.filter((b) => b.is_near_expiry);
    } else if (filters.status === 'menipis') {
      filteredBatches = filteredBatches.filter((b) => b.is_low_stock);
    } else {
      filteredBatches = filteredBatches.filter((b) => b.status === filters.status);
    }
  }

  const sortBy = filters.sortBy || 'fefo';
  const sortDir = filters.sortDir === 'desc' ? -1 : 1;
  if (sortBy === 'stok') {
    filteredBatches = [...filteredBatches].sort((a, b) => (a.jumlah_sisa - b.jumlah_sisa) * sortDir);
  } else if (sortBy === 'nama') {
    filteredBatches = [...filteredBatches].sort(
      (a, b) => a.nama_komoditas.localeCompare(b.nama_komoditas) * sortDir
    );
  } else if (sortBy === 'tgl_masuk') {
    filteredBatches = [...filteredBatches].sort(
      (a, b) => a.tgl_masuk.localeCompare(b.tgl_masuk) * sortDir
    );
  }

  const centralAlerts = await computeStockAlerts(
    { queryAll, queryOne },
    { idGudang }
  );

  const kapasitasMax = Number(gudang.kapasitas_unit);
  const kapasitasTersisa = Math.max(0, kapasitasMax - totalStokTersedia);

  return {
    gudang: {
      ...gudang,
      kapasitas_unit: kapasitasMax,
      total_stok_tersedia: totalStokTersedia,
      kapasitas_tersisa: kapasitasTersisa,
      kapasitas_persen: Math.min(100, Math.round((totalStokTersedia / kapasitasMax) * 100)),
    },
    settings: {
      ambang_hampir_kedaluwarsa_hari: centralAlerts.ambang_hampir_kedaluwarsa_hari,
    },
    alerts: {
      lowStock: centralAlerts.lowStock,
      nearExpiry: centralAlerts.nearExpiry,
      expiredPendingDisposal: centralAlerts.expiredPendingDisposal,
      summary: centralAlerts.summary,
    },
    commoditySummary,
    batches: filteredBatches,
    verifiedDonations,
    commodities,
    otherWarehouses,
    admins,
    adjustments,
    notifications,
  };
}

export async function recordIncomingBatch(user, payload) {
  const idGudang = user.id_gudang;
  const today = todayDateStr();

  return withTransaction(async (tx) => {
    const gudang = await tx.queryOne('SELECT * FROM gudang WHERE id_gudang = ? AND is_aktif = 1', [
      idGudang,
    ]);
    if (!gudang) throw httpError('Gudang tidak aktif atau tidak ditemukan (BR-03)', 403);

    const komoditas = await tx.queryOne(
      `SELECT k.*, s.nama_satuan FROM komoditas k JOIN satuan s ON s.id_satuan = k.id_satuan WHERE k.id_komoditas = ?`,
      [payload.id_komoditas]
    );
    if (!komoditas) throw httpError('Komoditas tidak ditemukan', 404);

    // BR-07: Total stok tersedia di gudang tidak boleh melebihi kapasitas
    const capRow = await tx.queryOne(
      `SELECT COALESCE(SUM(jumlah_sisa), 0) AS total FROM batch_stok WHERE id_gudang = ? AND status = 'tersedia'`,
      [idGudang]
    );
    const currentTotal = Number(capRow?.total || 0);
    if (currentTotal + payload.jumlah > Number(gudang.kapasitas_unit)) {
      const sisaCap = Math.max(0, Number(gudang.kapasitas_unit) - currentTotal);
      throw httpError(
        `Melebihi kapasitas gudang (BR-07). Sisa kapasitas ${gudang.nama_gudang}: ${sisaCap} unit, diminta masuk: ${payload.jumlah} unit.`
      );
    }

    // BR-12: Tanggal kedaluwarsa wajib untuk komoditas yang punya kedaluwarsa, >= tgl_masuk, dan belum kedaluwarsa
    let tglKedaluwarsa = payload.tgl_kedaluwarsa || null;
    if (Number(komoditas.punya_kedaluwarsa) === 1) {
      if (!tglKedaluwarsa) {
        throw httpError(`Tanggal kedaluwarsa wajib diisi untuk komoditas ${komoditas.nama_komoditas} (BR-12)`);
      }
      if (tglKedaluwarsa < payload.tgl_masuk) {
        throw httpError('Tanggal kedaluwarsa tidak boleh lebih awal dari tanggal masuk (BR-12)');
      }
      if (tglKedaluwarsa < today) {
        throw httpError('Barang yang sudah kedaluwarsa tidak boleh dicatat masuk (BR-12)');
      }
    } else {
      tglKedaluwarsa = null;
    }

    // BR-11 & BR-21: Asal batch pengadaan atau donasi terverifikasi
    let kodeDonasi = null;
    let linkedDonation = null;
    if (payload.asal_stok === 'donasi') {
      if (!payload.kode_donasi) {
        throw httpError('Kode donasi wajib dipilih untuk stok masuk asal donasi (BR-11)');
      }
      linkedDonation = await tx.queryOne(
        `SELECT * FROM donasi WHERE kode_donasi = ?`,
        [payload.kode_donasi]
      );
      if (!linkedDonation) throw httpError('Kode donasi tidak ditemukan', 404);
      if (linkedDonation.status !== 'diverifikasi') {
        throw httpError(
          `Donasi ${linkedDonation.kode_donasi} berstatus '${linkedDonation.status}' — hanya donasi 'diverifikasi' yang boleh masuk stok (BR-11)`
        );
      }
      if (linkedDonation.id_komoditas !== payload.id_komoditas) {
        throw httpError('Komoditas batch harus sama dengan komoditas pada donasi terverifikasi (BR-11)');
      }
      kodeDonasi = linkedDonation.kode_donasi;
    }

    const idBatch = await nextPrefixedId(tx, 'batch_stok', 'id_batch', 'BTH-', 3);
    await tx.executeSql(
      `INSERT INTO batch_stok
       (id_batch, id_gudang, id_komoditas, kode_donasi, id_petugas_catat, asal_stok, tgl_masuk, tgl_kedaluwarsa, jumlah_awal, jumlah_sisa, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'tersedia')`,
      [
        idBatch,
        idGudang,
        payload.id_komoditas,
        kodeDonasi,
        user.id_akun,
        payload.asal_stok,
        payload.tgl_masuk,
        tglKedaluwarsa,
        payload.jumlah,
        payload.jumlah,
      ]
    );

    const auditId = await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'batch_stok',
      idRecord: idBatch,
      aksi: 'INSERT',
      nilaiLama: null,
      nilaiBaru: `${idGudang}, ${payload.id_komoditas} (${komoditas.nama_komoditas}), asal=${payload.asal_stok}${kodeDonasi ? `(${kodeDonasi})` : ''}, jumlah=${payload.jumlah} ${komoditas.nama_satuan}, exp=${tglKedaluwarsa || 'non-exp'}`,
    });

    if (linkedDonation) {
      await tx.executeSql(`UPDATE donasi SET status = 'masuk gudang' WHERE kode_donasi = ?`, [
        kodeDonasi,
      ]);
      await writeAuditLog(tx, {
        idAkun: user.id_akun,
        namaTabel: 'donasi',
        idRecord: kodeDonasi,
        aksi: 'UPDATE',
        nilaiLama: 'status=diverifikasi',
        nilaiBaru: `status=masuk gudang (${idBatch} di ${gudang.nama_gudang})`,
      });
      await sendNotification(tx, {
        idAkunPenerima: linkedDonation.id_donatur,
        jenisNotifikasi: 'status_donasi',
        pesan: `Donasi ${kodeDonasi} (${payload.jumlah} ${komoditas.nama_satuan} ${komoditas.nama_komoditas}) telah diterima dan masuk ${gudang.nama_gudang} (${idBatch})`,
      });
    }

    // BR-17 & BR-18: Cek jika batch baru langsung mendekati kedaluwarsa
    await evaluateAndNotifyStockAlerts(tx, {
      idGudang,
      idKomoditas: payload.id_komoditas,
      triggerSource: 'batch_masuk',
    });

    return {
      id_batch: idBatch,
      id_gudang: idGudang,
      kode_donasi: kodeDonasi,
      audit_id: auditId,
    };
  });
}

export async function getApprovedRequestsForGudang(user) {
  const idGudang = user.id_gudang;
  await syncExpiredBatchesForWarehouse(idGudang, user.id_akun);

  // BR-40: Urutkan sesuai urutan prioritas yang ditetapkan admin
  const rows = await queryAll(
    `SELECT pr.*, p.nama_posko, p.id_bencana, b.nama_bencana, b.lokasi AS lokasi_bencana,
            k.nama_komoditas, k.punya_kedaluwarsa, kat.nama_kategori, s.nama_satuan,
            (
              SELECT pp.urutan_prioritas_admin
              FROM penetapan_prioritas pp
              WHERE pp.id_posko = pr.id_posko AND pp.id_bencana = p.id_bencana
              ORDER BY pp.tgl_penetapan DESC
              LIMIT 1
            ) AS urutan_prioritas_admin,
            (
              SELECT COALESCE(SUM(ddb.jumlah_dikirim), 0)
              FROM distribusi dist
              JOIN distribusi_detail_batch ddb ON ddb.no_surat_jalan = dist.no_surat_jalan
              WHERE dist.id_permintaan = pr.id_permintaan
            ) AS total_dikirim
     FROM permintaan_posko pr
     JOIN posko p ON p.id_posko = pr.id_posko
     JOIN bencana b ON b.id_bencana = p.id_bencana
     JOIN komoditas k ON k.id_komoditas = pr.id_komoditas
     JOIN kategori_komoditas kat ON kat.id_kategori = k.id_kategori
     JOIN satuan s ON s.id_satuan = k.id_satuan
     WHERE pr.status IN ('disetujui', 'dipenuhi sebagian')
       AND p.is_aktif = 1
     ORDER BY (urutan_prioritas_admin IS NULL) ASC, urutan_prioritas_admin ASC, pr.tgl_pengajuan ASC`
  );

  const enriched = [];
  for (const r of rows) {
    const diminta = Number(r.jumlah_diminta);
    const dikirim = Number(r.total_dikirim || 0);
    const sisaDiminta = Math.max(0, diminta - dikirim);
    const fefo = await computeAutoFefoAllocation(
      { queryAll },
      idGudang,
      r.id_komoditas,
      Math.max(1, sisaDiminta)
    );
    enriched.push({
      ...r,
      jumlah_diminta: diminta,
      total_dikirim: dikirim,
      sisa_diminta: sisaDiminta,
      urutan_prioritas_admin: r.urutan_prioritas_admin ? Number(r.urutan_prioritas_admin) : null,
      stok_gudang_sendiri: fefo.totalAvailable,
      fefo_method: fefo.method,
      fefo_preview: sisaDiminta > 0 ? fefo.allocations : [],
    });
  }

  return enriched;
}

export async function previewFefoForGudang(user, payload) {
  await syncExpiredBatchesForWarehouse(user.id_gudang, user.id_akun);
  return computeAutoFefoAllocation({ queryAll }, user.id_gudang, payload.id_komoditas, payload.jumlah);
}

export async function createDistributionOrTransfer(user, payload) {
  const idGudangAsal = user.id_gudang;
  await syncExpiredBatchesForWarehouse(idGudangAsal, user.id_akun);

  return withTransaction(async (tx) => {
    const gudangAsal = await tx.queryOne(
      'SELECT * FROM gudang WHERE id_gudang = ? AND is_aktif = 1',
      [idGudangAsal]
    );
    if (!gudangAsal) throw httpError('Gudang asal tidak aktif', 403);

    let idKomoditas = payload.id_komoditas || null;
    let idPoskoTujuan = null;
    let idGudangTujuan = null;
    let idPermintaan = null;
    let idAdminPersetujuan = null;
    let reqRecord = null;
    let destinationLabel = '';

    if (payload.jenis_distribusi === 'permintaan_posko') {
      if (!payload.id_permintaan) {
        throw httpError('ID permintaan posko wajib diisi untuk distribusi ke posko');
      }
      reqRecord = await tx.queryOne(
        `SELECT pr.*, p.nama_posko, p.is_aktif AS posko_aktif
         FROM permintaan_posko pr
         JOIN posko p ON p.id_posko = pr.id_posko
         WHERE pr.id_permintaan = ?`,
        [payload.id_permintaan]
      );
      if (!reqRecord) throw httpError('Permintaan posko tidak ditemukan', 404);
      if (!['disetujui', 'dipenuhi sebagian'].includes(reqRecord.status)) {
        throw httpError(
          `Permintaan ${reqRecord.id_permintaan} berstatus '${reqRecord.status}' — hanya permintaan 'disetujui' atau 'dipenuhi sebagian' yang dapat didistribusikan`
        );
      }
      if (Number(reqRecord.posko_aktif) !== 1) {
        throw httpError('Posko tujuan sudah nonaktif (BR-03)');
      }

      const sentRow = await tx.queryOne(
        `SELECT COALESCE(SUM(ddb.jumlah_dikirim), 0) AS total
         FROM distribusi dist
         JOIN distribusi_detail_batch ddb ON ddb.no_surat_jalan = dist.no_surat_jalan
         WHERE dist.id_permintaan = ?`,
        [reqRecord.id_permintaan]
      );
      const sisaDisetujui = Number(reqRecord.jumlah_diminta) - Number(sentRow?.total || 0);
      if (sisaDisetujui <= 0) {
        throw httpError('Seluruh jumlah permintaan ini sudah dikirimkan');
      }
      if (payload.jumlah > sisaDisetujui) {
        throw httpError(
          `Jumlah dikirim (${payload.jumlah}) melebihi sisa permintaan disetujui (${sisaDisetujui}) (BR-31)`
        );
      }

      idPermintaan = reqRecord.id_permintaan;
      idKomoditas = reqRecord.id_komoditas;
      idPoskoTujuan = reqRecord.id_posko;
      destinationLabel = reqRecord.nama_posko;
    } else {
      // transfer_gudang (BR-30: butuh persetujuan admin!)
      if (!payload.id_gudang_tujuan) {
        throw httpError('Gudang tujuan wajib dipilih untuk transfer antar gudang');
      }
      if (payload.id_gudang_tujuan === idGudangAsal) {
        throw httpError('Gudang tujuan tidak boleh sama dengan gudang asal');
      }
      if (!idKomoditas) {
        throw httpError('Komoditas wajib dipilih untuk transfer antar gudang');
      }
      if (!payload.id_admin_persetujuan) {
        throw httpError('Transfer antar gudang di luar permintaan wajib mencantumkan persetujuan admin (BR-30)');
      }
      const adminRow = await tx.queryOne(
        `SELECT id_akun FROM akun WHERE id_akun = ? AND peran = 'admin' AND is_aktif = 1`,
        [payload.id_admin_persetujuan]
      );
      if (!adminRow) {
        throw httpError('Admin pemberi persetujuan transfer tidak valid atau nonaktif (BR-30)');
      }
      const destGudang = await tx.queryOne(
        `SELECT * FROM gudang WHERE id_gudang = ? AND is_aktif = 1`,
        [payload.id_gudang_tujuan]
      );
      if (!destGudang) {
        throw httpError('Gudang tujuan tidak ditemukan atau nonaktif (BR-03)', 404);
      }
      idGudangTujuan = destGudang.id_gudang;
      idAdminPersetujuan = adminRow.id_akun;
      destinationLabel = destGudang.nama_gudang;
    }

    const komoditas = await tx.queryOne(
      `SELECT k.*, s.nama_satuan FROM komoditas k JOIN satuan s ON s.id_satuan = k.id_satuan WHERE k.id_komoditas = ?`,
      [idKomoditas]
    );
    if (!komoditas) throw httpError('Komoditas tidak ditemukan', 404);

    // Compute pure FEFO/FIFO auto-allocation in own warehouse
    const autoFefo = await computeAutoFefoAllocation(tx, idGudangAsal, idKomoditas, payload.jumlah);
    if (autoFefo.totalAvailable < payload.jumlah) {
      throw httpError(
        `Stok tersedia ${komoditas.nama_komoditas} di ${gudangAsal.nama_gudang} hanya ${autoFefo.totalAvailable} ${komoditas.nama_satuan} (diminta ${payload.jumlah}) (BR-31)`
      );
    }

    let finalAllocations = autoFefo.allocations.map((a) => ({
      id_batch: a.id_batch,
      jumlah_dikirim: a.jumlah_dikirim,
    }));
    let isOverride = false;

    if (payload.allocations && payload.allocations.length > 0) {
      // Consolidate duplicate batch entries if any
      const merged = new Map();
      for (const item of payload.allocations) {
        merged.set(item.id_batch, (merged.get(item.id_batch) || 0) + Number(item.jumlah_dikirim));
      }
      finalAllocations = Array.from(merged.entries()).map(([id_batch, jumlah_dikirim]) => ({
        id_batch,
        jumlah_dikirim,
      }));

      const sumManual = finalAllocations.reduce((s, a) => s + a.jumlah_dikirim, 0);
      if (sumManual !== payload.jumlah) {
        throw httpError(
          `Total alokasi batch (${sumManual}) harus sama persis dengan jumlah dikirim (${payload.jumlah})`
        );
      }

      isOverride = isAllocationOverride(autoFefo.allocations, finalAllocations);
      if (isOverride && (!payload.alasan_override || payload.alasan_override.trim().length < 5)) {
        throw httpError(
          'Mengganti pilihan batch FEFO/FIFO wajib menyertakan alasan override minimal 5 karakter (BR-32)'
        );
      }
    }

    // Validate every selected batch belongs to own warehouse, is tersedia, not expired, and has enough stock
    const today = todayDateStr();
    const touchedDonations = new Set();
    const batchRecords = [];

    for (const alloc of finalAllocations) {
      const b = await tx.queryOne(
        `SELECT * FROM batch_stok WHERE id_batch = ? AND id_gudang = ?`,
        [alloc.id_batch, idGudangAsal]
      );
      if (!b) {
        throw httpError(`Batch ${alloc.id_batch} tidak ditemukan di gudang Anda (BR-02)`, 403);
      }
      if (b.id_komoditas !== idKomoditas) {
        throw httpError(`Batch ${alloc.id_batch} bukan untuk komoditas yang diminta`);
      }
      if (b.status !== 'tersedia' || (b.tgl_kedaluwarsa && b.tgl_kedaluwarsa < today)) {
        throw httpError(`Batch ${alloc.id_batch} sudah kedaluwarsa atau tidak tersedia (BR-32)`);
      }
      if (alloc.jumlah_dikirim > Number(b.jumlah_sisa)) {
        throw httpError(
          `Stok batch ${alloc.id_batch} tidak cukup (sisa ${b.jumlah_sisa}, diminta ${alloc.jumlah_dikirim}) (BR-14)`
        );
      }
      batchRecords.push({ batch: b, qty: alloc.jumlah_dikirim });
      if (b.kode_donasi) touchedDonations.add(b.kode_donasi);
    }

    // BR-33 & BR-34: Single atomic transaction creating Surat Jalan + detail + deducting stock
    const year = today.slice(0, 4);
    const noSuratJalan = await nextPrefixedId(tx, 'distribusi', 'no_surat_jalan', `SJ-${year}-`, 4);
    const nowStr = nowDateTimeStr();

    await tx.executeSql(
      `INSERT INTO distribusi
       (no_surat_jalan, id_permintaan, id_gudang_asal, id_posko_tujuan, id_gudang_tujuan, id_petugas_gudang, id_admin_persetujuan, jenis_distribusi, tgl_kirim, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'dikirim')`,
      [
        noSuratJalan,
        idPermintaan,
        idGudangAsal,
        idPoskoTujuan,
        idGudangTujuan,
        user.id_akun,
        idAdminPersetujuan,
        payload.jenis_distribusi,
        nowStr,
      ]
    );

    for (const { batch, qty } of batchRecords) {
      await tx.executeSql(
        `INSERT INTO distribusi_detail_batch (no_surat_jalan, id_batch, jumlah_dikirim, is_override_fefo, alasan_override)
         VALUES (?, ?, ?, ?, ?)`,
        [
          noSuratJalan,
          batch.id_batch,
          qty,
          isOverride ? 1 : 0,
          isOverride ? payload.alasan_override.trim() : null,
        ]
      );

      const sisaBaru = Number(batch.jumlah_sisa) - qty;
      const statusBaru = sisaBaru === 0 ? 'habis' : 'tersedia';
      await tx.executeSql(
        `UPDATE batch_stok SET jumlah_sisa = ?, status = ? WHERE id_batch = ?`,
        [sisaBaru, statusBaru, batch.id_batch]
      );
    }

    // Update permintaan_posko status when partially shipped (remains open until confirmed received!)
    if (reqRecord) {
      await tx.executeSql(
        `UPDATE permintaan_posko SET status = 'dipenuhi sebagian' WHERE id_permintaan = ? AND status = 'disetujui'`,
        [reqRecord.id_permintaan]
      );
    }

    // Audit log for distribution + override reason if applicable
    const batchSummaryStr = batchRecords.map((x) => `${x.batch.id_batch}:${x.qty}`).join(', ');
    const auditId = await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'distribusi',
      idRecord: noSuratJalan,
      aksi: 'INSERT',
      nilaiLama: isOverride
        ? `Rekomendasi ${autoFefo.method}=${autoFefo.allocations.map((a) => `${a.id_batch}:${a.jumlah_dikirim}`).join(',')}`
        : null,
      nilaiBaru: `${payload.jenis_distribusi} ${idGudangAsal}->${idPoskoTujuan || idGudangTujuan} (${destinationLabel}), batch=[${batchSummaryStr}]${isOverride ? ` [OVERRIDE: ${payload.alasan_override.trim()}]` : ''}`,
    });

    // BR-24: Update linked donations to 'didistribusikan' & notify donors
    for (const kodeDonasi of touchedDonations) {
      const don = await tx.queryOne('SELECT * FROM donasi WHERE kode_donasi = ?', [kodeDonasi]);
      if (don && don.status === 'masuk gudang') {
        await tx.executeSql(`UPDATE donasi SET status = 'didistribusikan' WHERE kode_donasi = ?`, [
          kodeDonasi,
        ]);
        await writeAuditLog(tx, {
          idAkun: user.id_akun,
          namaTabel: 'donasi',
          idRecord: kodeDonasi,
          aksi: 'UPDATE',
          nilaiLama: 'status=masuk gudang',
          nilaiBaru: `status=didistribusikan (${noSuratJalan} menuju ${destinationLabel})`,
        });
        await sendNotification(tx, {
          idAkunPenerima: don.id_donatur,
          jenisNotifikasi: 'status_donasi',
          pesan: `Donasi ${kodeDonasi} mulai didistribusikan melalui ${noSuratJalan} menuju ${destinationLabel}`,
        });
      }
    }

    // BR-47: Notify destination posko officer or destination warehouse officer
    if (idPoskoTujuan) {
      const poskoOfficers = await tx.queryAll(
        `SELECT id_akun FROM akun WHERE peran = 'petugas_posko' AND id_posko = ? AND is_aktif = 1`,
        [idPoskoTujuan]
      );
      for (const po of poskoOfficers) {
        await sendNotification(tx, {
          idAkunPenerima: po.id_akun,
          jenisNotifikasi: 'pengiriman_menuju_posko',
          pesan: `Kiriman ${noSuratJalan} (${payload.jumlah} ${komoditas.nama_satuan} ${komoditas.nama_komoditas}) sedang menuju ${destinationLabel} dari ${gudangAsal.nama_gudang}`,
        });
      }
    } else if (idGudangTujuan) {
      const destOfficers = await tx.queryAll(
        `SELECT id_akun FROM akun WHERE peran = 'petugas_gudang' AND id_gudang = ? AND is_aktif = 1`,
        [idGudangTujuan]
      );
      for (const go of destOfficers) {
        await sendNotification(tx, {
          idAkunPenerima: go.id_akun,
          jenisNotifikasi: 'transfer_gudang_masuk',
          pesan: `Transfer gudang ${noSuratJalan} (${payload.jumlah} ${komoditas.nama_satuan} ${komoditas.nama_komoditas}) dari ${gudangAsal.nama_gudang} sedang menuju gudang Anda`,
        });
      }
    }

    // BR-17 & BR-18: Evaluasi terpusat & deduplikasi notifikasi ke petugas gudang terkait + admin
    await evaluateAndNotifyStockAlerts(tx, {
      idGudang: idGudangAsal,
      idKomoditas,
      triggerSource: 'distribusi_keluar',
    });

    return {
      no_surat_jalan: noSuratJalan,
      jenis_distribusi: payload.jenis_distribusi,
      jumlah_dikirim: payload.jumlah,
      is_override_fefo: isOverride,
      batches: batchRecords.map((x) => ({
        id_batch: x.batch.id_batch,
        jumlah_dikirim: x.qty,
        tgl_kedaluwarsa: x.batch.tgl_kedaluwarsa,
      })),
      audit_id: auditId,
    };
  });
}

export async function getGudangDistributions(user) {
  const idGudang = user.id_gudang;
  const rows = await queryAll(
    `SELECT d.*, ga.nama_gudang AS nama_gudang_asal, ga.alamat AS alamat_gudang_asal,
            p.nama_posko AS nama_posko_tujuan, p.alamat AS alamat_posko_tujuan,
            gt.nama_gudang AS nama_gudang_tujuan, gt.alamat AS alamat_gudang_tujuan,
            ak.nama_lengkap AS nama_petugas_gudang,
            adm.nama_lengkap AS nama_admin_persetujuan,
            knf.id_konfirmasi, knf.tgl_terima, knf.jumlah_baik, knf.jumlah_rusak, knf.catatan_kondisi
     FROM distribusi d
     JOIN gudang ga ON ga.id_gudang = d.id_gudang_asal
     LEFT JOIN posko p ON p.id_posko = d.id_posko_tujuan
     LEFT JOIN gudang gt ON gt.id_gudang = d.id_gudang_tujuan
     JOIN akun ak ON ak.id_akun = d.id_petugas_gudang
     LEFT JOIN akun adm ON adm.id_akun = d.id_admin_persetujuan
     LEFT JOIN konfirmasi_penerimaan knf ON knf.no_surat_jalan = d.no_surat_jalan
     WHERE d.id_gudang_asal = ? OR d.id_gudang_tujuan = ?
     ORDER BY d.tgl_kirim DESC`,
    [idGudang, idGudang]
  );

  const sjs = rows.map((r) => r.no_surat_jalan);
  const detailsBySJ = new Map();
  if (sjs.length > 0) {
    const placeholders = sjs.map(() => '?').join(',');
    const details = await queryAll(
      `SELECT ddb.*, b.id_komoditas, b.tgl_masuk, b.tgl_kedaluwarsa, b.asal_stok, b.kode_donasi,
              k.nama_komoditas, s.nama_satuan
       FROM distribusi_detail_batch ddb
       JOIN batch_stok b ON b.id_batch = ddb.id_batch
       JOIN komoditas k ON k.id_komoditas = b.id_komoditas
       JOIN satuan s ON s.id_satuan = k.id_satuan
       WHERE ddb.no_surat_jalan IN (${placeholders})`,
      sjs
    );
    for (const det of details) {
      if (!detailsBySJ.has(det.no_surat_jalan)) detailsBySJ.set(det.no_surat_jalan, []);
      detailsBySJ.get(det.no_surat_jalan).push({
        ...det,
        jumlah_dikirim: Number(det.jumlah_dikirim),
        is_override_fefo: Number(det.is_override_fefo) === 1,
      });
    }
  }

  const enriched = rows.map((r) => {
    const items = detailsBySJ.get(r.no_surat_jalan) || [];
    const totalDikirim = items.reduce((s, i) => s + i.jumlah_dikirim, 0);
    return {
      ...r,
      arah: r.id_gudang_asal === idGudang ? 'keluar' : 'masuk_transfer',
      tujuan_nama: r.nama_posko_tujuan || r.nama_gudang_tujuan,
      tujuan_alamat: r.alamat_posko_tujuan || r.alamat_gudang_tujuan,
      komoditas_nama: items[0]?.nama_komoditas || '-',
      satuan_nama: items[0]?.nama_satuan || 'unit',
      total_dikirim: totalDikirim,
      items,
    };
  });

  return {
    outgoing: enriched.filter((e) => e.arah === 'keluar'),
    incomingTransfers: enriched.filter((e) => e.arah === 'masuk_transfer'),
  };
}

export async function getSuratJalanDetail(user, noSuratJalan) {
  const { outgoing, incomingTransfers } = await getGudangDistributions(user);
  const found = [...outgoing, ...incomingTransfers].find((d) => d.no_surat_jalan === noSuratJalan);
  if (!found) {
    throw httpError('Surat jalan tidak ditemukan di lingkup gudang Anda (BR-02)', 404);
  }
  return found;
}

/**
 * Konfirmasi penerimaan transfer antar gudang oleh petugas gudang tujuan (BR-35, BR-36, BR-38).
 */
export async function confirmIncomingTransfer(user, noSuratJalan, payload) {
  const idGudangTujuan = user.id_gudang;
  return withTransaction(async (tx) => {
    const dist = await tx.queryOne(
      `SELECT d.*, ga.nama_gudang AS nama_gudang_asal, gt.nama_gudang AS nama_gudang_tujuan, gt.kapasitas_unit
       FROM distribusi d
       JOIN gudang ga ON ga.id_gudang = d.id_gudang_asal
       JOIN gudang gt ON gt.id_gudang = d.id_gudang_tujuan
       WHERE d.no_surat_jalan = ?`,
      [noSuratJalan]
    );
    if (!dist) throw httpError('Distribusi tidak ditemukan', 404);
    if (dist.jenis_distribusi !== 'transfer_gudang' || dist.id_gudang_tujuan !== idGudangTujuan) {
      throw httpError('Hanya petugas gudang tujuan yang boleh mengonfirmasi transfer ini (BR-35)', 403);
    }

    const existingKonf = await tx.queryOne(
      'SELECT id_konfirmasi FROM konfirmasi_penerimaan WHERE no_surat_jalan = ?',
      [noSuratJalan]
    );
    if (existingKonf || dist.status !== 'dikirim') {
      throw httpError('Konfirmasi penerimaan sudah tersimpan dan tidak dapat diubah (BR-38)');
    }

    const details = await tx.queryAll(
      `SELECT ddb.*, b.id_komoditas, b.tgl_kedaluwarsa, k.nama_komoditas, s.nama_satuan
       FROM distribusi_detail_batch ddb
       JOIN batch_stok b ON b.id_batch = ddb.id_batch
       JOIN komoditas k ON k.id_komoditas = b.id_komoditas
       JOIN satuan s ON s.id_satuan = k.id_satuan
       WHERE ddb.no_surat_jalan = ?
       ORDER BY (b.tgl_kedaluwarsa IS NULL) ASC, b.tgl_kedaluwarsa ASC`,
      [noSuratJalan]
    );
    const totalDikirim = details.reduce((s, d) => s + Number(d.jumlah_dikirim), 0);

    if (payload.jumlah_baik + payload.jumlah_rusak > totalDikirim) {
      throw httpError(
        `Jumlah baik + rusak (${payload.jumlah_baik + payload.jumlah_rusak}) tidak boleh melebihi jumlah dikirim (${totalDikirim})`
      );
    }

    // Check destination warehouse capacity if adding good stock
    if (payload.jumlah_baik > 0) {
      const capRow = await tx.queryOne(
        `SELECT COALESCE(SUM(jumlah_sisa), 0) AS total FROM batch_stok WHERE id_gudang = ? AND status = 'tersedia'`,
        [idGudangTujuan]
      );
      if (Number(capRow?.total || 0) + payload.jumlah_baik > Number(dist.kapasitas_unit)) {
        throw httpError('Stok transfer yang diterima melebihi kapasitas gudang tujuan (BR-07)');
      }
    }

    const hasDiscrepancy =
      payload.jumlah_baik + payload.jumlah_rusak !== totalDikirim || payload.jumlah_rusak > 0;
    const newStatus = hasDiscrepancy ? 'selisih' : 'diterima';

    const idKonfirmasi = await nextPrefixedId(tx, 'konfirmasi_penerimaan', 'id_konfirmasi', 'KNF-', 3);
    const nowStr = nowDateTimeStr();

    await tx.executeSql(
      `INSERT INTO konfirmasi_penerimaan
       (id_konfirmasi, no_surat_jalan, id_petugas_penerima, id_admin_tindak_lanjut, tgl_terima, jumlah_baik, jumlah_rusak, catatan_kondisi)
       VALUES (?, ?, ?, NULL, ?, ?, ?, ?)`,
      [
        idKonfirmasi,
        noSuratJalan,
        user.id_akun,
        nowStr,
        payload.jumlah_baik,
        payload.jumlah_rusak,
        payload.catatan_kondisi || null,
      ]
    );

    await tx.executeSql(`UPDATE distribusi SET status = ? WHERE no_surat_jalan = ?`, [
      newStatus,
      noSuratJalan,
    ]);

    // Create new batch in destination warehouse for good received quantity
    let newBatchId = null;
    if (payload.jumlah_baik > 0 && details.length > 0) {
      newBatchId = await nextPrefixedId(tx, 'batch_stok', 'id_batch', 'BTH-', 3);
      const primary = details[0];
      await tx.executeSql(
        `INSERT INTO batch_stok
         (id_batch, id_gudang, id_komoditas, kode_donasi, id_petugas_catat, asal_stok, tgl_masuk, tgl_kedaluwarsa, jumlah_awal, jumlah_sisa, status)
         VALUES (?, ?, ?, NULL, ?, 'pengadaan', ?, ?, ?, ?, 'tersedia')`,
        [
          newBatchId,
          idGudangTujuan,
          primary.id_komoditas,
          user.id_akun,
          todayDateStr(),
          primary.tgl_kedaluwarsa || null,
          payload.jumlah_baik,
          payload.jumlah_baik,
        ]
      );
    }

    const auditId = await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'konfirmasi_penerimaan',
      idRecord: idKonfirmasi,
      aksi: 'INSERT',
      nilaiLama: null,
      nilaiBaru: `${noSuratJalan} (transfer), baik=${payload.jumlah_baik}, rusak=${payload.jumlah_rusak} -> status=${newStatus}${newBatchId ? `, batch baru ${newBatchId}` : ''}`,
    });

    if (hasDiscrepancy) {
      await notifyActiveAdmins(tx, {
        jenisNotifikasi: 'selisih_penerimaan',
        pesan: `Selisih transfer gudang ${noSuratJalan} di ${dist.nama_gudang_tujuan}: dikirim ${totalDikirim}, baik ${payload.jumlah_baik}, rusak ${payload.jumlah_rusak}`,
      });
    }

    return {
      id_konfirmasi: idKonfirmasi,
      status: newStatus,
      new_batch_id: newBatchId,
      audit_id: auditId,
    };
  });
}

/**
 * BR-15 & BR-16: Disposal / Koreksi stok rusak atau kedaluwarsa dengan alasan wajib.
 */
export async function recordStockAdjustment(user, payload) {
  const idGudang = user.id_gudang;
  return withTransaction(async (tx) => {
    const batch = await tx.queryOne(
      `SELECT b.*, k.nama_komoditas, s.nama_satuan
       FROM batch_stok b
       JOIN komoditas k ON k.id_komoditas = b.id_komoditas
       JOIN satuan s ON s.id_satuan = k.id_satuan
       WHERE b.id_batch = ? AND b.id_gudang = ?`,
      [payload.id_batch, idGudang]
    );
    if (!batch) {
      throw httpError('Batch tidak ditemukan di gudang Anda (BR-02)', 403);
    }

    const sisaSekarang = Number(batch.jumlah_sisa);
    if (sisaSekarang <= 0) {
      throw httpError(`Batch ${batch.id_batch} sudah memiliki sisa 0`);
    }
    if (payload.jumlah > sisaSekarang) {
      throw httpError(
        `Jumlah ${payload.jenis_penyesuaian} (${payload.jumlah}) melebihi sisa batch (${sisaSekarang}) (BR-14)`
      );
    }

    const idPenyesuaian = await nextPrefixedId(tx, 'penyesuaian_stok', 'id_penyesuaian', 'ADJ-', 3);
    const sisaBaru = sisaSekarang - payload.jumlah;
    const statusBaru =
      batch.status === 'kedaluwarsa'
        ? 'kedaluwarsa'
        : sisaBaru === 0
          ? 'habis'
          : 'tersedia';

    await tx.executeSql(
      `INSERT INTO penyesuaian_stok (id_penyesuaian, id_batch, id_petugas, jenis_penyesuaian, tgl_penyesuaian, jumlah, alasan)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        idPenyesuaian,
        batch.id_batch,
        user.id_akun,
        payload.jenis_penyesuaian,
        nowDateTimeStr(),
        payload.jumlah,
        payload.alasan.trim(),
      ]
    );

    await tx.executeSql(
      `UPDATE batch_stok SET jumlah_sisa = ?, status = ? WHERE id_batch = ?`,
      [sisaBaru, statusBaru, batch.id_batch]
    );

    const auditId = await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'penyesuaian_stok',
      idRecord: idPenyesuaian,
      aksi: 'INSERT',
      nilaiLama: `${batch.id_batch} status=${batch.status}, sisa=${sisaSekarang}`,
      nilaiBaru: `${payload.jenis_penyesuaian}=-${payload.jumlah}, status=${statusBaru}, sisa=${sisaBaru} (alasan: ${payload.alasan.trim()})`,
    });

    // BR-17 & BR-18: Evaluasi stok menipis setelah disposal/koreksi
    await evaluateAndNotifyStockAlerts(tx, {
      idGudang,
      idKomoditas: batch.id_komoditas,
      triggerSource: 'penyesuaian_stok',
    });

    return {
      id_penyesuaian: idPenyesuaian,
      id_batch: batch.id_batch,
      sisa_baru: sisaBaru,
      status_baru: statusBaru,
      audit_id: auditId,
    };
  });
}
