/**
 * Shared transactional helpers for sequential ID generation, audit logging (BR-46),
 * and in-app notifications (BR-47), compatible with both MySQL 8 and SQLite 3.
 */

export function nowDateTimeStr() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

export function todayDateStr() {
  return new Date().toISOString().slice(0, 10);
}

export function daysUntil(dateStr) {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T00:00:00Z`);
  const today = new Date(`${todayDateStr()}T00:00:00Z`);
  if (Number.isNaN(target.getTime())) return null;
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function hoursSince(dateTimeStr) {
  if (!dateTimeStr) return 999;
  const d = new Date(dateTimeStr.replace(' ', 'T') + 'Z');
  if (Number.isNaN(d.getTime())) return 999;
  return Math.max(0, Math.round((Date.now() - d.getTime()) / (1000 * 60 * 60)));
}

export async function nextPrefixedId(tx, table, col, prefix, padLen = 3) {
  const rows = await tx.queryAll(`SELECT ${col} AS id FROM ${table} WHERE ${col} LIKE ?`, [
    `${prefix}%`,
  ]);
  let maxNum = 0;
  for (const r of rows) {
    const suffix = String(r.id || '').slice(prefix.length);
    const n = parseInt(suffix, 10);
    if (!Number.isNaN(n) && n > maxNum) maxNum = n;
  }
  return `${prefix}${String(maxNum + 1).padStart(padLen, '0')}`;
}

export async function writeAuditLog(tx, { idAkun, namaTabel, idRecord, aksi, nilaiLama = null, nilaiBaru = null }) {
  const idAudit = await nextPrefixedId(tx, 'audit_log', 'id_audit', 'AUD-', 3);
  await tx.executeSql(
    `INSERT INTO audit_log (id_audit, id_akun, waktu_kejadian, nama_tabel, id_record, aksi, nilai_lama, nilai_baru)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [idAudit, idAkun, nowDateTimeStr(), namaTabel, idRecord, aksi, nilaiLama, nilaiBaru]
  );
  return idAudit;
}

export async function sendNotification(tx, { idAkunPenerima, jenisNotifikasi, pesan }) {
  if (!idAkunPenerima) return null;
  const idNotif = await nextPrefixedId(tx, 'notifikasi', 'id_notifikasi', 'NTF-', 3);
  await tx.executeSql(
    `INSERT INTO notifikasi (id_notifikasi, id_akun_penerima, waktu_kirim, jenis_notifikasi, pesan, is_dibaca)
     VALUES (?, ?, ?, ?, ?, 0)`,
    [idNotif, idAkunPenerima, nowDateTimeStr(), jenisNotifikasi, pesan]
  );
  return idNotif;
}

export async function notifyActiveAdmins(tx, { jenisNotifikasi, pesan }) {
  const admins = await tx.queryAll(`SELECT id_akun FROM akun WHERE peran = 'admin' AND is_aktif = 1`);
  for (const a of admins) {
    await sendNotification(tx, {
      idAkunPenerima: a.id_akun,
      jenisNotifikasi,
      pesan,
    });
  }
}

export async function getSettingNumber(db, key, fallback) {
  const row = await db.queryOne(
    'SELECT nilai_pengaturan FROM pengaturan_sistem WHERE kunci_pengaturan = ?',
    [key]
  );
  const val = Number(row?.nilai_pengaturan);
  return Number.isFinite(val) ? val : fallback;
}
