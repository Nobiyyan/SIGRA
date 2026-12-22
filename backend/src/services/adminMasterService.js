/** Data master yang dikelola admin: bencana, gudang, posko, akun, serta komoditas beserta kategori dan satuannya. */
import bcrypt from 'bcryptjs';
import { queryAll, withTransaction } from '../config/db.js';
import { httpError } from '../utils/httpError.js';
import { nextPrefixedId, writeAuditLog } from './auditHelper.js';

const KOLOM_ANGKA = /^(jumlah|total|persen|kapasitas|stok|selisih|urutan|is|latitude|longitude)(_|$)/;

/** MySQL mengirim DECIMAL/SUM sebagai string; samakan jadi number seperti SQLite. */
export function numerik(rows) {
  return rows.map((row) =>
    Object.fromEntries(
      Object.entries(row).map(([k, v]) => [k, v !== null && KOLOM_ANGKA.test(k) ? Number(v) : v])
    )
  );
}

function ringkasPerubahan(lama, baru) {
  const beda = Object.keys(baru).filter((k) => String(lama[k] ?? '') !== String(baru[k] ?? ''));
  const teks = (o) => beda.map((k) => `${k}=${o[k] ?? '-'}`).join(', ');
  return { adaPerubahan: beda.length > 0, nilaiLama: teks(lama), nilaiBaru: teks(baru) };
}

// Nama tabel & kolom hanya berasal dari konstanta di berkas ini, tidak pernah dari input pengguna.
async function insertRow(tx, user, tabel, kolomId, data, auditData = data) {
  const kolom = Object.keys(data);
  await tx.executeSql(
    `INSERT INTO ${tabel} (${kolom.join(', ')}) VALUES (${kolom.map(() => '?').join(', ')})`,
    Object.values(data)
  );
  await writeAuditLog(tx, {
    idAkun: user.id_akun,
    namaTabel: tabel,
    idRecord: data[kolomId],
    aksi: 'INSERT',
    nilaiBaru: Object.entries(auditData)
      .map(([k, v]) => `${k}=${v ?? '-'}`)
      .join(', '),
  });
}

async function updateRow(tx, user, tabel, kolomId, lama, data) {
  const { adaPerubahan, nilaiLama, nilaiBaru } = ringkasPerubahan(lama, data);
  if (!adaPerubahan) return;
  const kolom = Object.keys(data);
  await tx.executeSql(
    `UPDATE ${tabel} SET ${kolom.map((k) => `${k} = ?`).join(', ')} WHERE ${kolomId} = ?`,
    [...Object.values(data), lama[kolomId]]
  );
  await writeAuditLog(tx, {
    idAkun: user.id_akun,
    namaTabel: tabel,
    idRecord: lama[kolomId],
    aksi: 'UPDATE',
    nilaiLama,
    nilaiBaru,
  });
}

async function ambil(tx, tabel, kolomId, id, label) {
  const row = await tx.queryOne(`SELECT * FROM ${tabel} WHERE ${kolomId} = ?`, [id]);
  if (!row) throw httpError(`${label} ${id} tidak ditemukan`, 404);
  return row;
}

async function hitung(tx, sql, params) {
  return Number((await tx.queryOne(sql, params)).c);
}

// ---------------------------------------------------------------- Bencana

export async function listBencana() {
  return numerik(await queryAll('SELECT * FROM vw_rekap_bencana ORDER BY tgl_mulai DESC'));
}

export async function createBencana(user, data) {
  return withTransaction(async (tx) => {
    const id_bencana = await nextPrefixedId(tx, 'bencana', 'id_bencana', 'BNC-', 2);
    await insertRow(tx, user, 'bencana', 'id_bencana', { id_bencana, ...data });
    return { id_bencana };
  });
}

export async function updateBencana(user, id, data) {
  return withTransaction(async (tx) => {
    const lama = await ambil(tx, 'bencana', 'id_bencana', id, 'Bencana');
    await updateRow(tx, user, 'bencana', 'id_bencana', lama, data);
    return { id_bencana: id };
  });
}

// ---------------------------------------------------------------- Gudang

export async function listGudang() {
  return numerik(await queryAll('SELECT * FROM vw_kapasitas_gudang ORDER BY id_gudang'));
}

export async function createGudang(user, data) {
  return withTransaction(async (tx) => {
    const id_gudang = await nextPrefixedId(tx, 'gudang', 'id_gudang', 'GDG-', 2);
    await insertRow(tx, user, 'gudang', 'id_gudang', { id_gudang, ...data, is_aktif: 1 });
    return { id_gudang };
  });
}

