import { queryAll, queryOne, executeSql } from '../config/db.js';

// Tanggal acuan simulasi sesuai database sigra_3nf (16 Desember 2026)
const REF_DATE = new Date('2026-12-16T12:00:00Z');

function daysBetween(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return Math.ceil((d.getTime() - REF_DATE.getTime()) / (1000 * 60 * 60 * 24));
}

function hoursAgo(dateTimeStr) {
  if (!dateTimeStr) return 0;
  const d = new Date(dateTimeStr.replace(' ', 'T') + 'Z');
  if (Number.isNaN(d.getTime())) return 0;
  return Math.max(1, Math.round((REF_DATE.getTime() - d.getTime()) / (1000 * 60 * 60)));
}

function formatAgo(hours) {
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  return `${days} hari lalu`;
}

// Memetakan koordinat asli Kalimantan (lat: -4.2..4.3, lon: 108.9..118.9)
// ke bidang diorama 3D (-4.2..+3.8, -4.0..+3.8)
function geoToDiorama(lat, lon) {
  const minLon = 108.9;
  const maxLon = 118.9;
  const minLat = -4.2;
  const maxLat = 4.3;
  const nx = (Number(lon) - minLon) / (maxLon - minLon);
  const nz = (maxLat - Number(lat)) / (maxLat - minLat);
  return {
    x: Number((-4.2 + nx * 7.8).toFixed(3)),
    z: Number((-3.8 + nz * 7.4).toFixed(3)),
  };
}

function formatCoords(lat, lon) {
  const latNum = Number(lat);
  const lonNum = Number(lon);
  return `${Math.abs(latNum).toFixed(3)}° ${latNum < 0 ? 'S' : 'N'}, ${lonNum.toFixed(3)}° E`;
}

function makeInitials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

