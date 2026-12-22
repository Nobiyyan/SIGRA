/**
 * Pengajuan transfer stok antar gudang (BR-30): petugas gudang mengajukan, admin menyetujui atau menolak,
 * lalu gudang asal mengirim barangnya lewat createDistributionOrTransfer dengan id_pengajuan.
 */
import { queryAll, withTransaction } from '../config/db.js';
import { httpError } from '../utils/httpError.js';
import { numerik } from './adminMasterService.js';
import {
  nextPrefixedId,
  notifyActiveAdmins,
  nowDateTimeStr,
  sendNotification,
  todayDateStr,
  writeAuditLog,
} from './auditHelper.js';

const KOLOM_PENGAJUAN = `t.*, ga.nama_gudang AS nama_gudang_asal, gt.nama_gudang AS nama_gudang_tujuan,
       k.nama_komoditas, s.nama_satuan, pj.nama_lengkap AS nama_pengaju, adm.nama_lengkap AS nama_admin`;
const JOIN_PENGAJUAN = `FROM pengajuan_transfer t
     JOIN gudang ga ON ga.id_gudang = t.id_gudang_asal
     JOIN gudang gt ON gt.id_gudang = t.id_gudang_tujuan
     JOIN komoditas k ON k.id_komoditas = t.id_komoditas
     JOIN satuan s ON s.id_satuan = k.id_satuan
     JOIN akun pj ON pj.id_akun = t.id_petugas_pengaju
     LEFT JOIN akun adm ON adm.id_akun = t.id_admin`;

/** Stok layak kirim (tersedia & belum kedaluwarsa) satu komoditas di satu gudang. */
async function stokLayak(db, idGudang, idKomoditas) {
  const row = await db.queryOne(
    `SELECT COALESCE(SUM(jumlah_sisa), 0) AS total FROM batch_stok
     WHERE id_gudang = ? AND id_komoditas = ? AND status = 'tersedia' AND jumlah_sisa > 0
       AND (tgl_kedaluwarsa IS NULL OR tgl_kedaluwarsa >= ?)`,
    [idGudang, idKomoditas, todayDateStr()]
  );
  return Number(row?.total || 0);
}

async function sisaKapasitas(db, idGudang) {
  const row = await db.queryOne('SELECT kapasitas_unit, total_stok FROM vw_kapasitas_gudang WHERE id_gudang = ?', [idGudang]);
  return Number(row?.kapasitas_unit || 0) - Number(row?.total_stok || 0);
}

// ---------------------------------------------------------------- Petugas gudang

export async function ajukanTransfer(user, { id_gudang_tujuan, id_komoditas, jumlah, alasan }) {
  const idAsal = user.id_gudang;
  return withTransaction(async (tx) => {
    const asal = await tx.queryOne('SELECT * FROM gudang WHERE id_gudang = ? AND is_aktif = 1', [idAsal]);
    if (!asal) throw httpError('Gudang Anda tidak aktif', 403);
    if (id_gudang_tujuan === idAsal) throw httpError('Gudang tujuan tidak boleh sama dengan gudang asal');
    const tujuan = await tx.queryOne('SELECT * FROM gudang WHERE id_gudang = ? AND is_aktif = 1', [id_gudang_tujuan]);
    if (!tujuan) throw httpError('Gudang tujuan tidak ditemukan atau nonaktif', 404);
    const kom = await tx.queryOne(
      'SELECT k.*, s.nama_satuan FROM komoditas k JOIN satuan s ON s.id_satuan = k.id_satuan WHERE k.id_komoditas = ?',
      [id_komoditas]
    );
    if (!kom) throw httpError('Komoditas tidak ditemukan', 404);
    const stok = await stokLayak(tx, idAsal, id_komoditas);
    if (stok < jumlah) {
      throw httpError(`Stok ${kom.nama_komoditas} yang layak kirim di gudang Anda hanya ${stok} ${kom.nama_satuan}`);
    }

    const idPengajuan = await nextPrefixedId(tx, 'pengajuan_transfer', 'id_pengajuan', 'TRF-', 3);
    await tx.executeSql(
      `INSERT INTO pengajuan_transfer
         (id_pengajuan, id_gudang_asal, id_gudang_tujuan, id_komoditas, id_petugas_pengaju, jumlah, alasan, status, tgl_pengajuan)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'menunggu', ?)`,
      [idPengajuan, idAsal, id_gudang_tujuan, id_komoditas, user.id_akun, jumlah, alasan, nowDateTimeStr()]
    );
    const ringkas = `${jumlah} ${kom.nama_satuan} ${kom.nama_komoditas} dari ${asal.nama_gudang} ke ${tujuan.nama_gudang}`;
    await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'pengajuan_transfer',
      idRecord: idPengajuan,
      aksi: 'INSERT',
      nilaiBaru: `status=menunggu, ${ringkas} (${alasan})`,
    });
    await notifyActiveAdmins(tx, {
      jenisNotifikasi: 'transfer_baru',
      pesan: `Pengajuan transfer ${idPengajuan}: ${ringkas} menunggu persetujuan`,
    });
    return { id_pengajuan: idPengajuan, status: 'menunggu' };
  });
}

