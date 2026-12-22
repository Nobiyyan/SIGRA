/** Pengaturan sistem yang boleh diubah admin: bobot skor prioritas, batas waktu, dan ambang status posko. */
import { queryAll, withTransaction } from '../config/db.js';
import { httpError } from '../utils/httpError.js';
import { nowDateTimeStr, writeAuditLog } from './auditHelper.js';

// Kunci lain di pengaturan_sistem (mis. ambang kedaluwarsa) diatur dari halamannya sendiri.
const ATURAN = {
  bobot_prioritas_kekurangan: { min: 0, max: 1, desimal: 2 },
  bobot_prioritas_pengungsi: { min: 0, max: 1, desimal: 2 },
  bobot_prioritas_rentan: { min: 0, max: 1, desimal: 2 },
  bobot_prioritas_menunggu: { min: 0, max: 1, desimal: 2 },
  batas_persetujuan_permintaan_jam: { min: 1, max: 720 },
  batas_konfirmasi_distribusi_jam: { min: 1, max: 720 },
  batas_pembaruan_pengungsi_jam: { min: 1, max: 720 },
  batas_laporan_warga_per_hari: { min: 1, max: 100 },
  ambang_peta_posko_aman_persen: { min: 1, max: 100 },
  ambang_peta_posko_menipis_persen: { min: 0, max: 99 },
};
const KUNCI = Object.keys(ATURAN);
const BOBOT = KUNCI.filter((k) => k.startsWith('bobot_prioritas_'));

export async function getPengaturan() {
  const rows = await queryAll(
    `SELECT p.kunci_pengaturan, p.nilai_pengaturan, p.deskripsi, p.diperbarui_pada, a.nama_lengkap AS diubah_oleh
     FROM pengaturan_sistem p
     LEFT JOIN akun a ON a.id_akun = p.diubah_oleh
     WHERE p.kunci_pengaturan IN (${KUNCI.map(() => '?').join(', ')})`,
    KUNCI
  );
  return rows.map((r) => ({ ...r, nilai_pengaturan: Number(r.nilai_pengaturan), ...ATURAN[r.kunci_pengaturan] }));
}

function bersihkan(kunci, nilai) {
  const aturan = ATURAN[kunci];
  if (!aturan) throw httpError(`Pengaturan "${kunci}" tidak bisa diubah dari sini`);
  if (!Number.isFinite(nilai)) throw httpError(`Nilai ${kunci} harus berupa angka`);
  if (!aturan.desimal && !Number.isInteger(nilai)) throw httpError(`Nilai ${kunci} harus bilangan bulat`);
  if (nilai < aturan.min || nilai > aturan.max) {
    throw httpError(`Nilai ${kunci} harus di antara ${aturan.min} dan ${aturan.max}`);
  }
  return aturan.desimal ? Number(nilai.toFixed(aturan.desimal)) : nilai;
}

/** `nilai`: { kunci: angka }. Hanya kunci yang dikirim yang diubah; aturan gabungan dicek atas nilai akhir. */
export async function simpanPengaturan(user, nilai) {
  const masuk = Object.entries(nilai).map(([k, v]) => [k, bersihkan(k, v)]);
  if (!masuk.length) throw httpError('Tidak ada pengaturan yang dikirim');

  return withTransaction(async (tx) => {
    const lamaRows = await tx.queryAll(
      `SELECT kunci_pengaturan, nilai_pengaturan FROM pengaturan_sistem
       WHERE kunci_pengaturan IN (${KUNCI.map(() => '?').join(', ')})`,
      KUNCI
    );
    const lama = new Map(lamaRows.map((r) => [r.kunci_pengaturan, Number(r.nilai_pengaturan)]));
    const akhir = new Map([...lama, ...masuk]);

    if (masuk.some(([k]) => BOBOT.includes(k))) {
      const total = BOBOT.reduce((s, k) => s + (akhir.get(k) || 0), 0);
      if (Math.abs(total - 1) > 0.001) {
        throw httpError(`Jumlah keempat bobot harus 1,00 (sekarang ${total.toFixed(2).replace('.', ',')})`);
      }
    }
    if (akhir.get('ambang_peta_posko_menipis_persen') >= akhir.get('ambang_peta_posko_aman_persen')) {
      throw httpError('Ambang "menipis" harus lebih kecil dari ambang "aman"');
    }

    const waktu = nowDateTimeStr();
    const berubah = [];
    for (const [kunci, v] of masuk) {
      if (lama.get(kunci) === v) continue;
      const teks = BOBOT.includes(kunci) ? v.toFixed(2) : String(v);
      const res = await tx.executeSql(
        `UPDATE pengaturan_sistem SET nilai_pengaturan = ?, diubah_oleh = ?, diperbarui_pada = ? WHERE kunci_pengaturan = ?`,
        [teks, user.id_akun, waktu, kunci]
      );
      const jumlah = Number(res.affectedRows ?? res.changes ?? 0);
      if (!jumlah) {
        await tx.executeSql(
          `INSERT INTO pengaturan_sistem (kunci_pengaturan, nilai_pengaturan, deskripsi, diubah_oleh, diperbarui_pada)
           VALUES (?, ?, NULL, ?, ?)`,
          [kunci, teks, user.id_akun, waktu]
        );
      }
      await writeAuditLog(tx, {
        idAkun: user.id_akun,
        namaTabel: 'pengaturan_sistem',
        idRecord: kunci,
        aksi: jumlah ? 'UPDATE' : 'INSERT',
        nilaiLama: lama.has(kunci) ? `${kunci}=${lama.get(kunci)}` : null,
        nilaiBaru: `${kunci}=${teks}`,
      });
      berubah.push(kunci);
    }
    return { diubah: berubah };
  });
}
