-- SQL VIEWS UNTUK DASHBOARD, PETA, PELACAKAN DONASI & TRANSPARANSI PUBLIK
-- =============================================================================
-- Aman diimpor ulang ke database sigra_db yang sudah ada (tidak mengubah tabel/data).
USE sigra_db;
-- Samakan collation teks di dalam view dengan kolom tabel & koneksi backend (mencegah "Illegal mix of collations").
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

-- View 1: Ringkasan Stok Tersedia & Status Menipis per Gudang dan Komoditas
CREATE OR REPLACE VIEW vw_stok_gudang_ringkasan AS
SELECT
    g.id_gudang,
    g.nama_gudang,
    k.id_komoditas,
    k.nama_komoditas,
    kat.nama_kategori,
    s.nama_satuan,
    COALESCE(SUM(CASE WHEN b.status = 'tersedia' AND (b.tgl_kedaluwarsa IS NULL OR b.tgl_kedaluwarsa >= CURRENT_DATE) THEN b.jumlah_sisa ELSE 0 END), 0) AS total_stok_tersedia,
    k.ambang_menipis,
    CASE
        WHEN COALESCE(SUM(CASE WHEN b.status = 'tersedia' AND (b.tgl_kedaluwarsa IS NULL OR b.tgl_kedaluwarsa >= CURRENT_DATE) THEN b.jumlah_sisa ELSE 0 END), 0) <= k.ambang_menipis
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
CREATE OR REPLACE VIEW vw_batch_hampir_kedaluwarsa AS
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
CREATE OR REPLACE VIEW vw_pengungsi_terbaru AS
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
CREATE OR REPLACE VIEW vw_transparansi_publik AS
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
CREATE OR REPLACE VIEW vw_lacak_donasi_publik AS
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

-- =============================================================================
-- VIEW UNTUK HALAMAN ADMIN
-- =============================================================================

-- View 5: Pemenuhan Setiap Permintaan Posko (diminta vs dikirim vs diterima)
CREATE OR REPLACE VIEW vw_pemenuhan_permintaan AS
SELECT
    pr.id_permintaan,
    pr.id_posko,
    p.nama_posko,
    p.id_bencana,
    b.nama_bencana,
    pr.id_komoditas,
    k.nama_komoditas,
    s.nama_satuan,
    aju.nama_lengkap AS nama_pengaju,
    adm.nama_lengkap AS nama_verifikator,
    pr.tgl_pengajuan,
    pr.tgl_keputusan,
    pr.status,
    pr.alasan_tolak,
    pr.jumlah_diminta,
    COALESCE(kirim.total_dikirim, 0) AS total_dikirim,
    COALESCE(kirim.total_baik, 0) AS total_diterima_baik,
    COALESCE(kirim.total_rusak, 0) AS total_rusak,
    CASE
        WHEN COALESCE(kirim.total_dihitung, 0) >= pr.jumlah_diminta THEN pr.jumlah_diminta
        ELSE COALESCE(kirim.total_dihitung, 0)
    END AS jumlah_terpenuhi
FROM permintaan_posko pr
JOIN posko p ON p.id_posko = pr.id_posko
JOIN bencana b ON b.id_bencana = p.id_bencana
JOIN komoditas k ON k.id_komoditas = pr.id_komoditas
JOIN satuan s ON s.id_satuan = k.id_satuan
JOIN akun aju ON aju.id_akun = pr.id_petugas_posko
LEFT JOIN akun adm ON adm.id_akun = pr.id_admin_verifikator
LEFT JOIN (
    SELECT
        d.id_permintaan,
        SUM(isi.jumlah) AS total_dikirim,
        SUM(COALESCE(kp.jumlah_baik, 0)) AS total_baik,
        SUM(COALESCE(kp.jumlah_rusak, 0)) AS total_rusak,
        -- Belum dikonfirmasi = dihitung sebesar yang dikirim; sudah = hanya yang diterima baik
        SUM(COALESCE(kp.jumlah_baik, isi.jumlah)) AS total_dihitung
    FROM distribusi d
    JOIN (
        SELECT no_surat_jalan, SUM(jumlah_dikirim) AS jumlah
        FROM distribusi_detail_batch
        GROUP BY no_surat_jalan
    ) isi ON isi.no_surat_jalan = d.no_surat_jalan
    LEFT JOIN konfirmasi_penerimaan kp ON kp.no_surat_jalan = d.no_surat_jalan
    WHERE d.id_permintaan IS NOT NULL
    GROUP BY d.id_permintaan
) kirim ON kirim.id_permintaan = pr.id_permintaan;