export async function updateGudang(user, id, data) {
  return withTransaction(async (tx) => {
    const lama = await ambil(tx, 'gudang', 'id_gudang', id, 'Gudang');
    const stok = await hitung(
      tx,
      `SELECT COALESCE(SUM(jumlah_sisa), 0) AS c FROM batch_stok WHERE id_gudang = ? AND status = 'tersedia'`,
      [id]
    );
    if (data.kapasitas_unit < stok) {
      throw httpError(`Kapasitas tidak boleh di bawah stok yang tersimpan sekarang (${stok} unit)`);
    }
    await updateRow(tx, user, 'gudang', 'id_gudang', lama, data);
    return { id_gudang: id };
  });
}

export async function setStatusGudang(user, id, isAktif) {
  return withTransaction(async (tx) => {
    const lama = await ambil(tx, 'gudang', 'id_gudang', id, 'Gudang');
    if (!isAktif) {
      const stok = await hitung(
        tx,
        'SELECT COUNT(*) AS c FROM batch_stok WHERE id_gudang = ? AND jumlah_sisa > 0',
        [id]
      );
      if (stok > 0) {
        throw httpError(`Gudang masih menyimpan ${stok} batch barang. Kosongkan dulu sebelum dinonaktifkan.`, 409);
      }
      const jalan = await hitung(
        tx,
        `SELECT COUNT(*) AS c FROM distribusi WHERE status = 'dikirim' AND (id_gudang_asal = ? OR id_gudang_tujuan = ?)`,
        [id, id]
      );
      if (jalan > 0) throw httpError(`Masih ada ${jalan} pengiriman berjalan dari/ke gudang ini.`, 409);
    }
    await updateRow(tx, user, 'gudang', 'id_gudang', lama, { is_aktif: isAktif ? 1 : 0 });
    return { id_gudang: id, is_aktif: isAktif };
  });
}

// ---------------------------------------------------------------- Posko

export async function listPosko() {
  return numerik(await queryAll('SELECT * FROM vw_kondisi_posko ORDER BY id_posko'));
}

async function pastikanBencanaBerjalan(tx, idBencana) {
  const bencana = await ambil(tx, 'bencana', 'id_bencana', idBencana, 'Bencana');
  if (bencana.status === 'selesai') {
    throw httpError('Bencana ini sudah selesai. Pilih bencana yang masih ditangani.');
  }
}

export async function createPosko(user, data) {
  return withTransaction(async (tx) => {
    await pastikanBencanaBerjalan(tx, data.id_bencana);
    const id_posko = await nextPrefixedId(tx, 'posko', 'id_posko', 'PSK-', 2);
    await insertRow(tx, user, 'posko', 'id_posko', { id_posko, ...data, is_aktif: 1 });
    return { id_posko };
  });
}

export async function updatePosko(user, id, data) {
  return withTransaction(async (tx) => {
    const lama = await ambil(tx, 'posko', 'id_posko', id, 'Posko');
    if (data.id_bencana !== lama.id_bencana) {
      await pastikanBencanaBerjalan(tx, data.id_bencana);
      const riwayat = await hitung(
        tx,
        `SELECT (SELECT COUNT(*) FROM permintaan_posko WHERE id_posko = ?)
              + (SELECT COUNT(*) FROM data_pengungsi WHERE id_posko = ?)
              + (SELECT COUNT(*) FROM donasi WHERE id_posko_preferensi = ? OR id_posko_alokasi = ?) AS c`,
        [id, id, id, id]
      );
      if (riwayat > 0) {
        throw httpError('Bencana tidak bisa diganti karena posko ini sudah punya riwayat data. Buat posko baru.', 409);
      }
    }
    await updateRow(tx, user, 'posko', 'id_posko', lama, data);
    return { id_posko: id };
  });
}

export async function setStatusPosko(user, id, isAktif) {
  return withTransaction(async (tx) => {
    const lama = await ambil(tx, 'posko', 'id_posko', id, 'Posko');
    if (isAktif) {
      await pastikanBencanaBerjalan(tx, lama.id_bencana);
    } else {
      const minta = await hitung(
        tx,
        `SELECT COUNT(*) AS c FROM permintaan_posko
         WHERE id_posko = ? AND status IN ('diajukan', 'disetujui', 'dipenuhi sebagian')`,
        [id]
      );
      if (minta > 0) throw httpError(`Posko masih punya ${minta} permintaan yang belum selesai.`, 409);
      const jalan = await hitung(
        tx,
        `SELECT COUNT(*) AS c FROM distribusi WHERE status = 'dikirim' AND id_posko_tujuan = ?`,
        [id]
      );
      if (jalan > 0) throw httpError(`Masih ada ${jalan} pengiriman menuju posko ini.`, 409);
    }
    await updateRow(tx, user, 'posko', 'id_posko', lama, { is_aktif: isAktif ? 1 : 0 });
    return { id_posko: id, is_aktif: isAktif };
  });
}

