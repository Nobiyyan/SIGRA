import { queryAll, queryOne, withTransaction } from '../config/db.js';
import { httpError } from '../utils/httpError.js';
import {
  getSettingNumber,
  nextPrefixedId,
  notifyActiveAdmins,
  nowDateTimeStr,
  todayDateStr,
  writeAuditLog,
} from './auditHelper.js';
import { createDonationInDb } from './sigraService.js';

const EARTH_RADIUS_KM = 6371;

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (Number(deg) * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Number((EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
}

function escapeCsvCell(val) {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/**
 * FR-01: Daftar bencana aktif (beserta jumlah posko aktif & agregat pengungsi).
 */
export async function getBencanaAktif(filters = {}) {
  const includeSelesai = filters.includeSelesai === true || filters.includeSelesai === 'true';
  const where = includeSelesai ? '1=1' : `b.status != 'selesai'`;

  const [bencanaRows, poskoRows, pengungsiRows] = await Promise.all([
    queryAll(`SELECT * FROM bencana b WHERE ${where} ORDER BY b.tgl_mulai DESC, b.id_bencana`),
    queryAll(`SELECT id_posko, id_bencana FROM posko WHERE is_aktif = 1`),
    queryAll(`SELECT id_bencana, total_pengungsi, total_rentan FROM vw_pengungsi_terbaru`),
  ]);

  const poskoCountMap = new Map();
  for (const p of poskoRows) {
    poskoCountMap.set(p.id_bencana, (poskoCountMap.get(p.id_bencana) || 0) + 1);
  }
  const pengungsiMap = new Map();
  const rentanMap = new Map();
  for (const r of pengungsiRows) {
    pengungsiMap.set(r.id_bencana, (pengungsiMap.get(r.id_bencana) || 0) + Number(r.total_pengungsi || 0));
    rentanMap.set(r.id_bencana, (rentanMap.get(r.id_bencana) || 0) + Number(r.total_rentan || 0));
  }

  return bencanaRows.map((b) => ({
    ...b,
    jumlah_posko_aktif: poskoCountMap.get(b.id_bencana) || 0,
    total_pengungsi: pengungsiMap.get(b.id_bencana) || 0,
    total_rentan: rentanMap.get(b.id_bencana) || 0,
  }));
}

/**
 * Helper internal: daftar kebutuhan mendesak (permintaan posko yang belum terpenuhi).
 */
export async function getKebutuhanMendesak(filters = {}) {
  const conditions = [
    `p.is_aktif = 1`,
    `pr.status IN ('diajukan', 'disetujui', 'dipenuhi sebagian')`,
  ];
  const params = [];

  if (filters.id_bencana && filters.id_bencana !== 'semua') {
    conditions.push('p.id_bencana = ?');
    params.push(filters.id_bencana);
  }
  if (filters.id_posko) {
    conditions.push('pr.id_posko = ?');
    params.push(filters.id_posko);
  }

  const [rows, fulfilledRows] = await Promise.all([
    queryAll(
      `SELECT pr.id_permintaan, pr.id_posko, pr.id_komoditas, pr.jumlah_diminta,
              pr.status, pr.tgl_pengajuan,
              p.nama_posko, p.alamat AS alamat_posko, p.id_bencana,
              b.nama_bencana, b.lokasi AS lokasi_bencana, b.status AS status_bencana,
              k.nama_komoditas, k.punya_kedaluwarsa, kat.nama_kategori, s.nama_satuan
       FROM permintaan_posko pr
       JOIN posko p ON p.id_posko = pr.id_posko
       JOIN bencana b ON b.id_bencana = p.id_bencana
       JOIN komoditas k ON k.id_komoditas = pr.id_komoditas
       JOIN kategori_komoditas kat ON kat.id_kategori = k.id_kategori
       JOIN satuan s ON s.id_satuan = k.id_satuan
       WHERE ${conditions.join(' AND ')}
       ORDER BY pr.tgl_pengajuan ASC`,
      params
    ),
    queryAll(
      `SELECT d.id_permintaan, COALESCE(SUM(knf.jumlah_baik), 0) AS total_baik
       FROM distribusi d
       JOIN konfirmasi_penerimaan knf ON knf.no_surat_jalan = d.no_surat_jalan
       WHERE d.id_permintaan IS NOT NULL
       GROUP BY d.id_permintaan`
    ),
  ]);

  const goodMap = new Map(fulfilledRows.map((r) => [r.id_permintaan, Number(r.total_baik || 0)]));
  const q = String(filters.q || '').trim().toLowerCase();

  return rows
    .map((r) => {
      const diminta = Number(r.jumlah_diminta);
      const diterima = Math.min(diminta, goodMap.get(r.id_permintaan) || 0);
      const defisit = Math.max(0, diminta - diterima);
      const pct = diminta > 0 ? Math.min(100, Math.round((diterima / diminta) * 100)) : 0;
      return {
        id_permintaan: r.id_permintaan,
        id_posko: r.id_posko,
        nama_posko: r.nama_posko,
        alamat_posko: r.alamat_posko,
        id_bencana: r.id_bencana,
        nama_bencana: r.nama_bencana,
        lokasi_bencana: r.lokasi_bencana,
        id_komoditas: r.id_komoditas,
        nama_komoditas: r.nama_komoditas,
        nama_kategori: r.nama_kategori,
        nama_satuan: r.nama_satuan,
        punya_kedaluwarsa: Number(r.punya_kedaluwarsa) === 1,
        jumlah_diminta: diminta,
        jumlah_diterima: diterima,
        defisit,
        pemenuhan_pct: pct,
        status: r.status,
        tgl_pengajuan: r.tgl_pengajuan,
      };
    })
    .filter((x) => {
      if (x.defisit <= 0) return false;
      if (!q) return true;
      return (
        x.nama_komoditas.toLowerCase().includes(q) ||
        x.nama_posko.toLowerCase().includes(q) ||
        x.nama_bencana.toLowerCase().includes(q) ||
        x.nama_kategori.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => a.pemenuhan_pct - b.pemenuhan_pct || b.defisit - a.defisit);
}

/**
 * FR-03 & FR-11: Daftar posko publik agregat (tanpa data pribadi pengungsi)
 * + kontak petugas posko + perhitungan jarak Haversine jika lat/lng diberikan.
 */
export async function getPoskoPublikTerdekat(filters = {}) {
  const conditions = ['p.is_aktif = 1'];
  const params = [];

  if (filters.id_bencana && filters.id_bencana !== 'semua') {
    conditions.push('p.id_bencana = ?');
    params.push(filters.id_bencana);
  }

  const [poskoRows, pengungsiRows, needs, safePct, lowPct] = await Promise.all([
    queryAll(
      `SELECT p.id_posko, p.id_bencana, p.nama_posko, p.alamat,
              p.latitude, p.longitude, p.kapasitas_pengungsi,
              b.nama_bencana, b.jenis_bencana, b.lokasi AS lokasi_bencana, b.status AS status_bencana,
              ak.nama_lengkap AS nama_petugas, ak.no_telepon AS kontak_posko
       FROM posko p
       JOIN bencana b ON b.id_bencana = p.id_bencana
       LEFT JOIN akun ak ON ak.id_posko = p.id_posko AND ak.peran = 'petugas_posko' AND ak.is_aktif = 1
       WHERE ${conditions.join(' AND ')}
       ORDER BY p.id_posko`,
      params
    ),
    queryAll(`SELECT * FROM vw_pengungsi_terbaru`),
    getKebutuhanMendesak({ id_bencana: filters.id_bencana }),
    getSettingNumber({ queryOne }, 'ambang_peta_posko_aman_persen', 80),
    getSettingNumber({ queryOne }, 'ambang_peta_posko_menipis_persen', 40),
  ]);

  // Deduplikasi bila ada >1 petugas posko aktif pada posko sama
  const seenPosko = new Set();
  const uniquePoskos = poskoRows.filter((p) => {
    if (seenPosko.has(p.id_posko)) return false;
    seenPosko.add(p.id_posko);
    return true;
  });

  const pengungsiByPosko = new Map(pengungsiRows.map((r) => [r.id_posko, r]));
  const needsByPosko = new Map();
  for (const n of needs) {
    if (!needsByPosko.has(n.id_posko)) needsByPosko.set(n.id_posko, []);
    needsByPosko.get(n.id_posko).push(n);
  }

  // Hitung total diminta & diterima aktif per posko untuk status stok
  const reqTotals = await queryAll(
    `SELECT pr.id_posko, pr.id_permintaan, pr.jumlah_diminta
     FROM permintaan_posko pr
     WHERE pr.status NOT IN ('ditolak', 'dibatalkan')`
  );
  const konfTotals = await queryAll(
    `SELECT d.id_permintaan, COALESCE(SUM(knf.jumlah_baik), 0) AS total_baik
     FROM distribusi d
     JOIN konfirmasi_penerimaan knf ON knf.no_surat_jalan = d.no_surat_jalan
     WHERE d.id_permintaan IS NOT NULL
     GROUP BY d.id_permintaan`
  );
  const goodMap = new Map(konfTotals.map((r) => [r.id_permintaan, Number(r.total_baik || 0)]));
  const statMap = new Map();
  for (const r of reqTotals) {
    const cur = statMap.get(r.id_posko) || { req: 0, good: 0 };
    const dim = Number(r.jumlah_diminta);
    cur.req += dim;
    cur.good += Math.min(dim, goodMap.get(r.id_permintaan) || 0);
    statMap.set(r.id_posko, cur);
  }

  const userLat = filters.lat !== undefined && filters.lat !== '' ? Number(filters.lat) : null;
  const userLng = filters.lng !== undefined && filters.lng !== '' ? Number(filters.lng) : null;
  const hasCoords = Number.isFinite(userLat) && Number.isFinite(userLng);
  const q = String(filters.q || '').trim().toLowerCase();

  let list = uniquePoskos.map((p) => {
    const png = pengungsiByPosko.get(p.id_posko);
    const st = statMap.get(p.id_posko) || { req: 0, good: 0 };
    const pct = st.req > 0 ? Math.min(100, Math.round((st.good / st.req) * 100)) : 100;
    const statusStok =
      st.req === 0 ? 'aman' : pct >= safePct ? 'aman' : pct >= lowPct ? 'menipis' : 'kritis';
    const lat = Number(p.latitude);
    const lng = Number(p.longitude);

    return {
      id_posko: p.id_posko,
      nama_posko: p.nama_posko,
      alamat: p.alamat,
      latitude: lat,
      longitude: lng,
      jarak_km: hasCoords ? haversineKm(userLat, userLng, lat, lng) : null,
      id_bencana: p.id_bencana,
      nama_bencana: p.nama_bencana,
      jenis_bencana: p.jenis_bencana,
      lokasi_bencana: p.lokasi_bencana,
      status_bencana: p.status_bencana,
      kapasitas_pengungsi: Number(p.kapasitas_pengungsi),
      nama_petugas: p.nama_petugas || 'Koordinator Posko',
      kontak_posko: p.kontak_posko || null,
      status_stok: statusStok,
      pemenuhan_pct: pct,
      total_diminta: st.req,
      total_diterima_baik: st.good,
      pengungsi_agregat: {
        total: Number(png?.total_pengungsi || 0),
        dewasa: Number(png?.jumlah_dewasa || 0),
        anak: Number(png?.jumlah_anak || 0),
        bayi: Number(png?.jumlah_bayi || 0),
        lansia: Number(png?.jumlah_lansia || 0),
        rentan: Number(png?.total_rentan || 0),
        terakhir_diperbarui: png?.terakhir_diperbarui || null,
      },
      kebutuhan_mendesak: needsByPosko.get(p.id_posko) || [],
    };
  });

  if (q) {
    list = list.filter(
      (p) =>
        p.nama_posko.toLowerCase().includes(q) ||
        p.alamat.toLowerCase().includes(q) ||
        p.nama_bencana.toLowerCase().includes(q) ||
        p.lokasi_bencana.toLowerCase().includes(q) ||
        p.kebutuhan_mendesak.some((n) => n.nama_komoditas.toLowerCase().includes(q))
    );
  }

  if (hasCoords) {
    list.sort((a, b) => (a.jarak_km ?? 99999) - (b.jarak_km ?? 99999));
  } else {
    const rank = { kritis: 0, menipis: 1, aman: 2 };
    list.sort((a, b) => rank[a.status_stok] - rank[b.status_stok] || a.pemenuhan_pct - b.pemenuhan_pct);
  }

  return list;
}

/**
 * FR-06: Lacak donasi publik berdasarkan kode_donasi (stepper 5 tahap).
 */
export async function trackDonationByCode(kodeDonasi) {
  const kode = String(kodeDonasi || '').trim().toUpperCase();
  if (!kode) throw httpError('Kode donasi wajib diisi.');

  const pub = await queryOne(
    `SELECT * FROM vw_lacak_donasi_publik WHERE UPPER(kode_donasi) = ?`,
    [kode]
  );
  if (!pub) throw httpError(`Donasi dengan kode '${kode}' tidak ditemukan.`, 404);

  const meta = await queryOne(
    `SELECT kode_donasi, is_anonim, alasan_verifikasi_tolak, catatan_pengalihan, perkiraan_kedaluwarsa
     FROM donasi WHERE kode_donasi = ?`,
    [pub.kode_donasi]
  );

  const bukti = await getBuktiPenerimaanDonasi(pub.kode_donasi, null);

  const stages = [
    'diajukan',
    'diverifikasi',
    'masuk gudang',
    'didistribusikan',
    'diterima posko',
  ];
  const stageIndex = stages.indexOf(pub.status);

  return {
    kode_donasi: pub.kode_donasi,
    nama_donatur_publik: pub.nama_donatur_publik,
    is_anonim: Number(meta?.is_anonim) === 1,
    nama_bencana: pub.nama_bencana,
    nama_komoditas: pub.nama_komoditas,
    jumlah: Number(pub.jumlah),
    nama_satuan: pub.nama_satuan,
    jadwal_antar: pub.jadwal_antar,
    perkiraan_kedaluwarsa: meta?.perkiraan_kedaluwarsa || null,
    status: pub.status,
    stage_index: stageIndex,
    stages,
    posko_tujuan: pub.posko_tujuan,
    tgl_pengajuan: pub.tgl_pengajuan,
    tgl_verifikasi: pub.tgl_verifikasi,
    alasan_verifikasi_tolak: meta?.alasan_verifikasi_tolak || null,
    catatan_pengalihan: meta?.catatan_pengalihan || null,
    bukti_tersedia: bukti.tersedia,
  };
}

/**
 * FR-08: Bukti penerimaan donasi dari konfirmasi_penerimaan di posko tujuan.
 */
export async function getBuktiPenerimaanDonasi(kodeDonasi, viewerUser = null) {
  const kode = String(kodeDonasi || '').trim().toUpperCase();
  const don = await queryOne(
    `SELECT d.*, a.nama_lengkap AS nama_donatur, b.nama_bencana, b.lokasi AS lokasi_bencana,
            k.nama_komoditas, s.nama_satuan
     FROM donasi d
     JOIN akun a ON a.id_akun = d.id_donatur
     JOIN bencana b ON b.id_bencana = d.id_bencana
     JOIN komoditas k ON k.id_komoditas = d.id_komoditas
     JOIN satuan s ON s.id_satuan = k.id_satuan
     WHERE UPPER(d.kode_donasi) = ?`,
    [kode]
  );
  if (!don) throw httpError(`Donasi '${kode}' tidak ditemukan.`, 404);

  const isOwner = viewerUser && viewerUser.id_akun === don.id_donatur;
  const namaDonatur =
    Number(don.is_anonim) === 1 && !isOwner ? 'Hamba Allah (Anonim)' : don.nama_donatur;

  const receipts = await queryAll(
    `SELECT dist.no_surat_jalan, dist.tgl_kirim, dist.status AS status_distribusi,
            g.nama_gudang AS nama_gudang_asal,
            p.id_posko, p.nama_posko, p.alamat AS alamat_posko,
            bs.id_batch, ddb.jumlah_dikirim,
            knf.id_konfirmasi, knf.tgl_terima, knf.jumlah_baik, knf.jumlah_rusak,
            knf.catatan_kondisi,
            ak.nama_lengkap AS nama_penerima_posko
     FROM batch_stok bs
     JOIN distribusi_detail_batch ddb ON ddb.id_batch = bs.id_batch
     JOIN distribusi dist ON dist.no_surat_jalan = ddb.no_surat_jalan
     JOIN gudang g ON g.id_gudang = dist.id_gudang_asal
     JOIN posko p ON p.id_posko = dist.id_posko_tujuan
     JOIN konfirmasi_penerimaan knf ON knf.no_surat_jalan = dist.no_surat_jalan
     JOIN akun ak ON ak.id_akun = knf.id_petugas_penerima
     WHERE bs.kode_donasi = ?
     ORDER BY knf.tgl_terima DESC`,
    [don.kode_donasi]
  );

  if (receipts.length === 0) {
    return {
      tersedia: false,
      kode_donasi: don.kode_donasi,
      status: don.status,
      pesan: 'Bukti penerimaan belum tersedia karena barang belum dikonfirmasi diterima di posko.',
    };
  }

  return {
    tersedia: true,
    kode_donasi: don.kode_donasi,
    nama_donatur: namaDonatur,
    is_anonim: Number(don.is_anonim) === 1,
    nama_bencana: don.nama_bencana,
    lokasi_bencana: don.lokasi_bencana,
    nama_komoditas: don.nama_komoditas,
    jumlah_donasi: Number(don.jumlah),
    nama_satuan: don.nama_satuan,
    tgl_pengajuan: don.tgl_pengajuan,
    tgl_verifikasi: don.tgl_verifikasi,
    status: don.status,
    penerimaan: receipts.map((r) => ({
      ...r,
      jumlah_dikirim: Number(r.jumlah_dikirim),
      jumlah_baik: Number(r.jumlah_baik),
      jumlah_rusak: Number(r.jumlah_rusak),
    })),
  };
}

/**
 * FR-09: Laporan transparansi publik (total masuk, tersalur, sisa) per bencana & komoditas.
 */
export async function getTransparansiPublik(filters = {}) {
  const [rows, komoditasRows, bencanaRows, kategoriRows, stokRows] = await Promise.all([
    queryAll(`SELECT * FROM vw_transparansi_publik`),
    queryAll(
      `SELECT k.id_komoditas, k.id_kategori, kat.nama_kategori
       FROM komoditas k JOIN kategori_komoditas kat ON kat.id_kategori = k.id_kategori`
    ),
    queryAll(`SELECT id_bencana, nama_bencana, status FROM bencana ORDER BY tgl_mulai DESC`),
    queryAll(`SELECT * FROM kategori_komoditas ORDER BY nama_kategori`),
    queryAll(
      `SELECT id_komoditas, COALESCE(SUM(jumlah_sisa), 0) AS sisa
       FROM batch_stok
       WHERE status = 'tersedia' AND (tgl_kedaluwarsa IS NULL OR tgl_kedaluwarsa >= ?)
       GROUP BY id_komoditas`,
      [todayDateStr()]
    ),
  ]);

  const katByKom = new Map(komoditasRows.map((k) => [k.id_komoditas, k]));
  const sisaByKom = new Map(stokRows.map((s) => [s.id_komoditas, Number(s.sisa || 0)]));
  const q = String(filters.q || '').trim().toLowerCase();

  let items = rows.map((r) => {
    const kat = katByKom.get(r.id_komoditas);
    const masuk = Number(r.total_donasi_terverifikasi || 0);
    const tersalur = Number(r.total_tersalur_ke_posko || 0);
    const sisaGudang = sisaByKom.get(r.id_komoditas) || 0;
    return {
      id_bencana: r.id_bencana,
      nama_bencana: r.nama_bencana,
      status_bencana: r.status_bencana,
      id_komoditas: r.id_komoditas,
      nama_komoditas: r.nama_komoditas,
      id_kategori: kat?.id_kategori || '',
      nama_kategori: kat?.nama_kategori || 'lainnya',
      nama_satuan: r.nama_satuan,
      total_masuk: masuk,
      total_tersalur: tersalur,
      total_sisa: sisaGudang,
    };
  });

  if (filters.id_bencana && filters.id_bencana !== 'semua') {
    items = items.filter((x) => x.id_bencana === filters.id_bencana);
  }
  if (filters.id_kategori && filters.id_kategori !== 'semua') {
    items = items.filter((x) => x.id_kategori === filters.id_kategori);
  }
  if (q) {
    items = items.filter(
      (x) =>
        x.nama_komoditas.toLowerCase().includes(q) ||
        x.nama_bencana.toLowerCase().includes(q) ||
        x.nama_kategori.toLowerCase().includes(q)
    );
  }

  // Hanya tampilkan baris yang memiliki aktivitas atau sisa stok
  items = items.filter((x) => x.total_masuk > 0 || x.total_tersalur > 0 || x.total_sisa > 0);

  return {
    items,
    bencanaList: bencanaRows,
    kategoriList: kategoriRows,
    summary: {
      total_baris: items.length,
      total_masuk: items.reduce((s, x) => s + x.total_masuk, 0),
      total_tersalur: items.reduce((s, x) => s + x.total_tersalur, 0),
      total_sisa_unik: [...new Set(items.map((x) => x.id_komoditas))].reduce(
        (s, id) => s + (sisaByKom.get(id) || 0),
        0
      ),
    },
  };
}

export async function buildTransparansiCsv(filters = {}) {
  const { items } = await getTransparansiPublik(filters);
  const headers = [
    'ID Bencana',
    'Nama Bencana',
    'Status Bencana',
    'Komoditas',
    'Kategori',
    'Satuan',
    'Total Masuk (Donasi Terverifikasi)',
    'Total Tersalur ke Posko',
    'Sisa Stok Tersedia',
  ];
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const x of items) {
    lines.push(
      [
        x.id_bencana,
        x.nama_bencana,
        x.status_bencana,
        x.nama_komoditas,
        x.nama_kategori,
        x.nama_satuan,
        x.total_masuk,
        x.total_tersalur,
        x.total_sisa,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return '\uFEFF' + lines.join('\r\n');
}

/**
 * FR-05 & FR-07: Donasi milik sendiri & pengajuan donasi tervalidasi.
 */
export async function submitWargaDonation(user, payload) {
  const today = todayDateStr();
  if (payload.jadwalAntar && payload.jadwalAntar < today) {
    throw httpError('Jadwal antar tidak boleh di masa lalu.');
  }

  const kom = await queryOne(`SELECT nama_komoditas, punya_kedaluwarsa FROM komoditas WHERE id_komoditas = ?`, [
    payload.idKomoditas,
  ]);
  if (!kom) throw httpError('Komoditas tidak ditemukan.', 404);
  if (Number(kom.punya_kedaluwarsa) === 1 && !payload.perkiraanKedaluwarsa) {
    throw httpError(`Perkiraan tanggal kedaluwarsa wajib diisi untuk ${kom.nama_komoditas}.`);
  }
  if (payload.perkiraanKedaluwarsa && payload.perkiraanKedaluwarsa < today) {
    throw httpError('Barang yang sudah kedaluwarsa tidak dapat didonasikan.');
  }

  return createDonationInDb(user.id_akun, payload);
}

export async function getMyDonations(user, filters = {}) {
  const conditions = ['d.id_donatur = ?'];
  const params = [user.id_akun];

  if (filters.status && filters.status !== 'semua') {
    conditions.push('d.status = ?');
    params.push(filters.status);
  }

  const rows = await queryAll(
    `SELECT d.*, b.nama_bencana, k.nama_komoditas, kat.nama_kategori, s.nama_satuan,
            p_pref.nama_posko AS nama_posko_preferensi,
            p_alok.nama_posko AS nama_posko_alokasi,
            (
              SELECT COUNT(*) FROM batch_stok bs
              JOIN distribusi_detail_batch ddb ON ddb.id_batch = bs.id_batch
              JOIN konfirmasi_penerimaan knf ON knf.no_surat_jalan = ddb.no_surat_jalan
              WHERE bs.kode_donasi = d.kode_donasi
            ) AS receipt_count
     FROM donasi d
     JOIN bencana b ON b.id_bencana = d.id_bencana
     JOIN komoditas k ON k.id_komoditas = d.id_komoditas
     JOIN kategori_komoditas kat ON kat.id_kategori = k.id_kategori
     JOIN satuan s ON s.id_satuan = k.id_satuan
     LEFT JOIN posko p_pref ON p_pref.id_posko = d.id_posko_preferensi
     LEFT JOIN posko p_alok ON p_alok.id_posko = d.id_posko_alokasi
     WHERE ${conditions.join(' AND ')}
     ORDER BY d.tgl_pengajuan DESC`,
    params
  );

  const q = String(filters.q || '').trim().toLowerCase();
  return rows
    .map((d) => ({
      ...d,
      jumlah: Number(d.jumlah),
      is_anonim: Number(d.is_anonim) === 1,
      bukti_tersedia: Number(d.receipt_count || 0) > 0,
      can_cancel: d.status === 'diajukan',
      posko_tujuan: d.nama_posko_alokasi || d.nama_posko_preferensi || 'Umum / Prioritas BPBD',
    }))
    .filter((d) => {
      if (!q) return true;
      return (
        d.kode_donasi.toLowerCase().includes(q) ||
        d.nama_komoditas.toLowerCase().includes(q) ||
        d.nama_bencana.toLowerCase().includes(q) ||
        d.posko_tujuan.toLowerCase().includes(q)
      );
    });
}

export async function cancelMyDonation(user, kodeDonasi) {
  return withTransaction(async (tx) => {
    const existing = await tx.queryOne(
      `SELECT * FROM donasi WHERE kode_donasi = ? AND id_donatur = ?`,
      [kodeDonasi, user.id_akun]
    );
    if (!existing) throw httpError('Donasi tidak ditemukan pada akun Anda.', 404);
    if (existing.status !== 'diajukan') {
      throw httpError(
        `Donasi berstatus '${existing.status}' tidak dapat dibatalkan — hanya status 'diajukan' yang boleh dibatalkan.`
      );
    }

    await tx.executeSql(`UPDATE donasi SET status = 'dibatalkan' WHERE kode_donasi = ?`, [
      kodeDonasi,
    ]);
    const auditId = await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'donasi',
      idRecord: kodeDonasi,
      aksi: 'UPDATE',
      nilaiLama: 'status=diajukan',
      nilaiBaru: 'status=dibatalkan (oleh donatur)',
    });

    return { kode_donasi: kodeDonasi, status: 'dibatalkan', audit_id: auditId };
  });
}

/**
 * FR-10: Laporan warga (dengan batas kuota harian dari pengaturan_sistem).
 */
export async function getMyLaporanWarga(user, filters = {}) {
  const today = todayDateStr();
  const conditions = ['lw.id_pelapor = ?'];
  const params = [user.id_akun];
  if (filters.status && filters.status !== 'semua') {
    conditions.push('lw.status = ?');
    params.push(filters.status);
  }

  const [items, todayCountRow, dailyLimit] = await Promise.all([
    queryAll(
      `SELECT lw.*, b.nama_bencana, p.nama_posko
       FROM laporan_warga lw
       JOIN bencana b ON b.id_bencana = lw.id_bencana
       LEFT JOIN posko p ON p.id_posko = lw.id_posko
       WHERE ${conditions.join(' AND ')}
       ORDER BY lw.tgl_lapor DESC`,
      params
    ),
    queryOne(
      `SELECT COUNT(*) AS cnt FROM laporan_warga WHERE id_pelapor = ? AND tgl_lapor LIKE ?`,
      [user.id_akun, `${today}%`]
    ),
    getSettingNumber({ queryOne }, 'batas_laporan_warga_per_hari', 5),
  ]);

  const kuotaTerpakai = Number(todayCountRow?.cnt || 0);
  return {
    items,
    kuota: {
      terpakai_hari_ini: kuotaTerpakai,
      batas_harian: dailyLimit,
      sisa_hari_ini: Math.max(0, dailyLimit - kuotaTerpakai),
    },
  };
}

export async function createLaporanWarga(user, payload) {
  const today = todayDateStr();
  return withTransaction(async (tx) => {
    const dailyLimit = await getSettingNumber(tx, 'batas_laporan_warga_per_hari', 5);
    const cntRow = await tx.queryOne(
      `SELECT COUNT(*) AS cnt FROM laporan_warga WHERE id_pelapor = ? AND tgl_lapor LIKE ?`,
      [user.id_akun, `${today}%`]
    );
    if (Number(cntRow?.cnt || 0) >= dailyLimit) {
      throw httpError(
        `Batas laporan harian tercapai (maksimal ${dailyLimit} laporan per hari). Coba lagi besok.`,
        429
      );
    }

    const bencana = await tx.queryOne(`SELECT id_bencana, nama_bencana FROM bencana WHERE id_bencana = ?`, [
      payload.id_bencana,
    ]);
    if (!bencana) throw httpError('Bencana tidak ditemukan.', 404);

    if (payload.id_posko) {
      const posko = await tx.queryOne(`SELECT id_posko FROM posko WHERE id_posko = ?`, [
        payload.id_posko,
      ]);
      if (!posko) throw httpError('Posko yang dipilih tidak ditemukan.', 404);
    }

    const idLaporan = await nextPrefixedId(tx, 'laporan_warga', 'id_laporan', 'LPR-', 3);
    const nowStr = nowDateTimeStr();

    await tx.executeSql(
      `INSERT INTO laporan_warga
       (id_laporan, id_pelapor, id_bencana, id_posko, id_admin_penanggap, lokasi_wilayah, jenis_masalah, deskripsi, tgl_lapor, status)
       VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, 'diterima')`,
      [
        idLaporan,
        user.id_akun,
        payload.id_bencana,
        payload.id_posko || null,
        payload.lokasi_wilayah,
        payload.jenis_masalah,
        payload.deskripsi,
        nowStr,
      ]
    );

    const auditId = await writeAuditLog(tx, {
      idAkun: user.id_akun,
      namaTabel: 'laporan_warga',
      idRecord: idLaporan,
      aksi: 'INSERT',
      nilaiBaru: `${payload.jenis_masalah} di ${payload.lokasi_wilayah} (status=diterima)`,
    });

    await notifyActiveAdmins(tx, {
      jenisNotifikasi: 'laporan_baru',
      pesan: `Laporan warga baru ${idLaporan} (${payload.jenis_masalah}) di ${payload.lokasi_wilayah}`,
    });

    return { id_laporan: idLaporan, status: 'diterima', tgl_lapor: nowStr, audit_id: auditId };
  });
}

/**
 * Data dashboard utama Warga / Donatur.
 */
export async function getWargaDashboard(user) {
  const [bencanaAktif, kebutuhan, donations, laporanData, notifications, komoditas] =
    await Promise.all([
      getBencanaAktif(),
      getKebutuhanMendesak(),
      getMyDonations(user),
      getMyLaporanWarga(user),
      queryAll(
        `SELECT * FROM notifikasi WHERE id_akun_penerima = ? ORDER BY waktu_kirim DESC LIMIT 20`,
        [user.id_akun]
      ),
      queryAll(
        `SELECT k.id_komoditas, k.nama_komoditas, k.punya_kedaluwarsa, kat.nama_kategori, s.nama_satuan
         FROM komoditas k
         JOIN kategori_komoditas kat ON kat.id_kategori = k.id_kategori
         JOIN satuan s ON s.id_satuan = k.id_satuan
         ORDER BY k.id_komoditas`
      ),
    ]);

  return {
    metrics: {
      bencana_aktif: bencanaAktif.length,
      total_donasi: donations.length,
      donasi_diterima: donations.filter((d) => d.status === 'diterima posko').length,
      total_laporan: laporanData.items.length,
      kebutuhan_mendesak: kebutuhan.length,
    },
    bencanaAktif,
    kebutuhanMendesak: kebutuhan.slice(0, 6),
    komoditas,
    notifikasi: notifications,
  };
}