export async function listPengajuanGudang(user) {
  return numerik(
    await queryAll(
      `SELECT ${KOLOM_PENGAJUAN} ${JOIN_PENGAJUAN}
       WHERE t.id_gudang_asal = ?
       ORDER BY CASE t.status WHEN 'disetujui' THEN 0 WHEN 'menunggu' THEN 1 ELSE 2 END, t.tgl_pengajuan DESC
       LIMIT 50`,
      [user.id_gudang]
    )
  );
}

// ---------------------------------------------------------------- Admin

export async function listPengajuanAdmin() {
  const [menunggu, riwayat] = await Promise.all([
    queryAll(
      `SELECT ${KOLOM_PENGAJUAN},
              COALESCE((SELECT SUM(b.jumlah_sisa) FROM batch_stok b
                        WHERE b.id_gudang = t.id_gudang_asal AND b.id_komoditas = t.id_komoditas
                          AND b.status = 'tersedia' AND (b.tgl_kedaluwarsa IS NULL OR b.tgl_kedaluwarsa >= ?)), 0) AS stok_asal,
              vt.kapasitas_unit - vt.total_stok AS sisa_kapasitas_tujuan
       ${JOIN_PENGAJUAN}
       JOIN vw_kapasitas_gudang vt ON vt.id_gudang = t.id_gudang_tujuan
       WHERE t.status = 'menunggu'
       ORDER BY t.tgl_pengajuan`,
      [todayDateStr()]
    ),
    queryAll(
      `SELECT ${KOLOM_PENGAJUAN} ${JOIN_PENGAJUAN}
       WHERE t.status <> 'menunggu'
       ORDER BY t.tgl_keputusan DESC
       LIMIT 30`
    ),
  ]);
  return {
    menunggu: numerik(menunggu).map((r) => ({
      ...r,
      stok_asal: Number(r.stok_asal),
      sisa_kapasitas_tujuan: Number(r.sisa_kapasitas_tujuan),
    })),
    riwayat: numerik(riwayat),
  };
}

export async function putuskanTransfer(user, idPengajuan, { setuju, alasan = null }) {
  return withTransaction(async (tx) => {
    const t = await tx.queryOne(`SELECT ${KOLOM_PENGAJUAN} ${JOIN_PENGAJUAN} WHERE t.id_pengajuan = ?`, [idPengajuan]);
    if (!t) throw httpError(`Pengajuan transfer ${idPengajuan} tidak ditemukan`, 404);
    if (t.status !== 'menunggu') throw httpError(`Pengajuan ${idPengajuan} sudah berstatus '${t.status}'`, 409);

    const jumlah = Number(t.jumlah);
    if (setuju) {
      const stok = await stokLayak(tx, t.id_gudang_asal, t.id_komoditas);
      if (stok < jumlah) {
        throw httpError(`Stok di ${t.nama_gudang_asal} tinggal ${stok} ${t.nama_satuan}, kurang dari jumlah yang diajukan`, 409);
      }
      const sisa = await sisaKapasitas(tx, t.id_gudang_tujuan);
      if (sisa < jumlah) {
        throw httpError(`Sisa kapasitas ${t.nama_gudang_tujuan} hanya ${sisa} unit, tidak cukup untuk transfer ini`, 409);
      }
    }

    const status = setuju ? 'disetujui' : 'ditolak';
    await tx.executeSql(
      `UPDATE pengajuan_transfer SET status = ?, id_admin = ?, tgl_keputusan = ?, alasan_tolak = ?
       WHERE id_pengajuan = ? AND status = 'menunggu'`,
      [status, user.id_akun, nowDateTimeStr(), setuju ? null : alasan, idPengajuan]
    );
    await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'pengajuan_transfer',
      idRecord: idPengajuan,
      aksi: 'UPDATE',
      nilaiLama: 'status=menunggu',
      nilaiBaru: `status=${status}${alasan ? ` (${alasan})` : ''}`,
    });
    const ringkas = `${jumlah} ${t.nama_satuan} ${t.nama_komoditas} ke ${t.nama_gudang_tujuan}`;
    await sendNotification(tx, {
      idAkunPenerima: t.id_petugas_pengaju,
      jenisNotifikasi: 'status_transfer',
      pesan: setuju
        ? `Transfer ${idPengajuan} (${ringkas}) disetujui admin ${user.nama_lengkap}. Barang siap dikirim.`
        : `Transfer ${idPengajuan} (${ringkas}) ditolak admin: ${alasan}`,
    });
    return { id_pengajuan: idPengajuan, status };
  });
}
