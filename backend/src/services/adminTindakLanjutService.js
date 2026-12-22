/** Tindak lanjut admin atas laporan warga dan penerimaan barang yang tidak sesuai (rusak/kurang). */
import { queryAll, withTransaction } from '../config/db.js';
import { httpError } from '../utils/httpError.js';
import { numerik } from './adminMasterService.js';
import { nowDateTimeStr, sendNotification, writeAuditLog } from './auditHelper.js';

const URUTAN_STATUS = ['diterima', 'diproses', 'selesai'];

export async function listLaporanWarga() {
  return queryAll(
    `SELECT l.id_laporan, l.lokasi_wilayah, l.jenis_masalah, l.deskripsi, l.tgl_lapor, l.status,
            l.tanggapan_admin, l.tgl_selesai, l.id_bencana, b.nama_bencana, l.id_posko, p.nama_posko,
            w.nama_lengkap AS nama_pelapor, adm.nama_lengkap AS nama_admin
     FROM laporan_warga l
     JOIN akun w ON w.id_akun = l.id_pelapor
     JOIN bencana b ON b.id_bencana = l.id_bencana
     LEFT JOIN posko p ON p.id_posko = l.id_posko
     LEFT JOIN akun adm ON adm.id_akun = l.id_admin_penanggap
     ORDER BY CASE l.status WHEN 'diterima' THEN 0 WHEN 'diproses' THEN 1 ELSE 2 END, l.tgl_lapor DESC
     LIMIT 500`
  );
}

/** Status hanya bergerak maju (diterima → diproses → selesai); laporan selesai tidak bisa diubah lagi. */
export async function tanggapiLaporanWarga(user, idLaporan, { status, tanggapan_admin }) {
  return withTransaction(async (tx) => {
    const lap = await tx.queryOne('SELECT * FROM laporan_warga WHERE id_laporan = ?', [idLaporan]);
    if (!lap) throw httpError(`Laporan ${idLaporan} tidak ditemukan`, 404);
    if (lap.status === 'selesai') throw httpError('Laporan ini sudah selesai ditangani', 409);
    if (URUTAN_STATUS.indexOf(status) < URUTAN_STATUS.indexOf(lap.status)) {
      throw httpError(`Status laporan tidak bisa dikembalikan dari '${lap.status}' ke '${status}'`, 409);
    }
    const tanggapan = (tanggapan_admin || '').trim() || null;
    if (status === 'selesai' && (!tanggapan || tanggapan.length < 5)) {
      throw httpError('Tanggapan untuk pelapor wajib diisi (minimal 5 karakter) sebelum laporan diselesaikan');
    }
    if (status === lap.status && tanggapan === (lap.tanggapan_admin || null)) {
      throw httpError('Tidak ada perubahan pada laporan ini');
    }

    const waktu = nowDateTimeStr();
    await tx.executeSql(
      `UPDATE laporan_warga
       SET status = ?, tanggapan_admin = ?, id_admin_penanggap = ?, tgl_selesai = ?
       WHERE id_laporan = ?`,
      [status, tanggapan, user.id_akun, status === 'selesai' ? waktu : null, idLaporan]
    );
    await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'laporan_warga',
      idRecord: idLaporan,
      aksi: 'UPDATE',
      nilaiLama: `status=${lap.status}`,
      nilaiBaru: `status=${status}${tanggapan ? `, tanggapan=${tanggapan}` : ''}`,
    });
    await sendNotification(tx, {
      idAkunPenerima: lap.id_pelapor,
      jenisNotifikasi: 'status_laporan',
      pesan:
        status === 'selesai'
          ? `Laporan ${idLaporan} (${lap.jenis_masalah}) selesai ditangani: ${tanggapan}`
          : `Laporan ${idLaporan} (${lap.jenis_masalah}) sedang ${status === 'diproses' ? 'diproses' : 'ditinjau'} oleh admin${tanggapan ? `: ${tanggapan}` : ''}`,
    });
    return { id_laporan: idLaporan, status };
  });
}

export async function listSelisih() {
  return numerik(
    await queryAll(
      `SELECT v.*, d.jenis_distribusi, kp.catatan_tindak_lanjut, kp.tgl_tindak_lanjut,
              adm.nama_lengkap AS nama_admin, pen.nama_lengkap AS nama_penerima
       FROM vw_penerimaan_bermasalah v
       JOIN konfirmasi_penerimaan kp ON kp.id_konfirmasi = v.id_konfirmasi
       JOIN distribusi d ON d.no_surat_jalan = v.no_surat_jalan
       JOIN akun pen ON pen.id_akun = kp.id_petugas_penerima
       LEFT JOIN akun adm ON adm.id_akun = kp.id_admin_tindak_lanjut
       ORDER BY CASE WHEN kp.tgl_tindak_lanjut IS NULL THEN 0 ELSE 1 END, v.tgl_terima DESC`
    )
  );
}

export async function tindakLanjutSelisih(user, idKonfirmasi, { catatan }) {
  return withTransaction(async (tx) => {
    const row = await tx.queryOne(
      `SELECT v.*, kp.tgl_tindak_lanjut, kp.id_petugas_penerima, d.id_petugas_gudang
       FROM vw_penerimaan_bermasalah v
       JOIN konfirmasi_penerimaan kp ON kp.id_konfirmasi = v.id_konfirmasi
       JOIN distribusi d ON d.no_surat_jalan = v.no_surat_jalan
       WHERE v.id_konfirmasi = ?`,
      [idKonfirmasi]
    );
    if (!row) throw httpError(`Penerimaan bermasalah ${idKonfirmasi} tidak ditemukan`, 404);
    if (row.tgl_tindak_lanjut) throw httpError('Selisih ini sudah ditindaklanjuti', 409);

    await tx.executeSql(
      `UPDATE konfirmasi_penerimaan
       SET id_admin_tindak_lanjut = ?, tgl_tindak_lanjut = ?, catatan_tindak_lanjut = ?
       WHERE id_konfirmasi = ? AND tgl_tindak_lanjut IS NULL`,
      [user.id_akun, nowDateTimeStr(), catatan, idKonfirmasi]
    );
    await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'konfirmasi_penerimaan',
      idRecord: idKonfirmasi,
      aksi: 'UPDATE',
      nilaiLama: 'tindak_lanjut=belum',
      nilaiBaru: `tindak_lanjut=sudah (${row.no_surat_jalan}): ${catatan}`,
    });
    const pesan = `Selisih ${row.no_surat_jalan} (${row.nama_komoditas} ke ${row.tujuan}) sudah ditindaklanjuti admin: ${catatan}`;
    for (const id of new Set([row.id_petugas_gudang, row.id_petugas_penerima])) {
      await sendNotification(tx, { idAkunPenerima: id, jenisNotifikasi: 'tindak_lanjut_selisih', pesan });
    }
    return { id_konfirmasi: idKonfirmasi };
  });
}