-- View 6: Kondisi Posko - pengungsi, kapasitas, dan persentase kebutuhan terpenuhi (BR-41)
CREATE OR REPLACE VIEW vw_kondisi_posko AS
SELECT
    x.*,
    CASE
        WHEN x.persen_terpenuhi >= (SELECT CAST(nilai_pengaturan AS DECIMAL(5,2)) FROM pengaturan_sistem
                                    WHERE kunci_pengaturan = 'ambang_peta_posko_aman_persen') THEN 'aman'
        WHEN x.persen_terpenuhi >= (SELECT CAST(nilai_pengaturan AS DECIMAL(5,2)) FROM pengaturan_sistem
                                    WHERE kunci_pengaturan = 'ambang_peta_posko_menipis_persen') THEN 'menipis'
        ELSE 'kritis'
    END AS status_posko
FROM (
    SELECT
        p.id_posko,
        p.nama_posko,
        p.alamat,
        p.latitude,
        p.longitude,
        p.kapasitas_pengungsi,
        p.is_aktif,
        p.id_bencana,
        b.nama_bencana,
        b.status AS status_bencana,
        COALESCE(png.total_pengungsi, 0) AS total_pengungsi,
        COALESCE(png.total_rentan, 0) AS total_rentan,
        png.terakhir_diperbarui,
        COALESCE(minta.total_diminta, 0) AS total_diminta,
        COALESCE(minta.total_terpenuhi, 0) AS total_terpenuhi,
        CASE
            WHEN COALESCE(minta.total_diminta, 0) = 0 THEN 100
            ELSE ROUND(100.0 * minta.total_terpenuhi / minta.total_diminta, 0)
        END AS persen_terpenuhi,
        (SELECT COUNT(*) FROM akun a WHERE a.id_posko = p.id_posko AND a.is_aktif = 1) AS jumlah_petugas
    FROM posko p
    JOIN bencana b ON b.id_bencana = p.id_bencana
    LEFT JOIN vw_pengungsi_terbaru png ON png.id_posko = p.id_posko
    LEFT JOIN (
        SELECT id_posko, SUM(jumlah_diminta) AS total_diminta, SUM(jumlah_terpenuhi) AS total_terpenuhi
        FROM vw_pemenuhan_permintaan
        WHERE status NOT IN ('ditolak', 'dibatalkan')
        GROUP BY id_posko
    ) minta ON minta.id_posko = p.id_posko
) x;

-- View 7: Permintaan Posko yang Menunggu Persetujuan Admin + stok yang tersedia
CREATE OR REPLACE VIEW vw_permintaan_menunggu AS
SELECT
    v.id_permintaan,
    v.id_posko,
    v.nama_posko,
    v.nama_bencana,
    v.id_komoditas,
    v.nama_komoditas,
    v.nama_satuan,
    v.nama_pengaju,
    v.tgl_pengajuan,
    v.jumlah_diminta,
    kp.total_pengungsi,
    kp.persen_terpenuhi,
    kp.status_posko,
    COALESCE((
        SELECT SUM(bs.jumlah_sisa)
        FROM batch_stok bs
        JOIN gudang g ON g.id_gudang = bs.id_gudang
        WHERE bs.id_komoditas = v.id_komoditas
          AND bs.status = 'tersedia'
          AND g.is_aktif = 1
          AND (bs.tgl_kedaluwarsa IS NULL OR bs.tgl_kedaluwarsa >= CURRENT_DATE)
    ), 0) AS stok_tersedia
FROM vw_pemenuhan_permintaan v
JOIN vw_kondisi_posko kp ON kp.id_posko = v.id_posko
WHERE v.status = 'diajukan';

-- View 8: Donasi yang Menunggu Verifikasi Admin
CREATE OR REPLACE VIEW vw_donasi_menunggu AS
SELECT
    d.kode_donasi,
    a.nama_lengkap AS nama_donatur,
    a.no_telepon,
    d.is_anonim,
    d.id_bencana,
    b.nama_bencana,
    k.nama_komoditas,
    s.nama_satuan,
    d.jumlah,
    d.perkiraan_kedaluwarsa,
    d.jadwal_antar,
    d.id_posko_preferensi,
    p.nama_posko AS nama_posko_preferensi,
    d.tgl_pengajuan
