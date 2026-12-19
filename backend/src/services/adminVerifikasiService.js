/** Ringkasan, persetujuan permintaan, verifikasi donasi, dan rekap pengungsi untuk admin. */
import { queryAll, queryOne, withTransaction } from '../config/db.js';
import { httpError } from '../utils/httpError.js';
import { numerik } from './adminMasterService.js';
import { getSettingNumber, nowDateTimeStr, sendNotification, writeAuditLog } from './auditHelper.js';

function tambahHari(n) {
  return new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
}

export async function getAdminDashboard(user) {
  const ambangHari = await getSettingNumber({ queryOne }, 'ambang_hampir_kedaluwarsa_hari', 30);
  const [posko, menipis, kedaluwarsa, pengiriman, bermasalah, nPermintaan, nDonasi, notifikasi] =
    await Promise.all([
      queryAll('SELECT * FROM vw_kondisi_posko WHERE is_aktif = 1 ORDER BY persen_terpenuhi, total_pengungsi DESC'),
      queryAll(
        `SELECT * FROM vw_stok_gudang_ringkasan WHERE status_stok = 'menipis' ORDER BY total_stok_tersedia`
      ),
      queryAll(
        `SELECT * FROM vw_urutan_fefo WHERE tgl_kedaluwarsa IS NOT NULL AND tgl_kedaluwarsa <= ?
         ORDER BY tgl_kedaluwarsa`,
        [tambahHari(ambangHari)]
      ),
      queryAll(`SELECT * FROM vw_riwayat_pengiriman WHERE status = 'dikirim' ORDER BY tgl_kirim DESC`),
      queryAll('SELECT * FROM vw_penerimaan_bermasalah ORDER BY tgl_terima DESC LIMIT 10'),
      queryOne('SELECT COUNT(*) AS c FROM vw_permintaan_menunggu'),
      queryOne('SELECT COUNT(*) AS c FROM vw_donasi_menunggu'),
      queryAll('SELECT * FROM notifikasi WHERE id_akun_penerima = ? ORDER BY waktu_kirim DESC LIMIT 20', [
        user.id_akun,
      ]),
    ]);

  const poskoNum = numerik(posko);
  return {
    metrics: {
      posko_aktif: poskoNum.length,
      posko_kritis: poskoNum.filter((p) => p.status_posko === 'kritis').length,
      total_pengungsi: poskoNum.reduce((s, p) => s + p.total_pengungsi, 0),
      total_rentan: poskoNum.reduce((s, p) => s + p.total_rentan, 0),
      permintaan_menunggu: Number(nPermintaan.c),
      donasi_menunggu: Number(nDonasi.c),
    },
    ambang_kedaluwarsa_hari: ambangHari,
    posko: poskoNum,
    stok_menipis: numerik(menipis),
    hampir_kedaluwarsa: numerik(kedaluwarsa),
    pengiriman_berjalan: numerik(pengiriman),
    penerimaan_bermasalah: numerik(bermasalah),
    notifikasi,
  };
}

export async function getPersetujuan() {
  const [permintaan, donasi, riwayatPermintaan, riwayatDonasi, posko] = await Promise.all([
    queryAll('SELECT * FROM vw_permintaan_menunggu ORDER BY persen_terpenuhi, tgl_pengajuan'),
    queryAll('SELECT * FROM vw_donasi_menunggu ORDER BY tgl_pengajuan'),
    queryAll(
      'SELECT * FROM vw_pemenuhan_permintaan WHERE tgl_keputusan IS NOT NULL ORDER BY tgl_keputusan DESC LIMIT 15'
    ),
    queryAll(
      `SELECT d.kode_donasi, d.status, d.tgl_verifikasi, d.alasan_verifikasi_tolak, d.jumlah,
              v.nama_komoditas, v.nama_satuan, v.posko_tujuan, adm.nama_lengkap AS nama_verifikator
       FROM donasi d
       JOIN vw_lacak_donasi_publik v ON v.kode_donasi = d.kode_donasi
       LEFT JOIN akun adm ON adm.id_akun = d.id_verifikator
       WHERE d.tgl_verifikasi IS NOT NULL
       ORDER BY d.tgl_verifikasi DESC LIMIT 15`
    ),
    queryAll(
      `SELECT id_posko, nama_posko, id_bencana, status_posko, persen_terpenuhi
       FROM vw_kondisi_posko WHERE is_aktif = 1 ORDER BY persen_terpenuhi, nama_posko`
    ),
  ]);
  return {
    permintaan: numerik(permintaan),
    donasi: numerik(donasi),
    riwayat_permintaan: numerik(riwayatPermintaan),
    riwayat_donasi: numerik(riwayatDonasi),
    posko: numerik(posko),
  };
}