// ---------------------------------------------------------------- Akun

export async function listAkun() {
  return numerik(await queryAll('SELECT * FROM vw_daftar_akun ORDER BY id_akun'));
}

async function pastikanEmailBebas(tx, email, kecualiId = '') {
  const ada = await tx.queryOne('SELECT id_akun FROM akun WHERE LOWER(email) = ? AND id_akun <> ?', [
    email,
    kecualiId,
  ]);
  if (ada) throw httpError('Email sudah dipakai akun lain', 409);
}

/** Petugas wajib terikat ke satu unit aktif sesuai perannya; peran lain tidak punya unit (BR-02). */
async function tentukanUnit(tx, peran, idUnit) {
  const unit = { id_gudang: null, id_posko: null };
  if (peran === 'petugas_gudang') {
    if (!idUnit) throw httpError('Gudang tempat bertugas wajib dipilih');
    const g = await ambil(tx, 'gudang', 'id_gudang', idUnit, 'Gudang');
    if (!Number(g.is_aktif)) throw httpError('Gudang yang dipilih tidak aktif');
    unit.id_gudang = idUnit;
  } else if (peran === 'petugas_posko') {
    if (!idUnit) throw httpError('Posko tempat bertugas wajib dipilih');
    const p = await ambil(tx, 'posko', 'id_posko', idUnit, 'Posko');
    if (!Number(p.is_aktif)) throw httpError('Posko yang dipilih tidak aktif');
    unit.id_posko = idUnit;
  }
  return unit;
}

export async function createAkun(user, data) {
  // Hash dihitung sebelum transaksi agar transaksi tetap singkat.
  const password_hash = await bcrypt.hash(data.password, 10);
  return withTransaction(async (tx) => {
    await pastikanEmailBebas(tx, data.email);
    const unit = await tentukanUnit(tx, data.peran, data.id_unit);
    const id_akun = await nextPrefixedId(tx, 'akun', 'id_akun', 'USR-', 2);
    const publik = {
      id_akun,
      nama_lengkap: data.nama_lengkap,
      email: data.email,
      no_telepon: data.no_telepon || null,
      peran: data.peran,
      ...unit,
      is_aktif: 1,
    };
    // Audit log tidak menyimpan kontak pribadi maupun kata sandi.
    const audit = { nama_lengkap: publik.nama_lengkap, peran: publik.peran, unit: data.id_unit };
    await insertRow(tx, user, 'akun', 'id_akun', { ...publik, password_hash }, audit);
    return { id_akun };
  });
}

export async function updateAkun(user, id, data) {
  const password_hash = data.password ? await bcrypt.hash(data.password, 10) : null;
  return withTransaction(async (tx) => {
    const lama = await ambil(tx, 'akun', 'id_akun', id, 'Akun');
    if (lama.peran === 'warga_donatur') {
      throw httpError('Data akun warga hanya boleh diubah oleh pemiliknya', 403);
    }
    await pastikanEmailBebas(tx, data.email, id);
    const unitLama = lama.id_gudang || lama.id_posko;
    const unit =
      data.id_unit === unitLama
        ? { id_gudang: lama.id_gudang, id_posko: lama.id_posko }
        : await tentukanUnit(tx, lama.peran, data.id_unit);
    await tx.executeSql(
      `UPDATE akun
       SET nama_lengkap = ?, email = ?, no_telepon = ?, id_gudang = ?, id_posko = ?, password_hash = ?
       WHERE id_akun = ?`,
      [
        data.nama_lengkap,
        data.email,
        data.no_telepon || null,
        unit.id_gudang,
        unit.id_posko,
        password_hash || lama.password_hash,
        id,
      ]
    );
    const unitBaru = unit.id_gudang || unit.id_posko;
    await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'akun',
      idRecord: id,
      aksi: 'UPDATE',
      nilaiLama: `unit=${unitLama || '-'}`,
      nilaiBaru: `unit=${unitBaru || '-'}, data akun diperbarui${password_hash ? ', kata sandi diatur ulang' : ''}`,
    });
    return { id_akun: id };
  });
}

