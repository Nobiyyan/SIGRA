import jwt from 'jsonwebtoken';
import 'dotenv/config';

const DEV_SECRET = 'sigra-dev-secret-ganti-di-env';

if (!process.env.JWT_SECRET) {
  console.warn('[SIGRA AUTH] JWT_SECRET belum diisi di .env — memakai secret development.');
}

export const JWT_SECRET = process.env.JWT_SECRET || DEV_SECRET;
export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export function signToken(akun) {
  return jwt.sign({ sub: akun.id_akun, peran: akun.peran }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ status: 'error', message: 'Silakan masuk terlebih dahulu.' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = { idAkun: payload.sub, peran: payload.peran };
    next();
  } catch {
    res.status(401).json({ status: 'error', message: 'Sesi berakhir, silakan masuk kembali.' });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.peran)) {
      return res.status(403).json({ status: 'error', message: 'Akses ditolak untuk peran ini.' });
    }
    next();
  };
}