/** Admin memutuskan permintaan posko. `alasan` wajib saat menolak (divalidasi di route). */
export async function putuskanPermintaan(user, idPermintaan, { setuju, alasan = null }) {
  return withTransaction(async (tx) => {
    const req = await tx.queryOne(
      `SELECT pr.*, k.nama_komoditas, s.nama_satuan, p.nama_posko
       FROM permintaan_posko pr
       JOIN posko p ON p.id_posko = pr.id_posko
       JOIN komoditas k ON k.id_komoditas = pr.id_komoditas
       JOIN satuan s ON s.id_satuan = k.id_satuan
       WHERE pr.id_permintaan = ?`,
      [idPermintaan]
    );
    if (!req) throw httpError(`Permintaan ${idPermintaan} tidak ditemukan`, 404);
    if (req.status !== 'diajukan') {
      throw httpError(`Permintaan ${idPermintaan} sudah berstatus '${req.status}'`, 409);
    }

    const status = setuju ? 'disetujui' : 'ditolak';
    await tx.executeSql(
      `UPDATE permintaan_posko
       SET status = ?, id_admin_verifikator = ?, tgl_keputusan = ?, alasan_tolak = ?
       WHERE id_permintaan = ? AND status = 'diajukan'`,
      [status, user.id_akun, nowDateTimeStr(), alasan, idPermintaan]
    );
    await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'permintaan_posko',
      idRecord: idPermintaan,
      aksi: 'UPDATE',
      nilaiLama: 'status=diajukan',
      nilaiBaru: `status=${status}${alasan ? ` (${alasan})` : ''}`,
    });

    const ringkas = `${Number(req.jumlah_diminta)} ${req.nama_satuan} ${req.nama_komoditas}`;
    await sendNotification(tx, {
      idAkunPenerima: req.id_petugas_posko,
      jenisNotifikasi: 'status_permintaan',
      pesan: setuju
        ? `Permintaan ${idPermintaan} (${ringkas}) disetujui oleh admin ${user.nama_lengkap}`
        : `Permintaan ${idPermintaan} (${ringkas}) ditolak admin: ${alasan}`,
    });
    if (setuju) {
      const petugasGudang = await tx.queryAll(
        `SELECT DISTINCT a.id_akun
         FROM akun a
         JOIN vw_urutan_fefo f ON f.id_gudang = a.id_gudang
         WHERE a.peran = 'petugas_gudang' AND a.is_aktif = 1 AND f.id_komoditas = ?`,
        [req.id_komoditas]
      );
      for (const p of petugasGudang) {
        await sendNotification(tx, {
          idAkunPenerima: p.id_akun,
          jenisNotifikasi: 'permintaan_disetujui',
          pesan: `Permintaan ${idPermintaan} (${req.nama_posko}, ${ringkas}) telah disetujui dan siap dikirim`,
        });
      }
    }
    return { id_permintaan: idPermintaan, status };
  });
}

async function ambilDonasiDiajukan(tx, kodeDonasi) {
  const don = await tx.queryOne('SELECT * FROM donasi WHERE kode_donasi = ?', [kodeDonasi]);
  if (!don) throw httpError(`Donasi ${kodeDonasi} tidak ditemukan`, 404);
  if (don.status !== 'diajukan') throw httpError(`Donasi ${kodeDonasi} sudah berstatus '${don.status}'`, 409);
  return don;
}