export async function getSigraOverview() {
  const [
    bencanaRows,
    gudangRows,
    poskoRows,
    akunRows,
    kategoriRows,
    komoditasRows,
    pengungsiRows,
    stokRingkasRows,
    batchRows,
    permintaanRows,
    distribusiRows,
    distribusiDetailRows,
    konfirmasiRows,
    donasiPublikRows,
    notifikasiRows,
    auditRows,
    transparansiRows,
  ] = await Promise.all([
    queryAll('SELECT * FROM bencana ORDER BY id_bencana'),
    queryAll('SELECT * FROM gudang WHERE is_aktif = 1 ORDER BY id_gudang'),
    queryAll(
      `SELECT p.*, b.nama_bencana, b.jenis_bencana, b.lokasi AS lokasi_bencana, b.status AS status_bencana
       FROM posko p
       JOIN bencana b ON b.id_bencana = p.id_bencana
       WHERE p.is_aktif = 1
       ORDER BY p.id_posko`
    ),
    queryAll('SELECT id_akun, nama_lengkap, email, no_telepon, peran, id_gudang, id_posko FROM akun WHERE is_aktif = 1 ORDER BY id_akun'),
    queryAll('SELECT * FROM kategori_komoditas ORDER BY id_kategori'),
    queryAll(
      `SELECT k.*, kat.nama_kategori, s.nama_satuan
       FROM komoditas k
       JOIN kategori_komoditas kat ON kat.id_kategori = k.id_kategori
       JOIN satuan s ON s.id_satuan = k.id_satuan
       ORDER BY k.id_komoditas`
    ),
    queryAll('SELECT * FROM vw_pengungsi_terbaru'),
    queryAll('SELECT * FROM vw_stok_gudang_ringkasan'),
    queryAll(
      `SELECT b.*, k.nama_komoditas, k.ambang_menipis, k.punya_kedaluwarsa,
              kat.nama_kategori, s.nama_satuan, g.nama_gudang
       FROM batch_stok b
       JOIN komoditas k ON k.id_komoditas = b.id_komoditas
       JOIN kategori_komoditas kat ON kat.id_kategori = k.id_kategori
       JOIN satuan s ON s.id_satuan = k.id_satuan
       JOIN gudang g ON g.id_gudang = b.id_gudang
       WHERE b.status IN ('tersedia', 'kedaluwarsa')
       ORDER BY (b.tgl_kedaluwarsa IS NULL) ASC, b.tgl_kedaluwarsa ASC, b.tgl_masuk ASC`
    ),
    queryAll(
      `SELECT pr.*, p.nama_posko, p.id_bencana, b.lokasi AS lokasi_bencana,
              k.nama_komoditas, kat.nama_kategori, s.nama_satuan
       FROM permintaan_posko pr
       JOIN posko p ON p.id_posko = pr.id_posko
       JOIN bencana b ON b.id_bencana = p.id_bencana
       JOIN komoditas k ON k.id_komoditas = pr.id_komoditas
       JOIN kategori_komoditas kat ON kat.id_kategori = k.id_kategori
       JOIN satuan s ON s.id_satuan = k.id_satuan
       WHERE pr.status NOT IN ('ditolak', 'dibatalkan')
       ORDER BY pr.tgl_pengajuan DESC`
    ),
    queryAll(
      `SELECT d.*, g.nama_gudang AS nama_gudang_asal, p.nama_posko AS nama_posko_tujuan
       FROM distribusi d
       JOIN gudang g ON g.id_gudang = d.id_gudang_asal
       LEFT JOIN posko p ON p.id_posko = d.id_posko_tujuan
       ORDER BY d.tgl_kirim DESC`
    ),
    queryAll(
      `SELECT ddb.*, b.id_komoditas, k.nama_komoditas, s.nama_satuan
       FROM distribusi_detail_batch ddb
       JOIN batch_stok b ON b.id_batch = ddb.id_batch
       JOIN komoditas k ON k.id_komoditas = b.id_komoditas
       JOIN satuan s ON s.id_satuan = k.id_satuan`
    ),
    queryAll('SELECT * FROM konfirmasi_penerimaan'),
    queryAll('SELECT * FROM vw_lacak_donasi_publik ORDER BY tgl_pengajuan DESC'),
    queryAll('SELECT * FROM notifikasi ORDER BY waktu_kirim DESC LIMIT 20'),
    queryAll(
      `SELECT a.*, ak.nama_lengkap, ak.peran
       FROM audit_log a
       JOIN akun ak ON ak.id_akun = a.id_akun
       ORDER BY a.waktu_kejadian DESC
       LIMIT 35`
    ),
    queryAll('SELECT * FROM vw_transparansi_publik'),
  ]);

  // Map helper lookups
  const pengungsiByPosko = new Map(pengungsiRows.map((r) => [r.id_posko, r]));
  const konfBySJ = new Map(konfirmasiRows.map((k) => [k.no_surat_jalan, k]));
  const detailBySJ = new Map();
  for (const d of distribusiDetailRows) {
    if (!detailBySJ.has(d.no_surat_jalan)) detailBySJ.set(d.no_surat_jalan, []);
    detailBySJ.get(d.no_surat_jalan).push(d);
  }

  // Hitung total diterima baik per permintaan_posko
  const fulfilledByReq = new Map();
  const sjByReq = new Map();
  for (const dist of distribusiRows) {
    if (!dist.id_permintaan) continue;
    sjByReq.set(dist.id_permintaan, dist.no_surat_jalan);
    const konf = konfBySJ.get(dist.no_surat_jalan);
    const sentSum = (detailBySJ.get(dist.no_surat_jalan) || []).reduce(
      (s, x) => s + Number(x.jumlah_dikirim || 0),
      0
    );
    const qtyGood = konf ? Number(konf.jumlah_baik || 0) : sentSum;
    fulfilledByReq.set(
      dist.id_permintaan,
      (fulfilledByReq.get(dist.id_permintaan) || 0) + qtyGood
    );
  }

  // Hitung max pengungsi per bencana untuk BR-39
  const maxRefugeesByDisaster = new Map();
  for (const r of pengungsiRows) {
    const cur = maxRefugeesByDisaster.get(r.id_bencana) || 1;
    if (Number(r.total_pengungsi) > cur) {
      maxRefugeesByDisaster.set(r.id_bencana, Number(r.total_pengungsi));
    }
  }

  // 4 Representative Role Accounts
  const roleMap = {
    admin: akunRows.find((a) => a.peran === 'admin'),
    gudang: akunRows.find((a) => a.peran === 'petugas_gudang'),
    posko: akunRows.find((a) => a.peran === 'petugas_posko'),
    warga: akunRows.find((a) => a.peran === 'warga_donatur'),
  };
  const roles = [
    {
      id: 'admin',
      idAkun: roleMap.admin?.id_akun || 'USR-01',
      name: roleMap.admin?.nama_lengkap || 'Budi Santoso',
      initials: makeInitials(roleMap.admin?.nama_lengkap || 'Budi Santoso'),
      roleLabel: 'Admin / Koordinator BPBD',
      scope: 'Seluruh Wilayah Kalimantan',
      badgeColor: '#10291a',
    },
    {
      id: 'gudang',
      idAkun: roleMap.gudang?.id_akun || 'USR-04',
      name: roleMap.gudang?.nama_lengkap || 'Siti Rahma',
      initials: makeInitials(roleMap.gudang?.nama_lengkap || 'Siti Rahma'),
      roleLabel: 'Petugas Gudang',
      scope: 'Gudang Induk BPBD Kalimantan Timur',
      badgeColor: '#d97706',
    },
    {
      id: 'posko',
      idAkun: roleMap.posko?.id_akun || 'USR-10',
      name: roleMap.posko?.nama_lengkap || 'Rina Marlina',
      initials: makeInitials(roleMap.posko?.nama_lengkap || 'Rina Marlina'),
      roleLabel: 'Petugas Posko',
      scope: 'Posko GOR Segiri Samarinda',
      badgeColor: '#0284c7',
    },
    {
      id: 'warga',
      idAkun: roleMap.warga?.id_akun || 'USR-24',
      name: roleMap.warga?.nama_lengkap || 'Hendra Wijaya',
      initials: makeInitials(roleMap.warga?.nama_lengkap || 'Hendra Wijaya'),
      roleLabel: 'Warga / Donatur',
      scope: 'Akses Publik & Donasi',
      badgeColor: '#4f8a12',
    },
  ];

  // Build Posko locations with live BR-39 priority score & BR-41 status
  const poskoLocations = poskoRows.map((p) => {
    const png = pengungsiByPosko.get(p.id_posko);
    const reqs = permintaanRows.filter((r) => r.id_posko === p.id_posko);
    const totalReq = reqs.reduce((s, r) => s + Number(r.jumlah_diminta || 0), 0);
    const totalGood = reqs.reduce(
      (s, r) => s + Math.min(Number(r.jumlah_diminta), fulfilledByReq.get(r.id_permintaan) || 0),
      0
    );
    const fulfillmentPct = totalReq > 0 ? Math.min(100, Math.round((totalGood / totalReq) * 100)) : 100;
    const status =
      totalReq === 0 ? 'aman' : fulfillmentPct >= 80 ? 'aman' : fulfillmentPct >= 40 ? 'menipis' : 'kritis';

    const totalPengungsi = Number(png?.total_pengungsi || 0);
    const totalRentan = Number(png?.total_rentan || 0);
    const maxBnc = maxRefugeesByDisaster.get(p.id_bencana) || Math.max(1, totalPengungsi);
    const kekurangan = 1 - fulfillmentPct / 100;
    const pengungsiRelatif = totalPengungsi / maxBnc;
    const proporsiRentan = totalPengungsi > 0 ? totalRentan / totalPengungsi : 0;
    const oldestWaitHours = reqs.reduce((m, r) => Math.max(m, hoursAgo(r.tgl_pengajuan)), 0);
    const lamaMenunggu = Math.min(1, oldestWaitHours / 24);

    const priorityScore =
      totalReq > 0
        ? Number((100 * (0.4 * kekurangan + 0.25 * pengungsiRelatif + 0.2 * proporsiRentan + 0.15 * lamaMenunggu)).toFixed(1))
        : 15.0;

    const pngHours = hoursAgo(png?.terakhir_diperbarui);
    const urgentNeeds = reqs
      .map((r) => {
        const rec = fulfilledByReq.get(r.id_permintaan) || 0;
        const deficit = Math.max(0, Number(r.jumlah_diminta) - rec);
        return {
          item: r.nama_komoditas,
          category: r.nama_kategori,
          deficit,
          unit: r.nama_satuan,
          requested: Number(r.jumlah_diminta),
          received: rec,
        };
      })
      .filter((n) => n.deficit > 0);

    const statusCap = status.charAt(0).toUpperCase() + status.slice(1);
    const sceneTheme =
      p.jenis_bencana.toLowerCase().includes('gempa') || p.jenis_bencana.toLowerCase().includes('longsor')
        ? 'fire-sebangau'
        : 'flood-mahakam';

    return {
      id: p.id_posko,
      code: p.id_posko,
      name: p.nama_posko,
      type: 'posko',
      province: p.lokasi_bencana,
      disasterId: p.id_bencana,
      disasterName: p.nama_bencana,
      disasterType: p.jenis_bencana.toLowerCase(),
      address: p.alamat,
      coords: [Number(p.longitude), Number(p.latitude)],
      coordsLabel: formatCoords(p.latitude, p.longitude),
      mapPos: geoToDiorama(p.latitude, p.longitude),
      status,
      fulfillmentPct,
      priorityScore,
      refugees: {
        total: totalPengungsi,
        dewasa: Number(png?.jumlah_dewasa || 0),
        anak: Number(png?.jumlah_anak || 0),
        bayi: Number(png?.jumlah_bayi || 0),
        lansia: Number(png?.jumlah_lansia || 0),
        lastUpdated: formatAgo(pngHours),
        stale: pngHours > 24,
      },
      pillText: `${priorityScore.toFixed(1)} · ${statusCap}`,
      pillSub: `${fulfillmentPct}% terpenuhi`,
      sceneTheme,
      urgentNeeds,
    };
  });

  // Build Gudang locations
  const gudangLocations = gudangRows.map((g) => {
    const gBatches = batchRows.filter((b) => b.id_gudang === g.id_gudang && b.status === 'tersedia');
    const capacityUsed = gBatches.reduce((s, b) => s + Number(b.jumlah_sisa || 0), 0);
    const capacityMax = Number(g.kapasitas_unit || 10000);
    const capacityPct = Math.min(100, Math.round((capacityUsed / capacityMax) * 100));
    const expiringBatchesCount = gBatches.filter((b) => {
      const dl = daysBetween(b.tgl_kedaluwarsa);
      return dl !== null && dl <= 30;
    }).length;
    const gRingkas = stokRingkasRows.filter((s) => s.id_gudang === g.id_gudang);
    const hasLow = gRingkas.some((s) => s.status_stok === 'menipis');
    const status = hasLow ? 'menipis' : 'aman';

    return {
      id: g.id_gudang,
      code: g.id_gudang,
      name: g.nama_gudang,
      type: 'gudang',
      province: 'Kalimantan',
      disasterId: 'all',
      disasterName: 'Hub Logistik BPBD Kalimantan',
      disasterType: 'hub',
      address: g.alamat,
      coords: [Number(g.longitude), Number(g.latitude)],
      coordsLabel: formatCoords(g.latitude, g.longitude),
      mapPos: geoToDiorama(g.latitude, g.longitude),
      status,
      capacityUsed,
      capacityMax,
      capacityPct,
      expiringBatchesCount,
      pillText: `Gudang · ${capacityPct}%`,
      pillSub: g.nama_gudang,
      sceneTheme: 'warehouse-bpbd',
      stockSummary: gRingkas.slice(0, 4).map((s) => ({
        item: s.nama_komoditas,
        qty: Number(s.total_stok_tersedia),
        unit: s.nama_satuan,
        status: s.status_stok,
      })),
    };
  });

  // Active supply routes for 3D arcs
  const routes = distribusiRows
    .filter((d) => d.status === 'dikirim' && d.id_posko_tujuan)
    .slice(0, 6)
    .map((d) => {
      const details = detailBySJ.get(d.no_surat_jalan) || [];
      const summary = details
        .map((x) => `${x.nama_komoditas} (${x.jumlah_dikirim} ${x.nama_satuan})`)
        .join(' + ');
      return {
        id: d.no_surat_jalan,
        fromId: d.id_gudang_asal,
        toId: d.id_posko_tujuan,
        suratJalan: d.no_surat_jalan,
        commodity: summary || 'Logistik Bencana',
        status: d.status,
        eta: `Dikirim ${d.tgl_kirim}`,
        color: '#ef5347',
      };
    });

  // Format batches (FEFO sorted)
  const batches = batchRows.map((b, idx) => {
    const dl = daysBetween(b.tgl_kedaluwarsa);
    let computedStatus = b.status;
    if (b.status === 'tersedia') {
      if (dl !== null && dl <= 30) computedStatus = 'hampir_kedaluwarsa';
      else if (Number(b.jumlah_sisa) <= Number(b.ambang_menipis)) computedStatus = 'menipis';
    }
    return {
      batchCode: b.id_batch,
      commodity: b.nama_komoditas,
      category: b.nama_kategori,
      warehouse: b.nama_gudang,
      qty: Number(b.jumlah_sisa),
      unit: b.nama_satuan,
      threshold: Number(b.ambang_menipis),
      entryDate: b.tgl_masuk,
      expiryDate: b.tgl_kedaluwarsa,
      daysLeft: dl,
      origin: b.asal_stok === 'donasi' ? `Donasi · ${b.kode_donasi}` : 'Pengadaan Pemerintah',
      fefoRank: idx + 1,
      status: computedStatus,
    };
  });

  // Format requests with FEFO batch recommendation
  const poskoById = new Map(poskoLocations.map((p) => [p.id, p]));
  const requests = permintaanRows.map((r) => {
    const pLoc = poskoById.get(r.id_posko);
    const score = pLoc ? pLoc.priorityScore : 50;
    const waitH = hoursAgo(r.tgl_pengajuan);
    const fefoCandidate = batchRows.find(
      (b) => b.id_komoditas === r.id_komoditas && b.status === 'tersedia' && Number(b.jumlah_sisa) > 0
    );
    return {
      id: r.id_permintaan,
      poskoId: r.id_posko,
      poskoName: r.nama_posko,
      province: r.lokasi_bencana,
      commodity: r.nama_komoditas,
      qtyRequested: Number(r.jumlah_diminta),
      qtyFulfilled: Math.min(Number(r.jumlah_diminta), fulfilledByReq.get(r.id_permintaan) || 0),
      unit: r.nama_satuan,
      priorityScore: score,
      priorityLabel: score >= 70 ? 'kritis' : score >= 40 ? 'tinggi' : 'normal',
      status: r.status,
      submittedAgo: formatAgo(waitH),
      overdue24h: r.status === 'diajukan' && waitH > 24,
      recommendedBatch: fefoCandidate
        ? `${fefoCandidate.id_batch} (${fefoCandidate.tgl_kedaluwarsa ? `FEFO · exp ${fefoCandidate.tgl_kedaluwarsa}` : 'FIFO · non-exp'})`
        : 'Stok gudang habis',
      suratJalan: sjByReq.get(r.id_permintaan) || null,
    };
  });

  // Donations (5-stage tracker)
  const stageLookup = {
    diajukan: 0,
    diverifikasi: 1,
    'masuk gudang': 2,
    didistribusikan: 3,
    'diterima posko': 4,
    ditolak: 0,
    dibatalkan: 0,
  };
  const donations = donasiPublikRows.map((d) => ({
    code: d.kode_donasi,
    donorName: d.nama_donatur_publik,
    anonymous: d.nama_donatur_publik.includes('Anonim'),
    commodity: d.nama_komoditas,
    qty: Number(d.jumlah),
    unit: d.nama_satuan,
    target: d.posko_tujuan,
    expiryEst: d.jadwal_antar,
    stageIndex: stageLookup[d.status] ?? 0,
    status: d.status,
    updatedAt: d.tgl_verifikasi || d.tgl_pengajuan,
    note: `Bencana: ${d.nama_bencana} · Jadwal antar: ${d.jadwal_antar}`,
  }));

  // Notifications
  const notifications = notifikasiRows.map((n) => ({
    id: n.id_notifikasi,
    severity: n.jenis_notifikasi.includes('selisih') || n.jenis_notifikasi.includes('stok') ? 'critical' : 'warning',
    title: n.jenis_notifikasi.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    desc: n.pesan,
    time: formatAgo(hoursAgo(n.waktu_kirim)),
    rule: n.id_notifikasi,
  }));

  // Audit logs
  const auditLogs = auditRows.map((a) => ({
    id: a.id_audit,
    time: a.waktu_kejadian,
    actor: `${a.nama_lengkap} (${a.peran})`,
    table: a.nama_tabel,
    record: a.id_record,
    change: a.nilai_lama ? `${a.aksi}: ${a.nilai_lama} → ${a.nilai_baru}` : `${a.aksi}: ${a.nilai_baru}`,
  }));

  // Aggregated Transparency by commodity
  const transMap = new Map();
  for (const row of transparansiRows) {
    const cur = transMap.get(row.id_komoditas) || {
      commodity: row.nama_komoditas,
      category: komoditasRows.find((k) => k.id_komoditas === row.id_komoditas)?.nama_kategori || 'logistik',
      totalIn: 0,
      distributed: 0,
      remaining: 0,
      unit: row.nama_satuan,
    };
    cur.totalIn += Number(row.total_donasi_terverifikasi || 0);
    cur.distributed += Number(row.total_tersalur_ke_posko || 0);
    transMap.set(row.id_komoditas, cur);
  }
  for (const b of batchRows) {
    const cur = transMap.get(b.id_komoditas);
    if (cur && b.status === 'tersedia') {
      cur.remaining += Number(b.jumlah_sisa || 0);
      cur.totalIn = Math.max(cur.totalIn, cur.distributed + cur.remaining);
    }
  }
  const transparency = Array.from(transMap.values()).filter((t) => t.totalIn > 0 || t.remaining > 0);

  // Disasters list
  const disasters = [
    {
      id: 'all',
      name: 'Semua Wilayah Kalimantan',
      shortName: `Kalimantan (${bencanaRows.filter((b) => b.status !== 'selesai').length} Bencana)`,
      region: 'Pulau Kalimantan (5 Provinsi)',
      status: 'tanggap darurat',
      dateRange: 'Nov – Des 2026',
      type: 'Multi-Bencana',
    },
    ...bencanaRows.map((b) => ({
      id: b.id_bencana,
      name: b.nama_bencana,
      shortName: b.nama_bencana,
      region: b.lokasi,
      status: b.status,
      dateRange: `Sejak ${b.tgl_mulai}`,
      type: b.jenis_bencana,
    })),
  ];

  const categories = ['Semua Komoditas', ...kategoriRows.map((k) => k.nama_kategori)];

  return {
    disasters,
    roles,
    categories,
    commodities: komoditasRows,
    locations: [...poskoLocations, ...gudangLocations],
    routes,
    batches,
    requests,
    donations,
    notifications,
    auditLogs,
    transparency,
    stats: {
      totalRefugees: poskoLocations.reduce((s, p) => s + p.refugees.total, 0),
      activePosko: poskoLocations.length,
      activeGudang: gudangLocations.length,
      activeBatches: batches.length,
      totalAudit: auditLogs.length,
    },
  };
}

