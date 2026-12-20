import bcrypt from 'bcryptjs';
import { queryAll, queryOne, executeSql } from '../config/db.js';

const PUBLIC_COLUMNS = `
  a.id_akun, a.nama_lengkap, a.email, a.no_telepon, a.peran,
  a.id_gudang, g.nama_gudang, a.id_posko, p.nama_posko, a.is_aktif
`;

const FROM_AKUN = `
  FROM akun a
  LEFT JOIN gudang g ON g.id_gudang = a.id_gudang
  LEFT JOIN posko p ON p.id_posko = a.id_posko
`;

export class AuthError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function toPublic(row) {
  if (!row) return null;
  return {
    idAkun: row.id_akun,
    namaLengkap: row.nama_lengkap,
    email: row.email,
    noTelepon: row.no_telepon,
    peran: row.peran,
    idGudang: row.id_gudang,
    namaGudang: row.nama_gudang,
    idPosko: row.id_posko,
    namaPosko: row.nama_posko,
  };
}

export async function findAkunById(idAkun) {
  const row = await queryOne(`SELECT ${PUBLIC_COLUMNS} ${FROM_AKUN} WHERE a.id_akun = ?`, [idAkun]);
  if (!row || !Number(row.is_aktif)) return null;
  return toPublic(row);
}

export async function loginAkun(email, password) {
  const row = await queryOne(
    `SELECT ${PUBLIC_COLUMNS}, a.password_hash ${FROM_AKUN} WHERE LOWER(a.email) = ?`,
    [email.toLowerCase()]
  );
  // Pesan sama untuk email tidak ada & password salah agar email tidak bisa ditebak.
  const ok = row && (await bcrypt.compare(password, row.password_hash));
  if (!ok) throw new AuthError('Email atau kata sandi salah.', 401);
  if (!Number(row.is_aktif)) throw new AuthError('Akun ini sudah dinonaktifkan. Hubungi admin BPBD.', 403);
  return toPublic(row);
}

async function nextAkunId() {
  const rows = await queryAll(`SELECT id_akun FROM akun WHERE id_akun LIKE 'USR-%'`);
  const max = rows.reduce((m, r) => Math.max(m, Number(String(r.id_akun).slice(4)) || 0), 0);
  return `USR-${String(max + 1).padStart(2, '0')}`;
}

export async function registerDonatur({ namaLengkap, email, noTelepon, password }) {
  const exists = await queryOne(`SELECT id_akun FROM akun WHERE LOWER(email) = ?`, [email.toLowerCase()]);
  if (exists) throw new AuthError('Email sudah terdaftar. Silakan masuk.', 409);

  const idAkun = await nextAkunId();
  const hash = await bcrypt.hash(password, 10);
  await executeSql(
    `INSERT INTO akun (id_akun, nama_lengkap, email, password_hash, no_telepon, peran, id_gudang, id_posko, is_aktif)
     VALUES (?, ?, ?, ?, ?, 'warga_donatur', NULL, NULL, 1)`,
    [idAkun, namaLengkap, email.toLowerCase(), hash, noTelepon || null]
  );
  return findAkunById(idAkun);
}

export async function updateProfilAkun(idAkun, { namaLengkap, noTelepon, passwordLama, passwordBaru }) {
  const row = await queryOne(`SELECT id_akun, password_hash, is_aktif FROM akun WHERE id_akun = ?`, [idAkun]);
  if (!row || !Number(row.is_aktif)) throw new AuthError('Akun tidak ditemukan atau nonaktif.', 404);

  if (passwordBaru) {
    const ok = await bcrypt.compare(passwordLama || '', row.password_hash);
    if (!ok) throw new AuthError('Kata sandi lama tidak sesuai.', 400);
    const hash = await bcrypt.hash(passwordBaru, 10);
    await executeSql(
      `UPDATE akun SET nama_lengkap = ?, no_telepon = ?, password_hash = ? WHERE id_akun = ?`,
      [namaLengkap, noTelepon || null, hash, idAkun]
    );
  } else {
    await executeSql(
      `UPDATE akun SET nama_lengkap = ?, no_telepon = ? WHERE id_akun = ?`,
      [namaLengkap, noTelepon || null, idAkun]
    );
  }
  return findAkunById(idAkun);
}