FROM donasi d
JOIN akun a ON a.id_akun = d.id_donatur
JOIN bencana b ON b.id_bencana = d.id_bencana
JOIN komoditas k ON k.id_komoditas = d.id_komoditas
JOIN satuan s ON s.id_satuan = k.id_satuan
LEFT JOIN posko p ON p.id_posko = d.id_posko_preferensi
WHERE d.status = 'diajukan';

-- View 9: Urutan Pengeluaran Batch per Gudang (FEFO, barang tanpa kedaluwarsa memakai FIFO)
CREATE OR REPLACE VIEW vw_urutan_fefo AS
SELECT
    g.id_gudang,
    g.nama_gudang,
    k.id_komoditas,
    k.nama_komoditas,
    bs.id_batch,
    bs.asal_stok,
    bs.jumlah_sisa,
    s.nama_satuan,
    bs.tgl_masuk,
    bs.tgl_kedaluwarsa,
    ROW_NUMBER() OVER (
        PARTITION BY bs.id_gudang, bs.id_komoditas
        ORDER BY (bs.tgl_kedaluwarsa IS NULL), bs.tgl_kedaluwarsa, bs.tgl_masuk, bs.id_batch
    ) AS urutan_keluar
FROM batch_stok bs
JOIN gudang g ON g.id_gudang = bs.id_gudang
JOIN komoditas k ON k.id_komoditas = bs.id_komoditas
JOIN satuan s ON s.id_satuan = k.id_satuan
WHERE bs.status = 'tersedia'
  AND bs.jumlah_sisa > 0
  AND g.is_aktif = 1;

-- View 10: Kapasitas Terpakai per Gudang
CREATE OR REPLACE VIEW vw_kapasitas_gudang AS
SELECT
    g.id_gudang,
    g.nama_gudang,
    g.alamat,
    g.latitude,
    g.longitude,
    g.kapasitas_unit,
    g.is_aktif,
    COALESCE(stok.total_stok, 0) AS total_stok,
    COALESCE(stok.jumlah_batch, 0) AS jumlah_batch,
    ROUND(100.0 * COALESCE(stok.total_stok, 0) / g.kapasitas_unit, 1) AS persen_terpakai,
    (SELECT COUNT(*) FROM akun a WHERE a.id_gudang = g.id_gudang AND a.is_aktif = 1) AS jumlah_petugas
FROM gudang g
LEFT JOIN (
    SELECT id_gudang, SUM(jumlah_sisa) AS total_stok, COUNT(*) AS jumlah_batch
    FROM batch_stok
    WHERE status = 'tersedia' AND jumlah_sisa > 0
    GROUP BY id_gudang
) stok ON stok.id_gudang = g.id_gudang;

-- View 11: Riwayat Pengiriman (Surat Jalan) ke Posko maupun Antar Gudang
CREATE OR REPLACE VIEW vw_riwayat_pengiriman AS
SELECT
    d.no_surat_jalan,
    d.jenis_distribusi,
    ga.nama_gudang AS gudang_asal,
    COALESCE(p.nama_posko, gt.nama_gudang) AS tujuan,
    isi.nama_komoditas,
    isi.nama_satuan,
    isi.jumlah_dikirim,
    ptg.nama_lengkap AS petugas_pengirim,
    d.tgl_kirim,
    kp.tgl_terima,
    d.status
FROM distribusi d
JOIN gudang ga ON ga.id_gudang = d.id_gudang_asal
JOIN akun ptg ON ptg.id_akun = d.id_petugas_gudang
JOIN (
    SELECT
        ddb.no_surat_jalan,
        k.nama_komoditas,
        s.nama_satuan,
        SUM(ddb.jumlah_dikirim) AS jumlah_dikirim
    FROM distribusi_detail_batch ddb
    JOIN batch_stok bs ON bs.id_batch = ddb.id_batch
    JOIN komoditas k ON k.id_komoditas = bs.id_komoditas
    JOIN satuan s ON s.id_satuan = k.id_satuan
    GROUP BY ddb.no_surat_jalan, k.nama_komoditas, s.nama_satuan
) isi ON isi.no_surat_jalan = d.no_surat_jalan
LEFT JOIN posko p ON p.id_posko = d.id_posko_tujuan
LEFT JOIN gudang gt ON gt.id_gudang = d.id_gudang_tujuan
LEFT JOIN konfirmasi_penerimaan kp ON kp.no_surat_jalan = d.no_surat_jalan;

