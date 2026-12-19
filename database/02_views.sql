-- SQL VIEWS UNTUK DASHBOARD, PETA, PELACAKAN DONASI & TRANSPARANSI PUBLIK
-- =============================================================================

-- View 1: Ringkasan Stok Tersedia & Status Menipis per Gudang dan Komoditas
CREATE VIEW vw_stok_gudang_ringkasan AS
SELECT
    g.id_gudang,
    g.nama_gudang,
    k.id_komoditas,
    k.nama_komoditas,
    kat.nama_kategori,
    s.nama_satuan,
    COALESCE(SUM(CASE
        WHEN b.status = 'tersedia' AND (b.tgl_kedaluwarsa IS NULL OR b.tgl_kedaluwarsa >= CURDATE())
        THEN b.jumlah_sisa
        ELSE 0
    END), 0) AS total_stok_tersedia,
    k.ambang_menipis,
    CASE
        WHEN COALESCE(SUM(CASE
            WHEN b.status = 'tersedia' AND (b.tgl_kedaluwarsa IS NULL OR b.tgl_kedaluwarsa >= CURDATE())
            THEN b.jumlah_sisa
            ELSE 0
        END), 0) <= k.ambang_menipis
        THEN 'menipis'
        ELSE 'aman'
    END AS status_stok
FROM gudang g
JOIN batch_stok b ON b.id_gudang = g.id_gudang
JOIN komoditas k ON k.id_komoditas = b.id_komoditas
JOIN kategori_komoditas kat ON kat.id_kategori = k.id_kategori
JOIN satuan s ON s.id_satuan = k.id_satuan
WHERE g.is_aktif = 1
GROUP BY g.id_gudang, g.nama_gudang, k.id_komoditas, k.nama_komoditas, kat.nama_kategori, s.nama_satuan, k.ambang_menipis;

-- View 1b: Daftar Batch Hampir Kedaluwarsa & Kedaluwarsa (BR-17)
CREATE VIEW vw_batch_hampir_kedaluwarsa AS
SELECT
    b.id_batch,
    b.id_gudang,
    g.nama_gudang,
    b.id_komoditas,
    k.nama_komoditas,
    kat.nama_kategori,
    s.nama_satuan,
    b.jumlah_sisa,
    b.tgl_masuk,
    b.tgl_kedaluwarsa,
    DATEDIFF(b.tgl_kedaluwarsa, CURDATE()) AS sisa_hari,
    CAST(ps.nilai_pengaturan AS UNSIGNED) AS ambang_hari,
    CASE
        WHEN b.status = 'kedaluwarsa' OR DATEDIFF(b.tgl_kedaluwarsa, CURDATE()) < 0 THEN 'kedaluwarsa'
        ELSE 'hampir_kedaluwarsa'
    END AS jenis_peringatan
FROM batch_stok b
JOIN gudang g ON g.id_gudang = b.id_gudang
JOIN komoditas k ON k.id_komoditas = b.id_komoditas
JOIN kategori_komoditas kat ON kat.id_kategori = k.id_kategori
JOIN satuan s ON s.id_satuan = k.id_satuan
JOIN pengaturan_sistem ps ON ps.kunci_pengaturan = 'ambang_hampir_kedaluwarsa_hari'
WHERE g.is_aktif = 1
  AND b.status IN ('tersedia', 'kedaluwarsa')
  AND b.jumlah_sisa > 0
  AND b.tgl_kedaluwarsa IS NOT NULL
  AND DATEDIFF(b.tgl_kedaluwarsa, CURDATE()) <= CAST(ps.nilai_pengaturan AS UNSIGNED);

-- View 2: Data Pengungsi Terbaru per Posko (Agregat tanpa NIK)
CREATE VIEW vw_pengungsi_terbaru AS
SELECT
    dp.id_posko,
    p.nama_posko,
    p.id_bencana,
    dp.tgl_catat AS terakhir_diperbarui,
    dp.jumlah_dewasa,
    dp.jumlah_anak,
    dp.jumlah_bayi,
    dp.jumlah_lansia,
    (dp.jumlah_dewasa + dp.jumlah_anak + dp.jumlah_bayi + dp.jumlah_lansia) AS total_pengungsi,
    (dp.jumlah_bayi + dp.jumlah_lansia) AS total_rentan
FROM data_pengungsi dp
JOIN posko p ON p.id_posko = dp.id_posko
WHERE dp.tgl_catat = (
    SELECT MAX(dp2.tgl_catat)
    FROM data_pengungsi dp2
    WHERE dp2.id_posko = dp.id_posko
);

-- View 3: Laporan Transparansi Publik per Bencana & Komoditas (BR-44)
CREATE VIEW vw_transparansi_publik AS
SELECT
    bnc.id_bencana,
    bnc.nama_bencana,
    bnc.status AS status_bencana,
    k.id_komoditas,
    k.nama_komoditas,
    s.nama_satuan,
    COALESCE((
        SELECT SUM(d.jumlah)
        FROM donasi d
        WHERE d.id_bencana = bnc.id_bencana
          AND d.id_komoditas = k.id_komoditas
          AND d.status IN ('diverifikasi', 'masuk gudang', 'didistribusikan', 'diterima posko')
    ), 0) AS total_donasi_terverifikasi,
    COALESCE((
        SELECT SUM(ddb.jumlah_dikirim)
        FROM distribusi dist
        JOIN posko p ON p.id_posko = dist.id_posko_tujuan
        JOIN distribusi_detail_batch ddb ON ddb.no_surat_jalan = dist.no_surat_jalan
        JOIN batch_stok bs ON bs.id_batch = ddb.id_batch
        WHERE p.id_bencana = bnc.id_bencana
          AND bs.id_komoditas = k.id_komoditas
    ), 0) AS total_tersalur_ke_posko
FROM bencana bnc
CROSS JOIN komoditas k
JOIN satuan s ON s.id_satuan = k.id_satuan;

-- View 4: Pelacakan Donasi Publik (Tanpa Data Pribadi Donatur Anonim - BR-23)
CREATE VIEW vw_lacak_donasi_publik AS
SELECT
    d.kode_donasi,
    CASE WHEN d.is_anonim = 1 THEN 'Hamba Allah (Anonim)' ELSE a.nama_lengkap END AS nama_donatur_publik,
    bnc.nama_bencana,
    k.nama_komoditas,
    d.jumlah,
    s.nama_satuan,
    d.jadwal_antar,
    d.status,
    COALESCE(p_alok.nama_posko, p_pref.nama_posko, 'Umum / Prioritas BPBD') AS posko_tujuan,
    d.tgl_pengajuan,
    d.tgl_verifikasi
FROM donasi d
JOIN akun a ON a.id_akun = d.id_donatur
JOIN bencana bnc ON bnc.id_bencana = d.id_bencana
JOIN komoditas k ON k.id_komoditas = d.id_komoditas
JOIN satuan s ON s.id_satuan = k.id_satuan
LEFT JOIN posko p_pref ON p_pref.id_posko = d.id_posko_preferensi
LEFT JOIN posko p_alok ON p_alok.id_posko = d.id_posko_alokasi;


SET FOREIGN_KEY_CHECKS = 1;