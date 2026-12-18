import { queryAll, queryOne, withTransaction } from '../config/db.js';
import {
  getSettingNumber,
  hoursSince,
  nextPrefixedId,
  notifyActiveAdmins,
  nowDateTimeStr,
  sendNotification,
  writeAuditLog,
} from './auditHelper.js';

function httpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

export async function getPoskoDashboard(user) {
  const idPosko = user.id_posko;

  const [
    posko,
    requestsRaw,
    distributionsRaw,
    refugeeHistoryRaw,
    commodities,
    notifications,
    staleHoursLimit,
    safePctThreshold,
    lowPctThreshold,
  ] = await Promise.all([
    queryOne(
      `SELECT p.*, b.nama_bencana, b.jenis_bencana, b.lokasi AS lokasi_bencana,
              b.tgl_mulai AS tgl_mulai_bencana, b.status AS status_bencana
       FROM posko p
       JOIN bencana b ON b.id_bencana = p.id_bencana
       WHERE p.id_posko = ?`,
      [idPosko]
    ),
    queryAll(
      `SELECT pr.*, k.nama_komoditas, kat.nama_kategori, s.nama_satuan,
              adm.nama_lengkap AS nama_admin_verifikator
       FROM permintaan_posko pr
       JOIN komoditas k ON k.id_komoditas = pr.id_komoditas
       JOIN kategori_komoditas kat ON kat.id_kategori = k.id_kategori
       JOIN satuan s ON s.id_satuan = k.id_satuan
       LEFT JOIN akun adm ON adm.id_akun = pr.id_admin_verifikator
       WHERE pr.id_posko = ?
       ORDER BY pr.tgl_pengajuan DESC`,
      [idPosko]
    ),
    queryAll(
      `SELECT d.*, g.nama_gudang AS nama_gudang_asal, g.alamat AS alamat_gudang_asal,
              ak.nama_lengkap AS nama_petugas_gudang,
              knf.id_konfirmasi, knf.tgl_terima, knf.jumlah_baik, knf.jumlah_rusak,
              knf.catatan_kondisi, knf.catatan_tindak_lanjut
       FROM distribusi d
       JOIN gudang g ON g.id_gudang = d.id_gudang_asal
       JOIN akun ak ON ak.id_akun = d.id_petugas_gudang
       LEFT JOIN konfirmasi_penerimaan knf ON knf.no_surat_jalan = d.no_surat_jalan
       WHERE d.id_posko_tujuan = ?
       ORDER BY d.tgl_kirim DESC`,
      [idPosko]
    ),
    queryAll(
      `SELECT dp.*, a.nama_lengkap AS nama_petugas
       FROM data_pengungsi dp
       JOIN akun a ON a.id_akun = dp.id_petugas_posko
       WHERE dp.id_posko = ?
       ORDER BY dp.tgl_catat DESC`,
      [idPosko]
    ),
    queryAll(
      `SELECT k.*, kat.nama_kategori, s.nama_satuan
       FROM komoditas k
       JOIN kategori_komoditas kat ON kat.id_kategori = k.id_kategori
       JOIN satuan s ON s.id_satuan = k.id_satuan
       ORDER BY k.id_komoditas`
    ),
    queryAll(
      `SELECT * FROM notifikasi WHERE id_akun_penerima = ? ORDER BY waktu_kirim DESC LIMIT 20`,
      [user.id_akun]
    ),
    getSettingNumber({ queryOne }, 'batas_pembaruan_pengungsi_jam', 24),
    getSettingNumber({ queryOne }, 'ambang_peta_posko_aman_persen', 80),
    getSettingNumber({ queryOne }, 'ambang_peta_posko_menipis_persen', 40),
  ]);

  if (!posko) throw httpError('Posko tidak ditemukan', 404);

  // Batch details for all incoming shipments to this posko
  const sjs = distributionsRaw.map((d) => d.no_surat_jalan);
  const detailsBySJ = new Map();
  if (sjs.length > 0) {
    const placeholders = sjs.map(() => '?').join(',');
    const details = await queryAll(
      `SELECT ddb.*, b.id_komoditas, b.tgl_kedaluwarsa, b.kode_donasi,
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
      });
    }
  }

  // Aggregate received good qty & shipped qty per request
  const sentByReq = new Map();
  const goodByReq = new Map();
  const damagedByReq = new Map();

  const shipments = distributionsRaw.map((d) => {
    const items = detailsBySJ.get(d.no_surat_jalan) || [];
    const totalDikirim = items.reduce((s, x) => s + x.jumlah_dikirim, 0);
    const isConfirmed = Boolean(d.id_konfirmasi);
    const jumlahBaik = isConfirmed ? Number(d.jumlah_baik || 0) : 0;
    const jumlahRusak = isConfirmed ? Number(d.jumlah_rusak || 0) : 0;

    if (d.id_permintaan) {
      sentByReq.set(d.id_permintaan, (sentByReq.get(d.id_permintaan) || 0) + totalDikirim);
      if (isConfirmed) {
        goodByReq.set(d.id_permintaan, (goodByReq.get(d.id_permintaan) || 0) + jumlahBaik);
        damagedByReq.set(d.id_permintaan, (damagedByReq.get(d.id_permintaan) || 0) + jumlahRusak);
      }
    }

    return {
      ...d,
      komoditas_nama: items[0]?.nama_komoditas || '-',
      satuan_nama: items[0]?.nama_satuan || 'unit',
      total_dikirim: totalDikirim,
      is_confirmed: isConfirmed,
      jumlah_baik: isConfirmed ? jumlahBaik : null,
      jumlah_rusak: isConfirmed ? jumlahRusak : null,
      items,
    };
  });

  const activeStatuses = new Set(['diajukan', 'disetujui', 'dipenuhi sebagian']);
  let activeRequestedSum = 0;
  let activeReceivedGoodSum = 0;

  const requests = requestsRaw.map((r) => {
    const diminta = Number(r.jumlah_diminta);
    const dikirim = sentByReq.get(r.id_permintaan) || 0;
    const diterimaBaik = goodByReq.get(r.id_permintaan) || 0;
    const rusak = damagedByReq.get(r.id_permintaan) || 0;
    const isActive = activeStatuses.has(r.status);

    if (isActive) {
      activeRequestedSum += diminta;
      activeReceivedGoodSum += Math.min(diminta, diterimaBaik);
    }

    return {
      ...r,
      jumlah_diminta: diminta,
      total_dikirim: dikirim,
      total_diterima_baik: diterimaBaik,
      total_rusak: rusak,
      fulfillment_pct: diminta > 0 ? Math.min(100, Math.round((diterimaBaik / diminta) * 100)) : 0,
      is_active: isActive,
      can_edit: r.status === 'diajukan',
      can_cancel: r.status === 'diajukan',
    };
  });

  // BR-41: Tingkat pemenuhan posko = total diterima (kondisi baik) / total diminta pada permintaan aktif
  const hasActiveRequests = activeRequestedSum > 0;
  const fulfillmentPct = hasActiveRequests
    ? Math.min(100, Math.round((activeReceivedGoodSum / activeRequestedSum) * 100))
    : 100;
  const statusPeta = !hasActiveRequests
    ? 'aman'
    : fulfillmentPct >= safePctThreshold
      ? 'aman'
      : fulfillmentPct >= lowPctThreshold
        ? 'menipis'
        : 'kritis';

  // BR-42: Refugee aggregate history & >24h stale flag
  const refugeeHistory = refugeeHistoryRaw.map((r) => {
    const dewasa = Number(r.jumlah_dewasa);
    const anak = Number(r.jumlah_anak);
    const bayi = Number(r.jumlah_bayi);
    const lansia = Number(r.jumlah_lansia);
    const total = dewasa + anak + bayi + lansia;
    const rentan = bayi + lansia;
    return {
      ...r,
      jumlah_dewasa: dewasa,
      jumlah_anak: anak,
      jumlah_bayi: bayi,
      jumlah_lansia: lansia,
      total_pengungsi: total,
      total_rentan: rentan,
      proporsi_rentan_pct: total > 0 ? Math.round((rentan / total) * 100) : 0,
    };
  });

  const latestRefugee = refugeeHistory[0] || null;
  const refugeeHoursAgo = latestRefugee ? hoursSince(latestRefugee.tgl_catat) : null;
  const isRefugeeStale = !latestRefugee || refugeeHoursAgo > staleHoursLimit;

  const activeCommodityIds = requests.filter((r) => r.is_active).map((r) => r.id_komoditas);

  return {
    posko: {
      ...posko,
      kapasitas_pengungsi: Number(posko.kapasitas_pengungsi),
      can_create_request: posko.status_bencana !== 'selesai',
    },
    metrics: {
      fulfillment_pct: fulfillmentPct,
      status_peta: statusPeta,
      active_requests_count: requests.filter((r) => r.is_active).length,
      active_requested_sum: activeRequestedSum,
      active_received_good_sum: activeReceivedGoodSum,
      in_transit_count: shipments.filter((s) => s.status === 'dikirim').length,
      selisih_count: shipments.filter((s) => s.status === 'selisih').length,
    },
    activeCommodityIds,
    requests,
    shipments,
    refugees: {
      latest: latestRefugee,
      hours_since_update: refugeeHoursAgo,
      stale_limit_hours: staleHoursLimit,
      is_stale: isRefugeeStale,
      history: refugeeHistory,
    },
    commodities,
    notifications,
  };
}

/**
 * BR-09, BR-26, BR-27: Buat permintaan kebutuhan untuk posko sendiri.
 */
export async function createPoskoRequest(user, payload) {
  const idPosko = user.id_posko;
  return withTransaction(async (tx) => {
    const posko = await tx.queryOne(
      `SELECT p.*, b.nama_bencana, b.status AS status_bencana
       FROM posko p
       JOIN bencana b ON b.id_bencana = p.id_bencana
       WHERE p.id_posko = ? AND p.is_aktif = 1`,
      [idPosko]
    );
    if (!posko) throw httpError('Posko tidak aktif atau tidak ditemukan (BR-03)', 403);

    // BR-09: Bencana berstatus selesai tidak menerima permintaan baru
    if (posko.status_bencana === 'selesai') {
      throw httpError(
        `Bencana '${posko.nama_bencana}' sudah berstatus selesai — tidak dapat mengajukan permintaan baru (BR-09)`
      );
    }

    const komoditas = await tx.queryOne(
      `SELECT k.*, s.nama_satuan FROM komoditas k JOIN satuan s ON s.id_satuan = k.id_satuan WHERE k.id_komoditas = ?`,
      [payload.id_komoditas]
    );
    if (!komoditas) throw httpError('Komoditas tidak ditemukan', 404);

    // BR-27: Maksimal 1 permintaan aktif per komoditas per posko
    const duplicate = await tx.queryOne(
      `SELECT id_permintaan, status
       FROM permintaan_posko
       WHERE id_posko = ? AND id_komoditas = ? AND status IN ('diajukan', 'disetujui', 'dipenuhi sebagian')`,
      [idPosko, payload.id_komoditas]
    );
    if (duplicate) {
      throw httpError(
        `Posko sudah memiliki permintaan aktif (${duplicate.id_permintaan}, status '${duplicate.status}') untuk ${komoditas.nama_komoditas}. Ubah atau batalkan permintaan tersebut (BR-27).`
      );
    }

    const idPermintaan = await nextPrefixedId(tx, 'permintaan_posko', 'id_permintaan', 'REQ-', 3);
    await tx.executeSql(
      `INSERT INTO permintaan_posko
       (id_permintaan, id_posko, id_petugas_posko, id_komoditas, id_admin_verifikator, tgl_pengajuan, jumlah_diminta, status)
       VALUES (?, ?, ?, ?, NULL, ?, ?, 'diajukan')`,
      [idPermintaan, idPosko, user.id_akun, payload.id_komoditas, nowDateTimeStr(), payload.jumlah_diminta]
    );

    const auditId = await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'permintaan_posko',
      idRecord: idPermintaan,
      aksi: 'INSERT',
      nilaiLama: null,
      nilaiBaru: `${idPosko} (${posko.nama_posko}), ${payload.id_komoditas} (${komoditas.nama_komoditas}), jumlah=${payload.jumlah_diminta} ${komoditas.nama_satuan}, status=diajukan`,
    });

    await notifyActiveAdmins(tx, {
      jenisNotifikasi: 'permintaan_baru',
      pesan: `Permintaan baru ${idPermintaan} dari ${posko.nama_posko}: ${payload.jumlah_diminta} ${komoditas.nama_satuan} ${komoditas.nama_komoditas}`,
    });

    return { id_permintaan: idPermintaan, status: 'diajukan', audit_id: auditId };
  });
}

/**
 * BR-29: Ubah permintaan kebutuhan hanya selama status masih 'diajukan'.
 */
export async function updatePoskoRequest(user, idPermintaan, payload) {
  const idPosko = user.id_posko;
  return withTransaction(async (tx) => {
    const existing = await tx.queryOne(
      `SELECT * FROM permintaan_posko WHERE id_permintaan = ? AND id_posko = ?`,
      [idPermintaan, idPosko]
    );
    if (!existing) {
      throw httpError('Permintaan tidak ditemukan di posko Anda (BR-02)', 404);
    }
    if (existing.status !== 'diajukan') {
      throw httpError(
        `Permintaan berstatus '${existing.status}' tidak dapat diubah — hanya status 'diajukan' yang boleh diubah (BR-29)`
      );
    }

    const nextCommodity = payload.id_komoditas || existing.id_komoditas;
    if (nextCommodity !== existing.id_komoditas) {
      const duplicate = await tx.queryOne(
        `SELECT id_permintaan FROM permintaan_posko
         WHERE id_posko = ? AND id_komoditas = ? AND id_permintaan != ?
           AND status IN ('diajukan', 'disetujui', 'dipenuhi sebagian')`,
        [idPosko, nextCommodity, idPermintaan]
      );
      if (duplicate) {
        throw httpError(
          `Sudah ada permintaan aktif (${duplicate.id_permintaan}) untuk komoditas tersebut (BR-27)`
        );
      }
    }

    await tx.executeSql(
      `UPDATE permintaan_posko SET id_komoditas = ?, jumlah_diminta = ? WHERE id_permintaan = ?`,
      [nextCommodity, payload.jumlah_diminta, idPermintaan]
    );

    const auditId = await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'permintaan_posko',
      idRecord: idPermintaan,
      aksi: 'UPDATE',
      nilaiLama: `komoditas=${existing.id_komoditas}, jumlah=${existing.jumlah_diminta}`,
      nilaiBaru: `komoditas=${nextCommodity}, jumlah=${payload.jumlah_diminta}`,
    });

    return { id_permintaan: idPermintaan, jumlah_diminta: payload.jumlah_diminta, audit_id: auditId };
  });
}

/**
 * BR-29: Batalkan permintaan kebutuhan hanya selama status masih 'diajukan'.
 */
export async function cancelPoskoRequest(user, idPermintaan) {
  const idPosko = user.id_posko;
  return withTransaction(async (tx) => {
    const existing = await tx.queryOne(
      `SELECT * FROM permintaan_posko WHERE id_permintaan = ? AND id_posko = ?`,
      [idPermintaan, idPosko]
    );
    if (!existing) {
      throw httpError('Permintaan tidak ditemukan di posko Anda (BR-02)', 404);
    }
    if (existing.status !== 'diajukan') {
      throw httpError(
        `Permintaan berstatus '${existing.status}' tidak dapat dibatalkan — hanya status 'diajukan' yang boleh dibatalkan (BR-29)`
      );
    }

    await tx.executeSql(`UPDATE permintaan_posko SET status = 'dibatalkan' WHERE id_permintaan = ?`, [
      idPermintaan,
    ]);

    const auditId = await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'permintaan_posko',
      idRecord: idPermintaan,
      aksi: 'UPDATE',
      nilaiLama: 'status=diajukan',
      nilaiBaru: 'status=dibatalkan',
    });

    return { id_permintaan: idPermintaan, status: 'dibatalkan', audit_id: auditId };
  });
}

/**
 * BR-24, BR-35, BR-36, BR-38: Konfirmasi penerimaan pengiriman menuju posko.
 * Sekali disimpan bersifat immutable; hanya jumlah_baik menambah pemenuhan;
 * jika selisih/rusak -> status 'selisih', audit log, dan notifikasi admin.
 */
export async function confirmPoskoDelivery(user, noSuratJalan, payload) {
  const idPosko = user.id_posko;
  return withTransaction(async (tx) => {
    const dist = await tx.queryOne(
      `SELECT d.*, p.nama_posko, g.nama_gudang AS nama_gudang_asal
       FROM distribusi d
       JOIN posko p ON p.id_posko = d.id_posko_tujuan
       JOIN gudang g ON g.id_gudang = d.id_gudang_asal
       WHERE d.no_surat_jalan = ?`,
      [noSuratJalan]
    );
    if (!dist) throw httpError('Pengiriman tidak ditemukan', 404);
    if (dist.id_posko_tujuan !== idPosko) {
      throw httpError('Hanya petugas posko tujuan yang dapat mengonfirmasi penerimaan ini (BR-35)', 403);
    }

    const existingKonf = await tx.queryOne(
      'SELECT id_konfirmasi FROM konfirmasi_penerimaan WHERE no_surat_jalan = ?',
      [noSuratJalan]
    );
    if (existingKonf || dist.status !== 'dikirim') {
      throw httpError('Konfirmasi penerimaan sudah tersimpan dan tidak dapat diubah (BR-38)');
    }

    const details = await tx.queryAll(
      `SELECT ddb.*, b.kode_donasi, b.id_komoditas, k.nama_komoditas, s.nama_satuan
       FROM distribusi_detail_batch ddb
       JOIN batch_stok b ON b.id_batch = ddb.id_batch
       JOIN komoditas k ON k.id_komoditas = b.id_komoditas
       JOIN satuan s ON s.id_satuan = k.id_satuan
       WHERE ddb.no_surat_jalan = ?`,
      [noSuratJalan]
    );
    const totalDikirim = details.reduce((s, d) => s + Number(d.jumlah_dikirim), 0);

    if (payload.jumlah_baik + payload.jumlah_rusak === 0 && totalDikirim > 0) {
      throw httpError('Masukkan jumlah barang diterima (baik atau rusak)');
    }
    if (payload.jumlah_baik + payload.jumlah_rusak > totalDikirim) {
      throw httpError(
        `Total diterima (${payload.jumlah_baik + payload.jumlah_rusak}) tidak boleh melebihi jumlah dikirim (${totalDikirim})`
      );
    }

    const hasDiscrepancy =
      payload.jumlah_baik + payload.jumlah_rusak !== totalDikirim || payload.jumlah_rusak > 0;
    const nextDistStatus = hasDiscrepancy ? 'selisih' : 'diterima';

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
      nextDistStatus,
      noSuratJalan,
    ]);

    // Update linked permintaan_posko using ONLY jumlah_baik (BR-36 & BR-41)
    if (dist.id_permintaan) {
      const reqRow = await tx.queryOne(
        'SELECT id_permintaan, jumlah_diminta, status FROM permintaan_posko WHERE id_permintaan = ?',
        [dist.id_permintaan]
      );
      if (reqRow) {
        const goodRow = await tx.queryOne(
          `SELECT COALESCE(SUM(knf.jumlah_baik), 0) AS total_baik
           FROM distribusi d
           JOIN konfirmasi_penerimaan knf ON knf.no_surat_jalan = d.no_surat_jalan
           WHERE d.id_permintaan = ?`,
          [reqRow.id_permintaan]
        );
        const totalBaik = Number(goodRow?.total_baik || 0);
        const nextReqStatus =
          totalBaik >= Number(reqRow.jumlah_diminta)
            ? 'dipenuhi'
            : totalBaik > 0
              ? 'dipenuhi sebagian'
              : reqRow.status;

        if (nextReqStatus !== reqRow.status) {
          await tx.executeSql(`UPDATE permintaan_posko SET status = ? WHERE id_permintaan = ?`, [
            nextReqStatus,
            reqRow.id_permintaan,
          ]);
        }
      }
    }

    const auditId = await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'konfirmasi_penerimaan',
      idRecord: idKonfirmasi,
      aksi: 'INSERT',
      nilaiLama: null,
      nilaiBaru: `${noSuratJalan} di ${dist.nama_posko}, dikirim=${totalDikirim}, baik=${payload.jumlah_baik}, rusak=${payload.jumlah_rusak} -> status=${nextDistStatus}`,
    });

    // BR-36: Notify admin & warehouse officer if discrepancy occurs
    if (hasDiscrepancy) {
      const msg = `Selisih penerimaan pada ${noSuratJalan} di ${dist.nama_posko}: dikirim ${totalDikirim}, baik ${payload.jumlah_baik}, rusak ${payload.jumlah_rusak}${payload.catatan_kondisi ? ` (${payload.catatan_kondisi})` : ''}`;
      await notifyActiveAdmins(tx, {
        jenisNotifikasi: 'selisih_penerimaan',
        pesan: msg,
      });
      await sendNotification(tx, {
        idAkunPenerima: dist.id_petugas_gudang,
        jenisNotifikasi: 'selisih_penerimaan',
        pesan: msg,
      });
    } else {
      await sendNotification(tx, {
        idAkunPenerima: dist.id_petugas_gudang,
        jenisNotifikasi: 'pengiriman_diterima',
        pesan: `Kiriman ${noSuratJalan} telah dikonfirmasi diterima baik (${payload.jumlah_baik}) oleh ${dist.nama_posko}`,
      });
    }

    // BR-24: Update linked donations to 'diterima posko' once full quantity is confirmed received
    const linkedDonations = [...new Set(details.map((d) => d.kode_donasi).filter(Boolean))];
    for (const kodeDonasi of linkedDonations) {
      const don = await tx.queryOne('SELECT * FROM donasi WHERE kode_donasi = ?', [kodeDonasi]);
      if (!don || don.status === 'diterima posko') continue;

      const remBatchRow = await tx.queryOne(
        `SELECT COALESCE(SUM(jumlah_sisa), 0) AS sisa FROM batch_stok WHERE kode_donasi = ? AND status = 'tersedia'`,
        [kodeDonasi]
      );
      const pendingDistRow = await tx.queryOne(
        `SELECT COUNT(*) AS cnt
         FROM distribusi d
         JOIN distribusi_detail_batch ddb ON ddb.no_surat_jalan = d.no_surat_jalan
         JOIN batch_stok b ON b.id_batch = ddb.id_batch
         WHERE b.kode_donasi = ? AND d.status = 'dikirim'`,
        [kodeDonasi]
      );

      if (Number(remBatchRow?.sisa || 0) === 0 && Number(pendingDistRow?.cnt || 0) === 0) {
        await tx.executeSql(`UPDATE donasi SET status = 'diterima posko' WHERE kode_donasi = ?`, [
          kodeDonasi,
        ]);
        await writeAuditLog(tx, {
          idAkun: user.id_akun,
          namaTabel: 'donasi',
          idRecord: kodeDonasi,
          aksi: 'UPDATE',
          nilaiLama: `status=${don.status}`,
          nilaiBaru: `status=diterima posko (seluruh batch terkonfirmasi di ${dist.nama_posko})`,
        });
        await sendNotification(tx, {
          idAkunPenerima: don.id_donatur,
          jenisNotifikasi: 'status_donasi',
          pesan: `Donasi ${kodeDonasi} telah diterima sepenuhnya di ${dist.nama_posko}. Bukti penerimaan donasi telah tersedia.`,
        });
      }
    }

    return {
      id_konfirmasi: idKonfirmasi,
      no_surat_jalan: noSuratJalan,
      status: nextDistStatus,
      has_discrepancy: hasDiscrepancy,
      audit_id: auditId,
    };
  });
}

/**
 * BR-42: Perbarui data agregat pengungsi per kategori (menyimpan riwayat bertanggal, tanpa NIK).
 */
export async function recordRefugeeUpdate(user, payload) {
  const idPosko = user.id_posko;
  return withTransaction(async (tx) => {
    const posko = await tx.queryOne('SELECT * FROM posko WHERE id_posko = ? AND is_aktif = 1', [
      idPosko,
    ]);
    if (!posko) throw httpError('Posko tidak aktif atau tidak ditemukan', 403);

    const prev = await tx.queryOne(
      `SELECT * FROM data_pengungsi WHERE id_posko = ? ORDER BY tgl_catat DESC LIMIT 1`,
      [idPosko]
    );
    const prevTotal = prev
      ? Number(prev.jumlah_dewasa) +
        Number(prev.jumlah_anak) +
        Number(prev.jumlah_bayi) +
        Number(prev.jumlah_lansia)
      : 0;

    const newTotal =
      payload.jumlah_dewasa + payload.jumlah_anak + payload.jumlah_bayi + payload.jumlah_lansia;

    const idData = await nextPrefixedId(tx, 'data_pengungsi', 'id_data_pengungsi', 'PNG-', 3);
    const nowStr = nowDateTimeStr();

    await tx.executeSql(
      `INSERT INTO data_pengungsi
       (id_data_pengungsi, id_posko, id_petugas_posko, tgl_catat, jumlah_dewasa, jumlah_anak, jumlah_bayi, jumlah_lansia)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        idData,
        idPosko,
        user.id_akun,
        nowStr,
        payload.jumlah_dewasa,
        payload.jumlah_anak,
        payload.jumlah_bayi,
        payload.jumlah_lansia,
      ]
    );

    const auditId = await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'data_pengungsi',
      idRecord: idData,
      aksi: 'INSERT',
      nilaiLama: `Total sebelumnya=${prevTotal}`,
      nilaiBaru: `Total baru=${newTotal} (D:${payload.jumlah_dewasa}, A:${payload.jumlah_anak}, B:${payload.jumlah_bayi}, L:${payload.jumlah_lansia})`,
    });

    return {
      id_data_pengungsi: idData,
      tgl_catat: nowStr,
      total_pengungsi: newTotal,
      audit_id: auditId,
    };
  });
}