-- View 12: Penerimaan Bermasalah (ada barang rusak atau jumlahnya kurang)
CREATE OR REPLACE VIEW vw_penerimaan_bermasalah AS
SELECT
    kp.id_konfirmasi,
    v.no_surat_jalan,
    v.gudang_asal,
    v.tujuan,
    v.nama_komoditas,
    v.nama_satuan,
    v.jumlah_dikirim,
    kp.jumlah_baik,
    kp.jumlah_rusak,
    v.jumlah_dikirim - kp.jumlah_baik - kp.jumlah_rusak AS jumlah_hilang,
    kp.catatan_kondisi,
    kp.tgl_terima,
    CASE WHEN kp.tgl_tindak_lanjut IS NULL THEN 'belum' ELSE 'sudah' END AS tindak_lanjut
FROM konfirmasi_penerimaan kp
JOIN vw_riwayat_pengiriman v ON v.no_surat_jalan = kp.no_surat_jalan
WHERE kp.jumlah_rusak > 0
   OR kp.jumlah_baik + kp.jumlah_rusak < v.jumlah_dikirim;

-- View 13: Tren Pengungsi per Posko (selisih terhadap pendataan sebelumnya)
CREATE OR REPLACE VIEW vw_tren_pengungsi AS
SELECT
    t.*,
    t.total_pengungsi - LAG(t.total_pengungsi) OVER (
        PARTITION BY t.id_posko ORDER BY t.tgl_catat, t.id_data_pengungsi
    ) AS selisih
FROM (
    SELECT
        dp.id_data_pengungsi,
        dp.id_posko,
        p.nama_posko,
        a.nama_lengkap AS nama_petugas,
        dp.tgl_catat,
        dp.jumlah_dewasa,
        dp.jumlah_anak,
        dp.jumlah_bayi,
        dp.jumlah_lansia,
        (dp.jumlah_dewasa + dp.jumlah_anak + dp.jumlah_bayi + dp.jumlah_lansia) AS total_pengungsi
    FROM data_pengungsi dp
    JOIN posko p ON p.id_posko = dp.id_posko
    JOIN akun a ON a.id_akun = dp.id_petugas_posko
) t;

-- View 14: Daftar Akun beserta Tempat Tugas (tanpa kata sandi)
CREATE OR REPLACE VIEW vw_daftar_akun AS
SELECT
    a.id_akun,
    a.nama_lengkap,
    a.email,
    a.no_telepon,
    a.peran,
    a.id_gudang,
    a.id_posko,
    COALESCE(g.nama_gudang, p.nama_posko) AS tempat_tugas,
    a.is_aktif
FROM akun a
LEFT JOIN gudang g ON g.id_gudang = a.id_gudang
LEFT JOIN posko p ON p.id_posko = a.id_posko;

-- View 15: Rekap per Bencana (posko, pengungsi, permintaan, donasi)
CREATE OR REPLACE VIEW vw_rekap_bencana AS
SELECT
    b.id_bencana,
    b.nama_bencana,
    b.jenis_bencana,
    b.lokasi,
    b.tgl_mulai,
    b.status,
    (SELECT COUNT(*) FROM posko p WHERE p.id_bencana = b.id_bencana AND p.is_aktif = 1) AS jumlah_posko,
    COALESCE((
        SELECT SUM(v.total_pengungsi)
        FROM vw_pengungsi_terbaru v
        JOIN posko p ON p.id_posko = v.id_posko
        WHERE v.id_bencana = b.id_bencana AND p.is_aktif = 1
    ), 0) AS total_pengungsi,
    (SELECT COUNT(*) FROM permintaan_posko pr JOIN posko p ON p.id_posko = pr.id_posko
     WHERE p.id_bencana = b.id_bencana) AS jumlah_permintaan,
    (SELECT COUNT(*) FROM donasi d WHERE d.id_bencana = b.id_bencana) AS jumlah_donasi
FROM bencana b;

-- View 16: Rekap Laporan Warga per Bencana
CREATE OR REPLACE VIEW vw_rekap_laporan_warga AS
SELECT
    b.id_bencana,
    b.nama_bencana,
    COUNT(l.id_laporan) AS total_laporan,
    SUM(CASE WHEN l.status = 'diterima' THEN 1 ELSE 0 END) AS belum_diproses,
    SUM(CASE WHEN l.status = 'diproses' THEN 1 ELSE 0 END) AS sedang_diproses,
    SUM(CASE WHEN l.status = 'selesai' THEN 1 ELSE 0 END) AS selesai
FROM bencana b
LEFT JOIN laporan_warga l ON l.id_bencana = b.id_bencana
GROUP BY b.id_bencana, b.nama_bencana;

SET FOREIGN_KEY_CHECKS = 1;