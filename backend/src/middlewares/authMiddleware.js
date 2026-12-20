import { queryOne } from '../config/db.js';
import { verifyToken } from '../config/jwt.js';

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      return res.status(401).json({
        status: 'error',
        message: 'Autentikasi diperlukan. Silakan masuk terlebih dahulu.',
      });
    }

    const decoded = verifyToken(header.slice(7).trim());
    if (!decoded) {
      return res.status(401).json({
        status: 'error',
        message: 'Token sesi tidak valid atau sudah kedaluwarsa. Silakan masuk ulang.',
      });
    }

    const row = await queryOne(
      `SELECT a.id_akun, a.nama_lengkap, a.email, a.no_telepon, a.peran,
              a.id_gudang, g.nama_gudang, g.is_aktif AS gudang_aktif,
              a.id_posko, p.nama_posko, p.is_aktif AS posko_aktif,
              a.is_aktif
       FROM akun a
       LEFT JOIN gudang g ON g.id_gudang = a.id_gudang
       LEFT JOIN posko p ON p.id_posko = a.id_posko
       WHERE a.id_akun = ?`,
      [decoded.sub]
    );

    if (!row || Number(row.is_aktif) !== 1) {
      return res.status(401).json({
        status: 'error',
        message: 'Akun tidak valid atau sudah dinonaktifkan (BR-03).',
      });
    }

    if (row.peran === 'petugas_gudang') {
      if (!row.id_gudang || Number(row.gudang_aktif) !== 1) {
        return res.status(403).json({
          status: 'error',
          message: 'Akun petugas gudang tidak terikat pada gudang aktif (BR-02/BR-03).',
        });
      }
    }

    if (row.peran === 'petugas_posko') {
      if (!row.id_posko || Number(row.posko_aktif) !== 1) {
        return res.status(403).json({
          status: 'error',
          message: 'Akun petugas posko tidak terikat pada posko aktif (BR-02/BR-03).',
        });
      }
    }

    req.user = {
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

    return next();
  } catch (err) {
    // Gangguan database bukan berarti sesi habis, jadi jangan dibalas 401 (klien akan logout).
    console.error('[SIGRA AUTH]', err);
    return res.status(500).json({ status: 'error', message: 'Gagal memeriksa sesi. Coba lagi.' });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ status: 'error', message: 'Autentikasi diperlukan.' });
    }
    if (!allowedRoles.includes(req.user.peran)) {
      return res.status(403).json({
        status: 'error',
        message: `Akses ditolak. Halaman ini khusus peran: ${allowedRoles.join(', ')} (BR-01/BR-02).`,
      });
    }
    return next();
  };
}
