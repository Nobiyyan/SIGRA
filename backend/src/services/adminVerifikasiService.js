/** Ringkasan, persetujuan permintaan, verifikasi donasi, dan rekap pengungsi untuk admin. */
import { queryAll, queryOne, withTransaction } from '../config/db.js';
import { httpError } from '../utils/httpError.js';
import { numerik } from './adminMasterService.js';
import {
  getParameterPrioritas,
  getSettingNumber,
  hoursSince,
  nextPrefixedId,
  nowDateTimeStr,
  sendNotification,
  skorPrioritas,
  writeAuditLog,
} from './auditHelper.js';

function tambahHari(n) {
  return new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
}

export async function getAdminDashboard(user) {
  const [ambangHari, batasKirimJam] = await Promise.all([
    getSettingNumber({ queryOne }, 'ambang_hampir_kedaluwarsa_hari', 30),
    getSettingNumber({ queryOne }, 'batas_konfirmasi_distribusi_jam', 48),
  ]);
  const [nTransfer, nLaporan, nSelisih] = await Promise.all([
    // Database lama yang belum menjalankan 06_migrasi_pengajuan_transfer.sql belum punya tabel ini.
    queryOne(`SELECT COUNT(*) AS c FROM pengajuan_transfer WHERE status = 'menunggu'`).catch(() => ({ c: 0 })),
    queryOne(`SELECT COUNT(*) AS c FROM laporan_warga WHERE status <> 'selesai'`),
    queryOne(`SELECT COUNT(*) AS c FROM vw_penerimaan_bermasalah WHERE tindak_lanjut = 'belum'`),
  ]);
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
      transfer_menunggu: Number(nTransfer.c),
      laporan_terbuka: Number(nLaporan.c),
      selisih_belum: Number(nSelisih.c),
      pengiriman_terlambat: pengiriman.filter((p) => hoursSince(p.tgl_kirim) > batasKirimJam).length,
    },
    batas_konfirmasi_jam: batasKirimJam,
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

