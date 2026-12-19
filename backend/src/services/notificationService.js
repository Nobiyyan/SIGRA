import { executeSql, queryAll, queryOne } from '../config/db.js';

function httpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

export async function getMyNotifications(user, options = {}) {
  const { unreadOnly = false, jenis = null, limit = 30 } = options;
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 30));

  const conditions = ['id_akun_penerima = ?'];
  const params = [user.id_akun];

  if (unreadOnly === true || unreadOnly === 'true' || unreadOnly === '1') {
    conditions.push('is_dibaca = 0');
  }
  if (jenis && jenis !== 'semua') {
    conditions.push('jenis_notifikasi = ?');
    params.push(String(jenis));
  }

  const [items, unreadRow] = await Promise.all([
    queryAll(
      `SELECT id_notifikasi, id_akun_penerima, waktu_kirim, jenis_notifikasi, pesan, is_dibaca
       FROM notifikasi
       WHERE ${conditions.join(' AND ')}
       ORDER BY waktu_kirim DESC, id_notifikasi DESC
       LIMIT ${safeLimit}`,
      params
    ),
    queryOne(
      `SELECT COUNT(*) AS cnt FROM notifikasi WHERE id_akun_penerima = ? AND is_dibaca = 0`,
      [user.id_akun]
    ),
  ]);

  return {
    unread_count: Number(unreadRow?.cnt || 0),
    items: items.map((n) => ({
      ...n,
      is_dibaca: Number(n.is_dibaca) === 1,
    })),
  };
}

export async function markNotificationRead(user, idNotifikasi) {
  const existing = await queryOne(
    `SELECT id_notifikasi, id_akun_penerima, is_dibaca FROM notifikasi WHERE id_notifikasi = ?`,
    [idNotifikasi]
  );
  if (!existing) throw httpError('Notifikasi tidak ditemukan', 404);
  if (existing.id_akun_penerima !== user.id_akun) {
    throw httpError('Anda tidak memiliki akses ke notifikasi ini', 403);
  }

  if (Number(existing.is_dibaca) !== 1) {
    await executeSql(`UPDATE notifikasi SET is_dibaca = 1 WHERE id_notifikasi = ?`, [idNotifikasi]);
  }

  const unreadRow = await queryOne(
    `SELECT COUNT(*) AS cnt FROM notifikasi WHERE id_akun_penerima = ? AND is_dibaca = 0`,
    [user.id_akun]
  );

  return {
    id_notifikasi: idNotifikasi,
    is_dibaca: true,
    unread_count: Number(unreadRow?.cnt || 0),
  };
}

export async function markAllNotificationsRead(user, jenis = null) {
  if (jenis && jenis !== 'semua') {
    await executeSql(
      `UPDATE notifikasi SET is_dibaca = 1 WHERE id_akun_penerima = ? AND jenis_notifikasi = ? AND is_dibaca = 0`,
      [user.id_akun, String(jenis)]
    );
  } else {
    await executeSql(
      `UPDATE notifikasi SET is_dibaca = 1 WHERE id_akun_penerima = ? AND is_dibaca = 0`,
      [user.id_akun]
    );
  }

  return { unread_count: 0 };
}