export async function approveRequestInDb(idPermintaan, idAdmin = 'USR-01') {
  const existing = await queryOne('SELECT * FROM permintaan_posko WHERE id_permintaan = ?', [idPermintaan]);
  if (!existing) throw new Error(`Permintaan ${idPermintaan} tidak ditemukan`);

  const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
  await executeSql(
    `UPDATE permintaan_posko
     SET status = 'disetujui', id_admin_verifikator = ?, tgl_keputusan = ?
     WHERE id_permintaan = ?`,
    [idAdmin, nowStr, idPermintaan]
  );

  const countRow = await queryOne('SELECT COUNT(*) AS c FROM audit_log');
  const nextAud = `AUD-${String(Number(countRow.c) + 1).padStart(3, '0')}`;
  await executeSql(
    `INSERT INTO audit_log (id_audit, id_akun, waktu_kejadian, nama_tabel, id_record, aksi, nilai_lama, nilai_baru)
     VALUES (?, ?, ?, 'permintaan_posko', ?, 'UPDATE', ?, 'status=disetujui')`,
    [nextAud, idAdmin, nowStr, idPermintaan, `status=${existing.status}`]
  );

  return { idPermintaan, status: 'disetujui', auditId: nextAud };
}

export async function dispatchFefoInDb(idPermintaan, idPetugasGudang = 'USR-04') {
  const req = await queryOne('SELECT * FROM permintaan_posko WHERE id_permintaan = ?', [idPermintaan]);
  if (!req) throw new Error(`Permintaan ${idPermintaan} tidak ditemukan`);

  // FEFO query (BR-32): tgl_kedaluwarsa terdekat dulu, non-exp memakai FIFO
  const batch = await queryOne(
    `SELECT * FROM batch_stok
     WHERE id_komoditas = ? AND status = 'tersedia' AND jumlah_sisa > 0
     ORDER BY (tgl_kedaluwarsa IS NULL) ASC, tgl_kedaluwarsa ASC, tgl_masuk ASC
     LIMIT 1`,
    [req.id_komoditas]
  );
  if (!batch) throw new Error('Tidak ada batch stok tersedia untuk komoditas ini (BR-14)');

  const qtySend = Math.min(Number(req.jumlah_diminta), Number(batch.jumlah_sisa));
  const sisaBaru = Number(batch.jumlah_sisa) - qtySend;
  const statusBatchBaru = sisaBaru === 0 ? 'habis' : 'tersedia';
  const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');

  const sjCount = await queryOne('SELECT COUNT(*) AS c FROM distribusi');
  const noSuratJalan = `SJ-2026-${String(Number(sjCount.c) + 1).padStart(4, '0')}`;

  await executeSql(
    `INSERT INTO distribusi (no_surat_jalan, id_permintaan, id_gudang_asal, id_posko_tujuan, id_gudang_tujuan, id_petugas_gudang, id_admin_persetujuan, jenis_distribusi, tgl_kirim, status)
     VALUES (?, ?, ?, ?, NULL, ?, NULL, 'permintaan_posko', ?, 'dikirim')`,
    [noSuratJalan, idPermintaan, batch.id_gudang, req.id_posko, idPetugasGudang, nowStr]
  );

  await executeSql(
    `INSERT INTO distribusi_detail_batch (no_surat_jalan, id_batch, jumlah_dikirim, is_override_fefo, alasan_override)
     VALUES (?, ?, ?, 0, NULL)`,
    [noSuratJalan, batch.id_batch, qtySend]
  );

  await executeSql(
    `UPDATE batch_stok SET jumlah_sisa = ?, status = ? WHERE id_batch = ?`,
    [sisaBaru, statusBatchBaru, batch.id_batch]
  );

  const newReqStatus = qtySend >= Number(req.jumlah_diminta) ? 'dipenuhi' : 'dipenuhi sebagian';
  await executeSql(`UPDATE permintaan_posko SET status = ? WHERE id_permintaan = ?`, [
    newReqStatus,
    idPermintaan,
  ]);

  const audCount = await queryOne('SELECT COUNT(*) AS c FROM audit_log');
  const nextAud = `AUD-${String(Number(audCount.c) + 1).padStart(3, '0')}`;
  await executeSql(
    `INSERT INTO audit_log (id_audit, id_akun, waktu_kejadian, nama_tabel, id_record, aksi, nilai_lama, nilai_baru)
     VALUES (?, ?, ?, 'distribusi', ?, 'INSERT', NULL, ?)`,
    [
      nextAud,
      idPetugasGudang,
      nowStr,
      noSuratJalan,
      `${idPermintaan}, ${batch.id_gudang}->${req.id_posko}, FEFO ${batch.id_batch}:${qtySend}`,
    ]
  );

  return { noSuratJalan, batchCode: batch.id_batch, qtySend, newReqStatus, auditId: nextAud };
}