export async function verifikasiDonasi(user, kodeDonasi, { id_posko_alokasi, catatan_pengalihan }) {
  return withTransaction(async (tx) => {
    const don = await ambilDonasiDiajukan(tx, kodeDonasi);
    const idPosko = id_posko_alokasi || don.id_posko_preferensi || null;
    const dialihkan = Boolean(don.id_posko_preferensi) && idPosko !== don.id_posko_preferensi;
    if (dialihkan && (catatan_pengalihan || '').length < 5) {
      throw httpError('Alasan pengalihan wajib diisi (minimal 5 karakter) karena tujuan berbeda dari pilihan donatur');
    }
    let posko = null;
    if (idPosko) {
      posko = await tx.queryOne('SELECT * FROM posko WHERE id_posko = ? AND is_aktif = 1', [idPosko]);
      if (!posko) throw httpError('Posko tujuan tidak aktif. Pilih posko lain.');
      if (posko.id_bencana !== don.id_bencana) {
        throw httpError('Posko tujuan harus menangani bencana yang sama dengan donasi');
      }
    }

    await tx.executeSql(
      `UPDATE donasi
       SET status = 'diverifikasi', id_verifikator = ?, tgl_verifikasi = ?, id_posko_alokasi = ?, catatan_pengalihan = ?
       WHERE kode_donasi = ? AND status = 'diajukan'`,
      [user.id_akun, nowDateTimeStr(), idPosko, dialihkan ? catatan_pengalihan : null, kodeDonasi]
    );
    await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'donasi',
      idRecord: kodeDonasi,
      aksi: 'UPDATE',
      nilaiLama: 'status=diajukan',
      nilaiBaru: `status=diverifikasi, tujuan=${idPosko || 'umum'}${dialihkan ? ` (dialihkan: ${catatan_pengalihan})` : ''}`,
    });
    await sendNotification(tx, {
      idAkunPenerima: don.id_donatur,
      jenisNotifikasi: dialihkan ? 'pengalihan_donasi' : 'status_donasi',
      pesan: dialihkan
        ? `Donasi ${kodeDonasi} diverifikasi dan tujuannya dialihkan ke ${posko.nama_posko}: ${catatan_pengalihan}`
        : `Donasi ${kodeDonasi} telah diverifikasi. Silakan antar barang sesuai jadwal.`,
    });
    return { kode_donasi: kodeDonasi, status: 'diverifikasi' };
  });
}

export async function tolakDonasi(user, kodeDonasi, { alasan }) {
  return withTransaction(async (tx) => {
    const don = await ambilDonasiDiajukan(tx, kodeDonasi);
    await tx.executeSql(
      `UPDATE donasi
       SET status = 'ditolak', id_verifikator = ?, tgl_verifikasi = ?, alasan_verifikasi_tolak = ?
       WHERE kode_donasi = ? AND status = 'diajukan'`,
      [user.id_akun, nowDateTimeStr(), alasan, kodeDonasi]
    );
    await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'donasi',
      idRecord: kodeDonasi,
      aksi: 'UPDATE',
      nilaiLama: 'status=diajukan',
      nilaiBaru: `status=ditolak (${alasan})`,
    });
    await sendNotification(tx, {
      idAkunPenerima: don.id_donatur,
      jenisNotifikasi: 'status_donasi',
      pesan: `Donasi ${kodeDonasi} ditolak admin: ${alasan}`,
    });
    return { kode_donasi: kodeDonasi, status: 'ditolak' };
  });
}

export async function getRekapPengungsi() {
  const [posko, riwayat] = await Promise.all([
    queryAll(
      `SELECT k.id_posko, k.nama_posko, k.nama_bencana, k.kapasitas_pengungsi, k.total_pengungsi, k.total_rentan,
              k.terakhir_diperbarui, t.jumlah_dewasa, t.jumlah_anak, t.jumlah_bayi, t.jumlah_lansia
       FROM vw_kondisi_posko k
       LEFT JOIN vw_pengungsi_terbaru t ON t.id_posko = k.id_posko
       WHERE k.is_aktif = 1
       ORDER BY k.total_pengungsi DESC`
    ),
    queryAll('SELECT * FROM vw_tren_pengungsi ORDER BY tgl_catat DESC, id_data_pengungsi DESC LIMIT 300'),
  ]);
  return { posko: numerik(posko), riwayat: numerik(riwayat) };
}