export async function setStatusAkun(user, id, isAktif) {
  if (id === user.id_akun) throw httpError('Anda tidak bisa menonaktifkan akun sendiri', 409);
  return withTransaction(async (tx) => {
    const lama = await ambil(tx, 'akun', 'id_akun', id, 'Akun');
    await updateRow(tx, user, 'akun', 'id_akun', lama, { is_aktif: isAktif ? 1 : 0 });
    return { id_akun: id, is_aktif: isAktif };
  });
}

// ---------------------------------------------------------------- Komoditas, kategori, satuan

// Berapa kali komoditas sudah dipakai di data transaksi; yang sudah dipakai tidak boleh dihapus.
const PEMAKAIAN_KOMODITAS = `(SELECT COUNT(*) FROM batch_stok x WHERE x.id_komoditas = k.id_komoditas)
     + (SELECT COUNT(*) FROM permintaan_posko x WHERE x.id_komoditas = k.id_komoditas)
     + (SELECT COUNT(*) FROM donasi x WHERE x.id_komoditas = k.id_komoditas)
     + (SELECT COUNT(*) FROM pengajuan_transfer x WHERE x.id_komoditas = k.id_komoditas)`;

export async function listKomoditas() {
  const [komoditas, kategori, satuan] = await Promise.all([
    queryAll(
      `SELECT k.id_komoditas, k.nama_komoditas, k.id_kategori, kat.nama_kategori, k.id_satuan, s.nama_satuan,
              k.punya_kedaluwarsa, k.ambang_menipis,
              COALESCE((SELECT SUM(b.jumlah_sisa) FROM batch_stok b
                        WHERE b.id_komoditas = k.id_komoditas AND b.status = 'tersedia'), 0) AS total_stok,
              ${PEMAKAIAN_KOMODITAS} AS jumlah_pemakaian
       FROM komoditas k
       JOIN kategori_komoditas kat ON kat.id_kategori = k.id_kategori
       JOIN satuan s ON s.id_satuan = k.id_satuan
       ORDER BY k.id_komoditas`
    ),
    queryAll(
      `SELECT kat.id_kategori, kat.nama_kategori,
              (SELECT COUNT(*) FROM komoditas k WHERE k.id_kategori = kat.id_kategori) AS jumlah_komoditas
       FROM kategori_komoditas kat ORDER BY kat.id_kategori`
    ),
    queryAll(
      `SELECT s.id_satuan, s.nama_satuan,
              (SELECT COUNT(*) FROM komoditas k WHERE k.id_satuan = s.id_satuan) AS jumlah_komoditas
       FROM satuan s ORDER BY s.id_satuan`
    ),
  ]);
  return {
    komoditas: numerik(komoditas).map((k) => ({
      ...k,
      punya_kedaluwarsa: Number(k.punya_kedaluwarsa) === 1,
      ambang_menipis: Number(k.ambang_menipis),
    })),
    kategori: numerik(kategori),
    satuan: numerik(satuan),
  };
}

async function pastikanNamaBebas(tx, tabel, kolomNama, kolomId, nama, kecualiId, label) {
  const ada = await tx.queryOne(
    `SELECT ${kolomId} AS id FROM ${tabel} WHERE LOWER(${kolomNama}) = LOWER(?) AND ${kolomId} <> ?`,
    [nama, kecualiId || '']
  );
  if (ada) throw httpError(`${label} "${nama}" sudah ada`, 409);
}

async function hapusRow(tx, user, tabel, kolomId, lama, ringkasan) {
  await tx.executeSql(`DELETE FROM ${tabel} WHERE ${kolomId} = ?`, [lama[kolomId]]);
  await writeAuditLog(tx, {
    idAkun: user.id_akun,
    namaTabel: tabel,
    idRecord: lama[kolomId],
    aksi: 'DELETE',
    nilaiLama: ringkasan,
  });
}

function dataKomoditas(data) {
  return {
    nama_komoditas: data.nama_komoditas,
    id_kategori: data.id_kategori,
    id_satuan: data.id_satuan,
    punya_kedaluwarsa: data.punya_kedaluwarsa ? 1 : 0,
    ambang_menipis: data.ambang_menipis,
  };
}

async function pastikanRujukanKomoditas(tx, data) {
  await ambil(tx, 'kategori_komoditas', 'id_kategori', data.id_kategori, 'Kategori');
  await ambil(tx, 'satuan', 'id_satuan', data.id_satuan, 'Satuan');
}

