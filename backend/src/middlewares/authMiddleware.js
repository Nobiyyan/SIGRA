import { getAccountById, verifyAccessToken } from '../services/authService.js';

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      return res.status(401).json({ status: 'error', message: 'Autentikasi diperlukan (Bearer token tidak ditemukan)' });
    }

    const decoded = verifyAccessToken(token);
    const account = await getAccountById(decoded.sub);
    if (!account || Number(account.is_aktif) !== 1) {
      return res.status(401).json({ status: 'error', message: 'Akun tidak aktif atau tidak ditemukan' });
    }

    req.user = {
      id_akun: account.id_akun,
      nama_lengkap: account.nama_lengkap,
      email: account.email,
      peran: account.peran,
      id_gudang: account.id_gudang,
      nama_gudang: account.nama_gudang,
      gudang_aktif: account.gudang_aktif,
      id_posko: account.id_posko,
      nama_posko: account.nama_posko,
      posko_aktif: account.posko_aktif,
    };

    next();
  } catch (err) {
    return res.status(401).json({ status: 'error', message: 'Token tidak valid atau kedaluwarsa' });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ status: 'error', message: 'Autentikasi diperlukan' });
    }
    if (!allowedRoles.includes(req.user.peran)) {
      return res.status(403).json({
        status: 'error',
        message: `Akses ditolak: peran '${req.user.peran}' tidak memiliki izin untuk aksi ini`,
      });
    }
    if (req.user.peran === 'petugas_gudang') {
      if (!req.user.id_gudang || Number(req.user.gudang_aktif) !== 1) {
        return res.status(403).json({
          status: 'error',
          message: 'Akun Petugas Gudang tidak terikat pada gudang aktif (BR-02/BR-03)',
        });
      }
    }
    if (req.user.peran === 'petugas_posko') {
      if (!req.user.id_posko || Number(req.user.posko_aktif) !== 1) {
        return res.status(403).json({
          status: 'error',
          message: 'Akun Petugas Posko tidak terikat pada posko aktif (BR-02/BR-03)',
        });
      }
    }
    next();
  };
}