/** Hitung skor prioritas otomatis per posko berdasarkan formula BR-39. */
async function hitungSkorPrioritasPosko(db, idBencana = null) {
  const whereBnc = idBencana ? 'AND k.id_bencana = ?' : '';
  const params = idBencana ? [idBencana] : [];

  const [poskoRows, reqRows, latestPrioritasRows, bobot] = await Promise.all([
    db.queryAll(
      `SELECT k.id_posko, k.nama_posko, k.id_bencana, k.nama_bencana, k.status_posko,
              k.persen_terpenuhi, k.total_pengungsi, k.total_rentan
       FROM vw_kondisi_posko k
       WHERE k.is_aktif = 1 ${whereBnc}
       ORDER BY k.id_bencana, k.nama_posko`,
      params
    ),
    db.queryAll(
      `SELECT id_posko, MIN(tgl_pengajuan) AS tgl_tertua, COUNT(*) AS jumlah_permintaan_aktif
       FROM permintaan_posko
       WHERE status IN ('diajukan', 'disetujui', 'dipenuhi sebagian')
       GROUP BY id_posko`
    ),
    db.queryAll(
      `SELECT pp.id_posko, pp.urutan_prioritas_admin, pp.tgl_penetapan,
              pp.is_menyimpang_sistem, pp.alasan_menyimpang, a.nama_lengkap AS nama_admin
       FROM penetapan_prioritas pp
       JOIN akun a ON a.id_akun = pp.id_admin
       WHERE pp.tgl_penetapan = (
         SELECT MAX(p2.tgl_penetapan) FROM penetapan_prioritas p2 WHERE p2.id_posko = pp.id_posko
       )`
    ),
    getParameterPrioritas(db),
  ]);

  const reqByPosko = new Map(reqRows.map((r) => [r.id_posko, r]));
  const latestByPosko = new Map(latestPrioritasRows.map((r) => [r.id_posko, r]));

  const maxPengungsiByBencana = new Map();
  for (const p of poskoRows) {
    const cur = maxPengungsiByBencana.get(p.id_bencana) || 1;
    const val = Number(p.total_pengungsi || 0);
    if (val > cur) maxPengungsiByBencana.set(p.id_bencana, val);
  }

  const scored = poskoRows.map((p) => {
    const req = reqByPosko.get(p.id_posko);
    const totalPengungsi = Number(p.total_pengungsi || 0);
    const totalRentan = Number(p.total_rentan || 0);
    const persenTerpenuhi = Number(p.persen_terpenuhi ?? 100);
    const jumlahPermintaanAktif = Number(req?.jumlah_permintaan_aktif || 0);

    const maxBnc = maxPengungsiByBencana.get(p.id_bencana) || Math.max(1, totalPengungsi);
    const kekurangan = 1 - Math.min(100, Math.max(0, persenTerpenuhi)) / 100;
    const pengungsiRelatif = totalPengungsi / maxBnc;
    const proporsiRentan = totalPengungsi > 0 ? totalRentan / totalPengungsi : 0;
    const oldestWaitHours = req?.tgl_tertua ? hoursSince(req.tgl_tertua) : 0;
    const lamaMenunggu = Math.min(1, oldestWaitHours / bobot.batasJam);

    const skorSistem =
      jumlahPermintaanAktif > 0
        ? skorPrioritas(bobot, { kekurangan, pengungsiRelatif, proporsiRentan, lamaMenunggu })
        : 15.0;

    const latest = latestByPosko.get(p.id_posko);
    return {
      id_posko: p.id_posko,
      nama_posko: p.nama_posko,
      id_bencana: p.id_bencana,
      nama_bencana: p.nama_bencana,
      status_posko: p.status_posko,
      persen_terpenuhi: persenTerpenuhi,
      total_pengungsi: totalPengungsi,
      total_rentan: totalRentan,
      jumlah_permintaan_aktif: jumlahPermintaanAktif,
      skor_prioritas: skorSistem,
      urutan_prioritas_admin: latest ? Number(latest.urutan_prioritas_admin) : null,
      tgl_penetapan: latest?.tgl_penetapan || null,
      nama_admin_penetap: latest?.nama_admin || null,
      is_menyimpang_sistem: latest ? Boolean(latest.is_menyimpang_sistem) : false,
      alasan_menyimpang: latest?.alasan_menyimpang || null,
    };
  });

  // Beri urutan rekomendasi sistem (1..N) per bencana dari skor tertinggi
  const grouped = new Map();
  for (const item of scored) {
    if (!grouped.has(item.id_bencana)) grouped.set(item.id_bencana, []);
    grouped.get(item.id_bencana).push(item);
  }
  for (const list of grouped.values()) {
    list.sort((a, b) => b.skor_prioritas - a.skor_prioritas || b.total_pengungsi - a.total_pengungsi || a.nama_posko.localeCompare(b.nama_posko));
    list.forEach((item, idx) => {
      item.urutan_sistem = idx + 1;
    });
  }

  return scored;
}

/** Data halaman Penetapan Prioritas Wilayah (BR-39 s.d. BR-41). */
export async function getPrioritasWilayah() {
  const [bencana, posko, riwayat] = await Promise.all([
    queryAll(
      `SELECT id_bencana, nama_bencana, status, tgl_mulai
       FROM bencana
       WHERE status <> 'selesai'
       ORDER BY tgl_mulai DESC, id_bencana`
    ),
    hitungSkorPrioritasPosko({ queryAll }),
    queryAll(
      `SELECT pp.id_prioritas, pp.id_bencana, b.nama_bencana, pp.id_posko, p.nama_posko,
              pp.urutan_prioritas_admin, pp.is_menyimpang_sistem, pp.alasan_menyimpang,
              pp.tgl_penetapan, a.nama_lengkap AS nama_admin
       FROM penetapan_prioritas pp
       JOIN bencana b ON b.id_bencana = pp.id_bencana
       JOIN posko p ON p.id_posko = pp.id_posko
       JOIN akun a ON a.id_akun = pp.id_admin
       ORDER BY pp.tgl_penetapan DESC, pp.urutan_prioritas_admin ASC
       LIMIT 30`
    ),
  ]);

  return {
    bencana,
    posko,
    riwayat: numerik(riwayat),
  };
}

