import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { queryAll, queryOne } from '../config/db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'sigra-local-dev-secret';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

function sanitizeAccount(row) {
  if (!row) return null;
  return {
    id_akun: row.id_akun,
    nama_lengkap: row.nama_lengkap,
    email: row.email,
    no_telepon: row.no_telepon,
    peran: row.peran,
    id_gudang: row.id_gudang,
    nama_gudang: row.nama_gudang || null,
    id_posko: row.id_posko,
    nama_posko: row.nama_posko || null,
    is_aktif: Number(row.is_aktif) === 1,
  };
}

export async function getAccountById(idAkun) {
  const row = await queryOne(
    `SELECT a.*, g.nama_gudang, g.is_aktif AS gudang_aktif,
            p.nama_posko, p.is_aktif AS posko_aktif
     FROM akun a
     LEFT JOIN gudang g ON g.id_gudang = a.id_gudang
     LEFT JOIN posko p ON p.id_posko = a.id_posko
     WHERE a.id_akun = ?`,
    [idAkun]
  );
  return row;
}

export async function loginWithCredentials(email, password) {
  const row = await queryOne(
    `SELECT a.*, g.nama_gudang, p.nama_posko
     FROM akun a
     LEFT JOIN gudang g ON g.id_gudang = a.id_gudang
     LEFT JOIN posko p ON p.id_posko = a.id_posko
     WHERE LOWER(a.email) = LOWER(?)`,
    [email.trim()]
  );
  if (!row || Number(row.is_aktif) !== 1) {
    const err = new Error('Email tidak ditemukan atau akun sudah dinonaktifkan');
    err.statusCode = 401;
    throw err;
  }

  // Laravel/PHP bcrypt hashes start with $2y$; bcryptjs expects $2a$
  const normalizedHash = String(row.password_hash || '').replace(/^\$2y\$/, '$2a$');
  const valid = await bcrypt.compare(password, normalizedHash);
  if (!valid) {
    const err = new Error('Email atau password salah');
    err.statusCode = 401;
    throw err;
  }

  const user = sanitizeAccount(row);
  const token = jwt.sign(
    {
      sub: user.id_akun,
      peran: user.peran,
      id_gudang: user.id_gudang,
      id_posko: user.id_posko,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );

  return { token, user };
}

export async function demoLoginByAccountId(idAkun) {
  const row = await getAccountById(idAkun);
  if (!row || Number(row.is_aktif) !== 1) {
    const err = new Error('Akun tidak ditemukan atau sudah dinonaktifkan (BR-03)');
    err.statusCode = 401;
    throw err;
  }

  const user = sanitizeAccount(row);
  const token = jwt.sign(
    {
      sub: user.id_akun,
      peran: user.peran,
      id_gudang: user.id_gudang,
      id_posko: user.id_posko,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );

  return { token, user };
}

export async function listActiveAccountsForDemo() {
  const rows = await queryAll(
    `SELECT a.id_akun, a.nama_lengkap, a.email, a.no_telepon, a.peran,
            a.id_gudang, g.nama_gudang, a.id_posko, p.nama_posko, a.is_aktif
     FROM akun a
     LEFT JOIN gudang g ON g.id_gudang = a.id_gudang
     LEFT JOIN posko p ON p.id_posko = a.id_posko
     WHERE a.is_aktif = 1
     ORDER BY a.id_akun`
  );
  return rows.map(sanitizeAccount);
}

export function verifyAccessToken(token) {
  return jwt.verify(token, JWT_SECRET);
}
