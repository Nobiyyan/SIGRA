import jwt from 'jsonwebtoken';
import 'dotenv/config';

const DEV_SECRET = 'sigra-dev-secret-ganti-di-env';

if (!process.env.JWT_SECRET) {
  console.warn('[SIGRA AUTH] JWT_SECRET belum diisi di .env — memakai secret development.');
}

const JWT_SECRET = process.env.JWT_SECRET || DEV_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export function signToken(akun) {
  return jwt.sign({ sub: akun.id_akun, peran: akun.peran }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });
}

/** Mengembalikan payload token, atau null bila token tidak sah / kedaluwarsa. */
export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}