export async function createKomoditas(user, data) {
  return withTransaction(async (tx) => {
    await pastikanRujukanKomoditas(tx, data);
    await pastikanNamaBebas(tx, 'komoditas', 'nama_komoditas', 'id_komoditas', data.nama_komoditas, null, 'Komoditas');
    const id_komoditas = await nextPrefixedId(tx, 'komoditas', 'id_komoditas', 'KMD-', 2);
    await insertRow(tx, user, 'komoditas', 'id_komoditas', { id_komoditas, ...dataKomoditas(data) });
    return { id_komoditas };
  });
}

export async function updateKomoditas(user, id, data) {
  return withTransaction(async (tx) => {
    const lama = await ambil(tx, 'komoditas', 'id_komoditas', id, 'Komoditas');
    await pastikanRujukanKomoditas(tx, data);
    await pastikanNamaBebas(tx, 'komoditas', 'nama_komoditas', 'id_komoditas', data.nama_komoditas, id, 'Komoditas');
    const baru = dataKomoditas(data);
    // Satuan dan sifat kedaluwarsa menentukan arti stok yang sudah tercatat, jadi dikunci setelah ada batch.
    const adaBatch = await hitung(tx, 'SELECT COUNT(*) AS c FROM batch_stok WHERE id_komoditas = ?', [id]);
    if (adaBatch > 0 && baru.id_satuan !== lama.id_satuan) {
      throw httpError('Satuan tidak bisa diganti karena komoditas ini sudah punya stok tercatat. Buat komoditas baru.', 409);
    }
    if (adaBatch > 0 && baru.punya_kedaluwarsa !== Number(lama.punya_kedaluwarsa)) {
      throw httpError('Sifat kedaluwarsa tidak bisa diganti karena komoditas ini sudah punya stok tercatat.', 409);
    }
    await updateRow(tx, user, 'komoditas', 'id_komoditas', lama, baru);
    return { id_komoditas: id };
  });
}

export async function deleteKomoditas(user, id) {
  return withTransaction(async (tx) => {
    const lama = await ambil(tx, 'komoditas', 'id_komoditas', id, 'Komoditas');
    const dipakai = await hitung(
      tx,
      `SELECT ${PEMAKAIAN_KOMODITAS} AS c FROM komoditas k WHERE k.id_komoditas = ?`,
      [id]
    );
    if (dipakai > 0) {
      throw httpError(`${lama.nama_komoditas} sudah dipakai di ${dipakai} data stok, permintaan, atau donasi, jadi tidak bisa dihapus.`, 409);
    }
    await hapusRow(tx, user, 'komoditas', 'id_komoditas', lama, `nama_komoditas=${lama.nama_komoditas}`);
    return { id_komoditas: id };
  });
}

/** Kategori dan satuan punya bentuk yang sama: id + nama unik, dipakai oleh komoditas. */
const REFERENSI = {
  kategori: { tabel: 'kategori_komoditas', id: 'id_kategori', nama: 'nama_kategori', prefix: 'KAT-', label: 'Kategori' },
  satuan: { tabel: 'satuan', id: 'id_satuan', nama: 'nama_satuan', prefix: 'SAT-', label: 'Satuan' },
};

export async function createReferensi(user, jenis, nama) {
  const r = REFERENSI[jenis];
  return withTransaction(async (tx) => {
    await pastikanNamaBebas(tx, r.tabel, r.nama, r.id, nama, null, r.label);
    const id = await nextPrefixedId(tx, r.tabel, r.id, r.prefix, 2);
    await insertRow(tx, user, r.tabel, r.id, { [r.id]: id, [r.nama]: nama });
    return { [r.id]: id };
  });
}

export async function updateReferensi(user, jenis, id, nama) {
  const r = REFERENSI[jenis];
  return withTransaction(async (tx) => {
    const lama = await ambil(tx, r.tabel, r.id, id, r.label);
    await pastikanNamaBebas(tx, r.tabel, r.nama, r.id, nama, id, r.label);
    await updateRow(tx, user, r.tabel, r.id, lama, { [r.nama]: nama });
    return { [r.id]: id };
  });
}

export async function deleteReferensi(user, jenis, id) {
  const r = REFERENSI[jenis];
  return withTransaction(async (tx) => {
    const lama = await ambil(tx, r.tabel, r.id, id, r.label);
    const dipakai = await hitung(tx, `SELECT COUNT(*) AS c FROM komoditas WHERE ${r.id} = ?`, [id]);
    if (dipakai > 0) {
      throw httpError(`${r.label} "${lama[r.nama]}" masih dipakai oleh ${dipakai} komoditas, jadi tidak bisa dihapus.`, 409);
    }
    await hapusRow(tx, user, r.tabel, r.id, lama, `${r.nama}=${lama[r.nama]}`);
    return { [r.id]: id };
  });
}