/** Simpan penetapan urutan prioritas wilayah oleh Admin (BR-40). */
export async function simpanPenetapanPrioritas(user, { id_bencana, urutan, alasan_menyimpang }) {
  return withTransaction(async (tx) => {
    const bencana = await tx.queryOne('SELECT * FROM bencana WHERE id_bencana = ?', [id_bencana]);
    if (!bencana) throw httpError(`Bencana ${id_bencana} tidak ditemukan`, 404);
    if (bencana.status === 'selesai') {
      throw httpError('Tidak dapat menetapkan prioritas untuk bencana yang sudah selesai', 409);
    }

    const poskoBencana = await hitungSkorPrioritasPosko(tx, id_bencana);
    if (!poskoBencana.length) {
      throw httpError('Tidak ada posko aktif pada bencana yang dipilih', 400);
    }
    const poskoMap = new Map(poskoBencana.map((p) => [p.id_posko, p]));

    const seenPosko = new Set();
    const seenRank = new Set();
    for (const item of urutan) {
      if (!poskoMap.has(item.id_posko)) {
        throw httpError(`Posko ${item.id_posko} tidak aktif atau bukan bagian dari bencana ${bencana.nama_bencana}`, 400);
      }
      if (seenPosko.has(item.id_posko)) {
        throw httpError(`Posko ${item.id_posko} duplikat dalam daftar urutan`, 400);
      }
      if (seenRank.has(item.urutan_prioritas_admin)) {
        throw httpError(`Nomor urutan #${item.urutan_prioritas_admin} tidak boleh sama antar posko`, 400);
      }
      seenPosko.add(item.id_posko);
      seenRank.add(item.urutan_prioritas_admin);
    }

    // Normalisasi urutan berdasarkan angka yang dikirim admin
    const sortedInput = [...urutan].sort((a, b) => a.urutan_prioritas_admin - b.urutan_prioritas_admin);
    const isMenyimpang = sortedInput.some((item, idx) => {
      const target = poskoMap.get(item.id_posko);
      return target.urutan_sistem !== idx + 1;
    });

    const alasanBersih = (alasan_menyimpang || '').trim();
    if (isMenyimpang && alasanBersih.length < 5) {
      throw httpError(
        'Alasan wajib diisi (minimal 5 karakter) karena urutan berbeda dari rekomendasi skor sistem',
        400
      );
    }

    const now = nowDateTimeStr();
    const savedIds = [];
    const ringkasanUrutan = [];

    for (let idx = 0; idx < sortedInput.length; idx += 1) {
      const item = sortedInput[idx];
      const rank = idx + 1;
      const pInfo = poskoMap.get(item.id_posko);
      const rowMenyimpang = pInfo.urutan_sistem !== rank ? 1 : 0;
      const idPrioritas = await nextPrefixedId(tx, 'penetapan_prioritas', 'id_prioritas', 'PRI-', 3);

      await tx.executeSql(
        `INSERT INTO penetapan_prioritas
           (id_prioritas, id_bencana, id_posko, id_admin, tgl_penetapan, urutan_prioritas_admin, is_menyimpang_sistem, alasan_menyimpang)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          idPrioritas,
          id_bencana,
          item.id_posko,
          user.id_akun,
          now,
          rank,
          rowMenyimpang,
          isMenyimpang ? alasanBersih : null,
        ]
      );
      savedIds.push(idPrioritas);
      ringkasanUrutan.push(`#${rank} ${pInfo.nama_posko}`);
    }

    await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'penetapan_prioritas',
      idRecord: savedIds[0],
      aksi: 'INSERT',
      nilaiLama: null,
      nilaiBaru: `${bencana.nama_bencana}: ${ringkasanUrutan.join(', ')}${isMenyimpang ? ` (override: ${alasanBersih})` : ' (sesuai rekomendasi sistem)'}`,
    });

    const petugasGudang = await tx.queryAll(
      `SELECT id_akun FROM akun WHERE peran = 'petugas_gudang' AND is_aktif = 1`
    );
    for (const pg of petugasGudang) {
      await sendNotification(tx, {
        idAkunPenerima: pg.id_akun,
        jenisNotifikasi: 'penetapan_prioritas',
        pesan: `Admin ${user.nama_lengkap} memperbarui urutan prioritas pengiriman untuk ${bencana.nama_bencana}: ${ringkasanUrutan.join(' → ')}`,
      });
    }

    return {
      id_bencana,
      saved_count: savedIds.length,
      is_menyimpang_sistem: isMenyimpang,
      urutan: ringkasanUrutan,
    };
  });
}