export async function getDonationsByDonor(idDonatur) {
  const rows = await queryAll(
    `SELECT d.kode_donasi, d.jumlah, d.status, d.is_anonim,
            d.tgl_pengajuan, d.tgl_verifikasi, d.jadwal_antar, d.perkiraan_kedaluwarsa,
            k.nama_komoditas, s.nama_satuan,
            b.nama_bencana,
            COALESCE(p.nama_posko, 'Umum (Prioritas BPBD)') AS posko_tujuan
     FROM donasi d
     JOIN komoditas k ON k.id_komoditas = d.id_komoditas
     JOIN satuan s ON s.id_satuan = k.id_satuan
     JOIN bencana b ON b.id_bencana = d.id_bencana
     LEFT JOIN posko p ON p.id_posko = d.id_posko_preferensi
     WHERE d.id_donatur = ?
     ORDER BY d.tgl_pengajuan DESC, d.kode_donasi DESC`,
    [idDonatur]
  );

  const stageLookup = {
    diajukan: 0,
    diverifikasi: 1,
    'masuk gudang': 2,
    didistribusikan: 3,
    'diterima posko': 4,
    ditolak: 0,
    dibatalkan: 0,
  };

  return rows.map((d) => ({
    code: d.kode_donasi,
    anonymous: Number(d.is_anonim) === 1,
    commodity: d.nama_komoditas,
    qty: Number(d.jumlah),
    unit: d.nama_satuan,
    target: d.posko_tujuan,
    expiryEst: d.perkiraan_kedaluwarsa || d.jadwal_antar,
    stageIndex: stageLookup[d.status] ?? 0,
    status: d.status,
    updatedAt: d.tgl_verifikasi || d.tgl_pengajuan,
    note: `Bencana: ${d.nama_bencana} · Jadwal antar: ${d.jadwal_antar || '-'}`,
  }));
}

export async function createDonationInDb({
  idDonatur = 'USR-24',
  idBencana = 'BNC-01',
  idKomoditas,
  idPoskoPreferensi = null,
  isAnonim = 0,
  jumlah,
  perkiraanKedaluwarsa = null,
  jadwalAntar = '2026-12-18',
}) {
  const countRow = await queryOne('SELECT COUNT(*) AS c FROM donasi');
  const kodeDonasi = `DON-2026-${String(Number(countRow.c) + 1).padStart(3, '0')}`;
  const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');

  await executeSql(
    `INSERT INTO donasi (kode_donasi, id_donatur, id_bencana, id_komoditas, id_posko_preferensi, id_posko_alokasi, id_verifikator, tgl_pengajuan, is_anonim, jumlah, perkiraan_kedaluwarsa, jadwal_antar, status)
     VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?, 'diajukan')`,
    [
      kodeDonasi,
      idDonatur,
      idBencana,
      idKomoditas,
      idPoskoPreferensi || null,
      nowStr,
      isAnonim ? 1 : 0,
      Number(jumlah),
      perkiraanKedaluwarsa || null,
      jadwalAntar,
    ]
  );

  const audCount = await queryOne('SELECT COUNT(*) AS c FROM audit_log');
  const nextAud = `AUD-${String(Number(audCount.c) + 1).padStart(3, '0')}`;
  await executeSql(
    `INSERT INTO audit_log (id_audit, id_akun, waktu_kejadian, nama_tabel, id_record, aksi, nilai_lama, nilai_baru)
     VALUES (?, ?, ?, 'donasi', ?, 'INSERT', NULL, ?)`,
    [nextAud, idDonatur, nowStr, kodeDonasi, `status=diajukan, jumlah=${jumlah}`]
  );

  return { kodeDonasi, status: 'diajukan', auditId: nextAud };
}