/** Daftar riwayat audit log untuk Admin (BR-46) dengan filter tabel, aksi, pelaku, tanggal, dan pencarian. */
export async function getAuditLogs(filters = {}) {
  const { tabel = '', aksi = '', id_akun = '', search = '', dari = '', sampai = '' } = filters;
  const limit = Math.min(500, Math.max(20, Number(filters.limit) || 200));

  const conds = [];
  const params = [];

  if (tabel) {
    conds.push('al.nama_tabel = ?');
    params.push(tabel);
  }
  if (aksi && ['INSERT', 'UPDATE', 'DELETE'].includes(String(aksi).toUpperCase())) {
    conds.push('al.aksi = ?');
    params.push(String(aksi).toUpperCase());
  }
  if (id_akun) {
    conds.push('al.id_akun = ?');
    params.push(id_akun);
  }
  if (dari) {
    conds.push('al.waktu_kejadian >= ?');
    params.push(`${dari} 00:00:00`);
  }
  if (sampai) {
    conds.push('al.waktu_kejadian <= ?');
    params.push(`${sampai} 23:59:59`);
  }
  if (search && String(search).trim()) {
    const q = `%${String(search).trim().toLowerCase()}%`;
    conds.push(
      `(LOWER(al.id_audit) LIKE ? OR LOWER(al.id_record) LIKE ? OR LOWER(al.nama_tabel) LIKE ?
        OR LOWER(COALESCE(al.nilai_lama, '')) LIKE ? OR LOWER(COALESCE(al.nilai_baru, '')) LIKE ?
        OR LOWER(a.nama_lengkap) LIKE ?)`
    );
    params.push(q, q, q, q, q, q);
  }

  const whereClause = conds.length ? `WHERE ${conds.join(' AND ')}` : '';

  const [logs, tablesRows, actorsRows] = await Promise.all([
    queryAll(
      `SELECT al.id_audit, al.id_akun, a.nama_lengkap, a.peran, a.email,
              al.waktu_kejadian, al.nama_tabel, al.id_record, al.aksi,
              al.nilai_lama, al.nilai_baru
       FROM audit_log al
       JOIN akun a ON a.id_akun = al.id_akun
       ${whereClause}
       ORDER BY al.waktu_kejadian DESC, al.id_audit DESC
       LIMIT ?`,
      [...params, limit]
    ),
    queryAll('SELECT DISTINCT nama_tabel FROM audit_log ORDER BY nama_tabel'),
    queryAll(
      `SELECT DISTINCT a.id_akun, a.nama_lengkap, a.peran
       FROM audit_log al
       JOIN akun a ON a.id_akun = al.id_akun
       ORDER BY a.nama_lengkap`
    ),
  ]);

  const summary = {
    total: logs.length,
    insert: logs.filter((l) => l.aksi === 'INSERT').length,
    update: logs.filter((l) => l.aksi === 'UPDATE').length,
    delete: logs.filter((l) => l.aksi === 'DELETE').length,
  };

  return {
    logs,
    summary,
    tables: tablesRows.map((r) => r.nama_tabel),
    actors: actorsRows,
  };
}
