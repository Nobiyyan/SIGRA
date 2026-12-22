-- =============================================================================
-- SIGRA (Siaga Segera) - Database Produksi 3NF (Normalized) + Dummy Data Lengkap
-- Proyek UAS Basis Data - Manajemen Logistik Penanggulangan Bencana
-- Target DBMS: MySQL 8.0+ / MariaDB 10.4+ (XAMPP / Laragon / phpMyAdmin)
-- Default password seluruh akun dummy: password (bcrypt hash)
-- Tanggal acuan simulasi: 16 Desember 2026
-- =============================================================================


SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS sigra_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sigra_db;

DROP VIEW IF EXISTS vw_batch_hampir_kedaluwarsa;
DROP VIEW IF EXISTS vw_rekap_laporan_warga;
DROP VIEW IF EXISTS vw_rekap_bencana;
DROP VIEW IF EXISTS vw_daftar_akun;
DROP VIEW IF EXISTS vw_tren_pengungsi;
DROP VIEW IF EXISTS vw_penerimaan_bermasalah;
DROP VIEW IF EXISTS vw_riwayat_pengiriman;
DROP VIEW IF EXISTS vw_kapasitas_gudang;
DROP VIEW IF EXISTS vw_urutan_fefo;
DROP VIEW IF EXISTS vw_donasi_menunggu;
DROP VIEW IF EXISTS vw_permintaan_menunggu;
DROP VIEW IF EXISTS vw_kondisi_posko;
DROP VIEW IF EXISTS vw_pemenuhan_permintaan;
DROP VIEW IF EXISTS vw_lacak_donasi_publik;
DROP VIEW IF EXISTS vw_transparansi_publik;
DROP VIEW IF EXISTS vw_pengungsi_terbaru;
DROP VIEW IF EXISTS vw_stok_gudang_ringkasan;

DROP TABLE IF EXISTS notifikasi;
DROP TABLE IF EXISTS audit_log;
DROP TABLE IF EXISTS laporan_warga;
DROP TABLE IF EXISTS data_pengungsi;
DROP TABLE IF EXISTS pengajuan_transfer;
DROP TABLE IF EXISTS konfirmasi_penerimaan;
DROP TABLE IF EXISTS distribusi_detail_batch;
DROP TABLE IF EXISTS distribusi;
DROP TABLE IF EXISTS penetapan_prioritas;
DROP TABLE IF EXISTS permintaan_posko;
DROP TABLE IF EXISTS penyesuaian_stok;
DROP TABLE IF EXISTS batch_stok;
DROP TABLE IF EXISTS donasi;
DROP TABLE IF EXISTS pengaturan_sistem;
DROP TABLE IF EXISTS komoditas;
DROP TABLE IF EXISTS satuan;
DROP TABLE IF EXISTS kategori_komoditas;
DROP TABLE IF EXISTS akun;
DROP TABLE IF EXISTS posko;
DROP TABLE IF EXISTS gudang;
DROP TABLE IF EXISTS bencana;

CREATE TABLE bencana (
    id_bencana VARCHAR(10) PRIMARY KEY,
    nama_bencana VARCHAR(150) NOT NULL,
    jenis_bencana VARCHAR(50) NOT NULL,
    lokasi VARCHAR(200) NOT NULL,
    tgl_mulai DATE NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('aktif', 'tanggap darurat', 'pemulihan', 'selesai'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE gudang (
    id_gudang VARCHAR(10) PRIMARY KEY,
    nama_gudang VARCHAR(150) NOT NULL,
    alamat TEXT NOT NULL,
    latitude DECIMAL(9,6) NOT NULL,
    longitude DECIMAL(9,6) NOT NULL,
    kapasitas_unit INT NOT NULL CHECK (kapasitas_unit > 0),
    is_aktif TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE posko (
    id_posko VARCHAR(10) PRIMARY KEY,
    id_bencana VARCHAR(10) NOT NULL,
    nama_posko VARCHAR(150) NOT NULL,
    alamat TEXT NOT NULL,
    latitude DECIMAL(9,6) NOT NULL,
    longitude DECIMAL(9,6) NOT NULL,
    kapasitas_pengungsi INT NOT NULL CHECK (kapasitas_pengungsi > 0),
    is_aktif TINYINT(1) NOT NULL DEFAULT 1,
    FOREIGN KEY (id_bencana) REFERENCES bencana(id_bencana)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE akun (
    id_akun VARCHAR(10) PRIMARY KEY,
    nama_lengkap VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    no_telepon VARCHAR(25),
    peran VARCHAR(20) NOT NULL CHECK (peran IN ('admin', 'petugas_gudang', 'petugas_posko', 'warga_donatur')),
    id_gudang VARCHAR(10) NULL,
    id_posko VARCHAR(10) NULL,
    is_aktif TINYINT(1) NOT NULL DEFAULT 1,
    CHECK (
        (peran = 'petugas_gudang' AND id_gudang IS NOT NULL AND id_posko IS NULL) OR
        (peran = 'petugas_posko' AND id_posko IS NOT NULL AND id_gudang IS NULL) OR
        (peran IN ('admin', 'warga_donatur') AND id_gudang IS NULL AND id_posko IS NULL)
    ),
    FOREIGN KEY (id_gudang) REFERENCES gudang(id_gudang),
    FOREIGN KEY (id_posko) REFERENCES posko(id_posko)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE kategori_komoditas (
    id_kategori VARCHAR(10) PRIMARY KEY,
    nama_kategori VARCHAR(60) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE satuan (
    id_satuan VARCHAR(10) PRIMARY KEY,
    nama_satuan VARCHAR(30) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE komoditas (
    id_komoditas VARCHAR(10) PRIMARY KEY,
    id_kategori VARCHAR(10) NOT NULL,
    id_satuan VARCHAR(10) NOT NULL,
    nama_komoditas VARCHAR(150) NOT NULL,
    punya_kedaluwarsa TINYINT(1) NOT NULL DEFAULT 1,
    ambang_menipis INT NOT NULL DEFAULT 50 CHECK (ambang_menipis >= 0),
    FOREIGN KEY (id_kategori) REFERENCES kategori_komoditas(id_kategori),
    FOREIGN KEY (id_satuan) REFERENCES satuan(id_satuan)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE pengaturan_sistem (
    kunci_pengaturan VARCHAR(60) PRIMARY KEY,
    nilai_pengaturan VARCHAR(100) NOT NULL,
    deskripsi VARCHAR(255),
    diubah_oleh VARCHAR(10) NOT NULL,
    diperbarui_pada DATETIME NOT NULL,
    FOREIGN KEY (diubah_oleh) REFERENCES akun(id_akun)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE donasi (
    kode_donasi VARCHAR(20) PRIMARY KEY,
    id_donatur VARCHAR(10) NOT NULL,
    id_bencana VARCHAR(10) NOT NULL,
    id_komoditas VARCHAR(10) NOT NULL,
    id_posko_preferensi VARCHAR(10) NULL,
    id_posko_alokasi VARCHAR(10) NULL,
    id_verifikator VARCHAR(10) NULL,
    tgl_pengajuan DATETIME NOT NULL,
    is_anonim TINYINT(1) NOT NULL DEFAULT 0,
    jumlah INT NOT NULL CHECK (jumlah > 0),
    perkiraan_kedaluwarsa DATE NULL,
    jadwal_antar DATE NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('diajukan', 'diverifikasi', 'ditolak', 'masuk gudang', 'didistribusikan', 'diterima posko', 'dibatalkan')),
    tgl_verifikasi DATETIME NULL,
    alasan_verifikasi_tolak TEXT NULL,
    catatan_pengalihan TEXT NULL,
    FOREIGN KEY (id_donatur) REFERENCES akun(id_akun),
    FOREIGN KEY (id_bencana) REFERENCES bencana(id_bencana),
    FOREIGN KEY (id_komoditas) REFERENCES komoditas(id_komoditas),
    FOREIGN KEY (id_posko_preferensi) REFERENCES posko(id_posko),
    FOREIGN KEY (id_posko_alokasi) REFERENCES posko(id_posko),
    FOREIGN KEY (id_verifikator) REFERENCES akun(id_akun)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE batch_stok (
    id_batch VARCHAR(10) PRIMARY KEY,
    id_gudang VARCHAR(10) NOT NULL,
    id_komoditas VARCHAR(10) NOT NULL,
    kode_donasi VARCHAR(20) NULL,
    id_petugas_catat VARCHAR(10) NOT NULL,
    asal_stok VARCHAR(20) NOT NULL CHECK (asal_stok IN ('pengadaan', 'donasi')),
    tgl_masuk DATE NOT NULL,
    tgl_kedaluwarsa DATE NULL,
    jumlah_awal INT NOT NULL CHECK (jumlah_awal > 0),
    jumlah_sisa INT NOT NULL CHECK (jumlah_sisa >= 0),
    status VARCHAR(20) NOT NULL CHECK (status IN ('tersedia', 'habis', 'kedaluwarsa')),
    CHECK (tgl_kedaluwarsa IS NULL OR tgl_kedaluwarsa >= tgl_masuk),
    CHECK ((asal_stok = 'donasi' AND kode_donasi IS NOT NULL) OR (asal_stok = 'pengadaan' AND kode_donasi IS NULL)),
    FOREIGN KEY (id_gudang) REFERENCES gudang(id_gudang),
    FOREIGN KEY (id_komoditas) REFERENCES komoditas(id_komoditas),
    FOREIGN KEY (kode_donasi) REFERENCES donasi(kode_donasi),
    FOREIGN KEY (id_petugas_catat) REFERENCES akun(id_akun)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE penyesuaian_stok (
    id_penyesuaian VARCHAR(10) PRIMARY KEY,
    id_batch VARCHAR(10) NOT NULL,
    id_petugas VARCHAR(10) NOT NULL,
    jenis_penyesuaian VARCHAR(20) NOT NULL CHECK (jenis_penyesuaian IN ('disposal', 'koreksi')),
    tgl_penyesuaian DATETIME NOT NULL,
    jumlah INT NOT NULL CHECK (jumlah > 0),
    alasan TEXT NOT NULL,
    FOREIGN KEY (id_batch) REFERENCES batch_stok(id_batch),
    FOREIGN KEY (id_petugas) REFERENCES akun(id_akun)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE permintaan_posko (
    id_permintaan VARCHAR(10) PRIMARY KEY,
    id_posko VARCHAR(10) NOT NULL,
    id_petugas_posko VARCHAR(10) NOT NULL,
    id_komoditas VARCHAR(10) NOT NULL,
    id_admin_verifikator VARCHAR(10) NULL,
    tgl_pengajuan DATETIME NOT NULL,
    jumlah_diminta INT NOT NULL CHECK (jumlah_diminta > 0),
    status VARCHAR(25) NOT NULL CHECK (status IN ('diajukan', 'disetujui', 'ditolak', 'dipenuhi sebagian', 'dipenuhi', 'dibatalkan')),
    tgl_keputusan DATETIME NULL,
    alasan_tolak TEXT NULL,
    FOREIGN KEY (id_posko) REFERENCES posko(id_posko),
    FOREIGN KEY (id_petugas_posko) REFERENCES akun(id_akun),
    FOREIGN KEY (id_komoditas) REFERENCES komoditas(id_komoditas),
    FOREIGN KEY (id_admin_verifikator) REFERENCES akun(id_akun)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE penetapan_prioritas (
    id_prioritas VARCHAR(10) PRIMARY KEY,
    id_bencana VARCHAR(10) NOT NULL,
    id_posko VARCHAR(10) NOT NULL,
    id_admin VARCHAR(10) NOT NULL,
    tgl_penetapan DATETIME NOT NULL,
    urutan_prioritas_admin INT NOT NULL CHECK (urutan_prioritas_admin > 0),
    is_menyimpang_sistem TINYINT(1) NOT NULL DEFAULT 0,
    alasan_menyimpang TEXT NULL,
    FOREIGN KEY (id_bencana) REFERENCES bencana(id_bencana),
    FOREIGN KEY (id_posko) REFERENCES posko(id_posko),
    FOREIGN KEY (id_admin) REFERENCES akun(id_akun)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE distribusi (
    no_surat_jalan VARCHAR(20) PRIMARY KEY,
    id_permintaan VARCHAR(10) NULL,
    id_gudang_asal VARCHAR(10) NOT NULL,
    id_posko_tujuan VARCHAR(10) NULL,
    id_gudang_tujuan VARCHAR(10) NULL,
    id_petugas_gudang VARCHAR(10) NOT NULL,
    id_admin_persetujuan VARCHAR(10) NULL,
    jenis_distribusi VARCHAR(25) NOT NULL CHECK (jenis_distribusi IN ('permintaan_posko', 'transfer_gudang')),
    tgl_kirim DATETIME NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('dikirim', 'diterima', 'selisih')),
    CHECK (
        (jenis_distribusi = 'permintaan_posko' AND id_permintaan IS NOT NULL AND id_posko_tujuan IS NOT NULL AND id_gudang_tujuan IS NULL) OR
        (jenis_distribusi = 'transfer_gudang' AND id_permintaan IS NULL AND id_gudang_tujuan IS NOT NULL AND id_posko_tujuan IS NULL AND id_admin_persetujuan IS NOT NULL)
    ),
    FOREIGN KEY (id_permintaan) REFERENCES permintaan_posko(id_permintaan),
    FOREIGN KEY (id_gudang_asal) REFERENCES gudang(id_gudang),
    FOREIGN KEY (id_posko_tujuan) REFERENCES posko(id_posko),
    FOREIGN KEY (id_gudang_tujuan) REFERENCES gudang(id_gudang),
    FOREIGN KEY (id_petugas_gudang) REFERENCES akun(id_akun),
    FOREIGN KEY (id_admin_persetujuan) REFERENCES akun(id_akun)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE distribusi_detail_batch (
    no_surat_jalan VARCHAR(20) NOT NULL,
    id_batch VARCHAR(10) NOT NULL,
    jumlah_dikirim INT NOT NULL CHECK (jumlah_dikirim > 0),
    is_override_fefo TINYINT(1) NOT NULL DEFAULT 0,
    alasan_override TEXT NULL,
    PRIMARY KEY (no_surat_jalan, id_batch),
    FOREIGN KEY (no_surat_jalan) REFERENCES distribusi(no_surat_jalan),
    FOREIGN KEY (id_batch) REFERENCES batch_stok(id_batch)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE pengajuan_transfer (
    id_pengajuan VARCHAR(10) PRIMARY KEY,
    id_gudang_asal VARCHAR(10) NOT NULL,
    id_gudang_tujuan VARCHAR(10) NOT NULL,
    id_komoditas VARCHAR(10) NOT NULL,
    id_petugas_pengaju VARCHAR(10) NOT NULL,
    id_admin VARCHAR(10) NULL,
    no_surat_jalan VARCHAR(20) NULL UNIQUE,
    jumlah INT NOT NULL CHECK (jumlah > 0),
    alasan TEXT NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('menunggu', 'disetujui', 'ditolak', 'dikirim')),
    tgl_pengajuan DATETIME NOT NULL,
    tgl_keputusan DATETIME NULL,
    alasan_tolak TEXT NULL,
    CHECK (id_gudang_asal <> id_gudang_tujuan),
    FOREIGN KEY (id_gudang_asal) REFERENCES gudang(id_gudang),
    FOREIGN KEY (id_gudang_tujuan) REFERENCES gudang(id_gudang),
    FOREIGN KEY (id_komoditas) REFERENCES komoditas(id_komoditas),
    FOREIGN KEY (id_petugas_pengaju) REFERENCES akun(id_akun),
    FOREIGN KEY (id_admin) REFERENCES akun(id_akun),
    FOREIGN KEY (no_surat_jalan) REFERENCES distribusi(no_surat_jalan)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE konfirmasi_penerimaan (
    id_konfirmasi VARCHAR(10) PRIMARY KEY,
    no_surat_jalan VARCHAR(20) NOT NULL UNIQUE,
    id_petugas_penerima VARCHAR(10) NOT NULL,
    id_admin_tindak_lanjut VARCHAR(10) NULL,
    tgl_terima DATETIME NOT NULL,
    jumlah_baik INT NOT NULL CHECK (jumlah_baik >= 0),
    jumlah_rusak INT NOT NULL DEFAULT 0 CHECK (jumlah_rusak >= 0),
    catatan_kondisi TEXT,
    tgl_tindak_lanjut DATETIME NULL,
    catatan_tindak_lanjut TEXT NULL,
    FOREIGN KEY (no_surat_jalan) REFERENCES distribusi(no_surat_jalan),
    FOREIGN KEY (id_petugas_penerima) REFERENCES akun(id_akun),
    FOREIGN KEY (id_admin_tindak_lanjut) REFERENCES akun(id_akun)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE data_pengungsi (
    id_data_pengungsi VARCHAR(10) PRIMARY KEY,
    id_posko VARCHAR(10) NOT NULL,
    id_petugas_posko VARCHAR(10) NOT NULL,
    tgl_catat DATETIME NOT NULL,
    jumlah_dewasa INT NOT NULL CHECK (jumlah_dewasa >= 0),
    jumlah_anak INT NOT NULL CHECK (jumlah_anak >= 0),
    jumlah_bayi INT NOT NULL CHECK (jumlah_bayi >= 0),
    jumlah_lansia INT NOT NULL CHECK (jumlah_lansia >= 0),
    FOREIGN KEY (id_posko) REFERENCES posko(id_posko),
    FOREIGN KEY (id_petugas_posko) REFERENCES akun(id_akun)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE laporan_warga (
    id_laporan VARCHAR(10) PRIMARY KEY,
    id_pelapor VARCHAR(10) NOT NULL,
    id_bencana VARCHAR(10) NOT NULL,
    id_posko VARCHAR(10) NULL,
    id_admin_penanggap VARCHAR(10) NULL,
    lokasi_wilayah VARCHAR(200) NOT NULL,
    jenis_masalah VARCHAR(80) NOT NULL,
    deskripsi TEXT NOT NULL,
    tgl_lapor DATETIME NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('diterima', 'diproses', 'selesai')),
    tanggapan_admin TEXT NULL,
    tgl_selesai DATETIME NULL,
    FOREIGN KEY (id_pelapor) REFERENCES akun(id_akun),
    FOREIGN KEY (id_bencana) REFERENCES bencana(id_bencana),
    FOREIGN KEY (id_posko) REFERENCES posko(id_posko),
    FOREIGN KEY (id_admin_penanggap) REFERENCES akun(id_akun)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE audit_log (
    id_audit VARCHAR(10) PRIMARY KEY,
    id_akun VARCHAR(10) NOT NULL,
    waktu_kejadian DATETIME NOT NULL,
    nama_tabel VARCHAR(50) NOT NULL,
    id_record VARCHAR(50) NOT NULL,
    aksi VARCHAR(10) NOT NULL CHECK (aksi IN ('INSERT', 'UPDATE', 'DELETE')),
    nilai_lama TEXT NULL,
    nilai_baru TEXT NULL,
    FOREIGN KEY (id_akun) REFERENCES akun(id_akun)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notifikasi (
    id_notifikasi VARCHAR(10) PRIMARY KEY,
    id_akun_penerima VARCHAR(10) NOT NULL,
    waktu_kirim DATETIME NOT NULL,
    jenis_notifikasi VARCHAR(50) NOT NULL,
    pesan TEXT NOT NULL,
    is_dibaca TINYINT(1) NOT NULL DEFAULT 0,
    FOREIGN KEY (id_akun_penerima) REFERENCES akun(id_akun)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- =============================================================================
-- INDEX TAMBAHAN UNTUK PERFORMA QUERY WEBSITE (SEARCH / FILTER / FEFO / MAP)
-- =============================================================================
CREATE INDEX idx_batch_fefo ON batch_stok (id_gudang, id_komoditas, status, tgl_kedaluwarsa, tgl_masuk);
CREATE INDEX idx_permintaan_posko_status ON permintaan_posko (id_posko, status, tgl_pengajuan);
CREATE INDEX idx_distribusi_status_tgl ON distribusi (status, tgl_kirim);
CREATE INDEX idx_donasi_status ON donasi (id_bencana, status, tgl_pengajuan);
CREATE INDEX idx_pengungsi_posko_tgl ON data_pengungsi (id_posko, tgl_catat);
CREATE INDEX idx_audit_waktu_tabel ON audit_log (nama_tabel, waktu_kejadian);
CREATE INDEX idx_notifikasi_user ON notifikasi (id_akun_penerima, is_dibaca, waktu_kirim);

-- =============================================================================
-- DATA DUMMY PRODUKSI (TERVERIFIKASI 100% ATURAN BISNIS SIGRA)
-- =============================================================================

-- Tabel: bencana (6 baris)
INSERT INTO bencana VALUES ('BNC-01', 'Banjir Bandang DAS Mahakam', 'Banjir', 'Kota Samarinda & Kutai Kartanegara, Kalimantan Timur', '2026-11-28', 'tanggap darurat');
INSERT INTO bencana VALUES ('BNC-02', 'Karhutla Lahan Gambut Sebangau', 'Karhutla', 'Kota Palangka Raya & Pulang Pisau, Kalimantan Tengah', '2026-12-05', 'tanggap darurat');
INSERT INTO bencana VALUES ('BNC-03', 'Banjir Luapan Sungai Barito', 'Banjir', 'Kab. Banjar & Kota Banjarmasin, Kalimantan Selatan', '2026-12-09', 'aktif');
INSERT INTO bencana VALUES ('BNC-04', 'Banjir & Longsor Hulu Kapuas', 'Longsor', 'Kab. Sintang & Kapuas Hulu, Kalimantan Barat', '2026-12-11', 'aktif');
INSERT INTO bencana VALUES ('BNC-05', 'Banjir Bandang Sungai Kayan', 'Banjir', 'Kab. Bulungan & Malinau, Kalimantan Utara', '2026-11-18', 'pemulihan');
INSERT INTO bencana VALUES ('BNC-06', 'Banjir Pesisir Ketapang', 'Banjir', 'Kab. Ketapang, Kalimantan Barat', '2026-10-10', 'selesai');

-- Tabel: gudang (6 baris)
INSERT INTO gudang VALUES ('GDG-01', 'Gudang Induk BPBD Kalimantan Timur', 'Jl. Soekarno-Hatta KM 13, Balikpapan Utara, Kaltim', -1.1682, 116.8664, 25000, 1);
INSERT INTO gudang VALUES ('GDG-02', 'Gudang Logistik Wilayah Samarinda', 'Jl. MT Haryono No. 48, Samarinda Ulu, Kaltim', -0.4948, 117.1436, 12000, 1);
INSERT INTO gudang VALUES ('GDG-03', 'Gudang Logistik Wilayah Palangka Raya', 'Jl. Tjilik Riwut KM 6, Palangka Raya, Kalteng', -2.1895, 113.8824, 12000, 1);
INSERT INTO gudang VALUES ('GDG-04', 'Gudang Logistik Wilayah Banjarmasin', 'Jl. A. Yani KM 11, Kab. Banjar, Kalsel', -3.3812, 114.6645, 10000, 1);
INSERT INTO gudang VALUES ('GDG-05', 'Gudang Logistik Wilayah Pontianak', 'Jl. Ahmad Yani II, Kubu Raya, Pontianak, Kalbar', -0.0621, 109.3782, 10000, 1);
INSERT INTO gudang VALUES ('GDG-06', 'Gudang Lama Ketapang (Nonaktif)', 'Jl. DI Panjaitan No. 21, Ketapang, Kalbar', -1.8331, 109.9722, 5000, 0);

-- Tabel: posko (14 baris)
INSERT INTO posko VALUES ('PSK-01', 'BNC-01', 'Posko GOR Segiri Samarinda', 'Jl. Kesuma Bangsa, Samarinda Kota, Kaltim', -0.4912, 117.1492, 500, 1);
INSERT INTO posko VALUES ('PSK-02', 'BNC-01', 'Posko Samarinda Seberang', 'Jl. Bung Tomo No. 14, Samarinda Seberang, Kaltim', -0.5174, 117.1451, 300, 1);
INSERT INTO posko VALUES ('PSK-03', 'BNC-01', 'Posko Stadion Aji Imbut Tenggarong', 'Tenggarong Seberang, Kutai Kartanegara, Kaltim', -0.4315, 116.9882, 350, 1);
INSERT INTO posko VALUES ('PSK-04', 'BNC-02', 'Posko GOR Sabaru Sebangau', 'Kec. Sebangau, Palangka Raya, Kalteng', -2.2681, 113.9214, 450, 1);
INSERT INTO posko VALUES ('PSK-05', 'BNC-02', 'Posko Balai Desa Kalampangan', 'Kel. Kalampangan, Palangka Raya, Kalteng', -2.2845, 114.0125, 300, 1);
INSERT INTO posko VALUES ('PSK-06', 'BNC-02', 'Posko Kantor Camat Jabiren Raya', 'Kec. Jabiren Raya, Pulang Pisau, Kalteng', -2.5112, 114.1782, 350, 1);
INSERT INTO posko VALUES ('PSK-07', 'BNC-03', 'Posko Stadion Demang Lehman Martapura', 'Kec. Martapura, Kab. Banjar, Kalsel', -3.4114, 114.8462, 400, 1);
INSERT INTO posko VALUES ('PSK-08', 'BNC-03', 'Posko Balai Kota Banjarmasin', 'Jl. RE Martadinata, Banjarmasin Tengah, Kalsel', -3.3248, 114.5912, 250, 1);
INSERT INTO posko VALUES ('PSK-09', 'BNC-04', 'Posko Balai Adat Sintang', 'Jl. Lintas Melawi, Sintang, Kalbar', 0.0721, 111.4982, 350, 1);
INSERT INTO posko VALUES ('PSK-10', 'BNC-04', 'Posko GOR Uncak Kapuas Putussibau', 'Putussibau Utara, Kapuas Hulu, Kalbar', 0.8584, 112.9278, 400, 1);
INSERT INTO posko VALUES ('PSK-11', 'BNC-05', 'Posko Tanjung Selor Bulungan', 'Tanjung Selor, Kab. Bulungan, Kaltara', 2.8375, 117.3652, 350, 1);
INSERT INTO posko VALUES ('PSK-12', 'BNC-05', 'Posko Balai Adat Malinau', 'Kec. Malinau Kota, Kab. Malinau, Kaltara', 3.5842, 116.6258, 250, 1);
INSERT INTO posko VALUES ('PSK-13', 'BNC-06', 'Posko GOR Delta Pawan (Nonaktif)', 'Delta Pawan, Kab. Ketapang, Kalbar', -1.8421, 109.9812, 300, 0);
INSERT INTO posko VALUES ('PSK-14', 'BNC-06', 'Posko Balai Desa Benua Kayong (Nonaktif)', 'Benua Kayong, Kab. Ketapang, Kalbar', -1.8694, 109.9548, 200, 0);

-- Tabel: akun (30 baris)
INSERT INTO akun VALUES ('USR-01', 'Budi Santoso', 'budi.admin@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08112000001', 'admin', NULL, NULL, 1);
INSERT INTO akun VALUES ('USR-02', 'Dr. Kartika Wulandari', 'kartika.admin@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08112000002', 'admin', NULL, NULL, 1);
INSERT INTO akun VALUES ('USR-03', 'Rizal Firmansyah', 'rizal.admin@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08112000003', 'admin', NULL, NULL, 1);
INSERT INTO akun VALUES ('USR-04', 'Siti Rahma', 'gudang@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08122000004', 'petugas_gudang', 'GDG-01', NULL, 1);
INSERT INTO akun VALUES ('USR-05', 'Dedi Kurniawan', 'dedi.gdg02@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08122000005', 'petugas_gudang', 'GDG-02', NULL, 1);
INSERT INTO akun VALUES ('USR-06', 'Hendro Saputra', 'hendro.gdg03@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08122000006', 'petugas_gudang', 'GDG-03', NULL, 1);
INSERT INTO akun VALUES ('USR-07', 'Asep Hidayat', 'asep.gdg04@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08122000007', 'petugas_gudang', 'GDG-04', NULL, 1);
INSERT INTO akun VALUES ('USR-08', 'Wawan Setiawan', 'wawan.gdg05@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08122000008', 'petugas_gudang', 'GDG-05', NULL, 1);
INSERT INTO akun VALUES ('USR-09', 'Yanto Wijaya', 'yanto.gdg06@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08122000009', 'petugas_gudang', 'GDG-06', NULL, 0);
INSERT INTO akun VALUES ('USR-10', 'Rina Marlina', 'posko@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08132000010', 'petugas_posko', NULL, 'PSK-01', 1);
INSERT INTO akun VALUES ('USR-11', 'Agus Pratama', 'agus.psk02@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08132000011', 'petugas_posko', NULL, 'PSK-02', 1);
INSERT INTO akun VALUES ('USR-12', 'Taufik Ismail', 'taufik.psk03@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08132000012', 'petugas_posko', NULL, 'PSK-03', 1);
INSERT INTO akun VALUES ('USR-13', 'Fajar Nugroho', 'fajar.psk04@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08132000013', 'petugas_posko', NULL, 'PSK-04', 1);
INSERT INTO akun VALUES ('USR-14', 'Maya Sari', 'maya.psk05@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08132000014', 'petugas_posko', NULL, 'PSK-05', 1);
INSERT INTO akun VALUES ('USR-15', 'Irfan Hakim', 'irfan.psk06@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08132000015', 'petugas_posko', NULL, 'PSK-06', 1);
INSERT INTO akun VALUES ('USR-16', 'Nuning Rohayati', 'nuning.psk07@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08132000016', 'petugas_posko', NULL, 'PSK-07', 1);
INSERT INTO akun VALUES ('USR-17', 'Eko Prasetyo', 'eko.psk08@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08132000017', 'petugas_posko', NULL, 'PSK-08', 1);
INSERT INTO akun VALUES ('USR-18', 'Sandi Permana', 'sandi.psk09@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08132000018', 'petugas_posko', NULL, 'PSK-09', 1);
INSERT INTO akun VALUES ('USR-19', 'Dewi Anggraeni', 'dewi.psk10@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08132000019', 'petugas_posko', NULL, 'PSK-10', 1);
INSERT INTO akun VALUES ('USR-20', 'Dimas Prakoso', 'dimas.psk11@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08132000020', 'petugas_posko', NULL, 'PSK-11', 1);
INSERT INTO akun VALUES ('USR-21', 'Yulianti Putri', 'yuli.psk12@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08132000021', 'petugas_posko', NULL, 'PSK-12', 1);
INSERT INTO akun VALUES ('USR-22', 'Ratna Dewi', 'ratna.psk13@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08132000022', 'petugas_posko', NULL, 'PSK-13', 0);
INSERT INTO akun VALUES ('USR-23', 'Bambang Hermawan', 'bambang.psk14@sigra.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08132000023', 'petugas_posko', NULL, 'PSK-14', 0);
INSERT INTO akun VALUES ('USR-24', 'Hendra Wijaya', 'hendra.w@mail.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08152000024', 'warga_donatur', NULL, NULL, 1);
INSERT INTO akun VALUES ('USR-25', 'Nadia Putri', 'nadia.p@mail.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08152000025', 'warga_donatur', NULL, NULL, 1);
INSERT INTO akun VALUES ('USR-26', 'Komunitas Peduli Kalimantan', 'peduli@komunitas.org', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08572000026', 'warga_donatur', NULL, NULL, 1);
INSERT INTO akun VALUES ('USR-27', 'Reza Mahendra', 'reza.m@mail.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08212000027', 'warga_donatur', NULL, NULL, 1);
INSERT INTO akun VALUES ('USR-28', 'Lilis Suryani', 'lilis.s@mail.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08132000028', 'warga_donatur', NULL, NULL, 1);
INSERT INTO akun VALUES ('USR-29', 'Yayasan Tanggap Nusantara', 'donasi@tanggapnusantara.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08182000029', 'warga_donatur', NULL, NULL, 1);
INSERT INTO akun VALUES ('USR-30', 'Galih Ramadhan', 'galih.r@mail.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '08522000030', 'warga_donatur', NULL, NULL, 1);

-- Tabel: kategori_komoditas (5 baris)
INSERT INTO kategori_komoditas VALUES ('KAT-01', 'pangan');
INSERT INTO kategori_komoditas VALUES ('KAT-02', 'air minum');
INSERT INTO kategori_komoditas VALUES ('KAT-03', 'sandang');
INSERT INTO kategori_komoditas VALUES ('KAT-04', 'kebersihan');
INSERT INTO kategori_komoditas VALUES ('KAT-05', 'obat dasar');

-- Tabel: satuan (9 baris)
INSERT INTO satuan VALUES ('SAT-01', 'kg');
INSERT INTO satuan VALUES ('SAT-02', 'liter');
INSERT INTO satuan VALUES ('SAT-03', 'pcs');
INSERT INTO satuan VALUES ('SAT-04', 'paket');
INSERT INTO satuan VALUES ('SAT-05', 'strip');
INSERT INTO satuan VALUES ('SAT-06', 'dus');
INSERT INTO satuan VALUES ('SAT-07', 'lembar');
INSERT INTO satuan VALUES ('SAT-08', 'pak');
INSERT INTO satuan VALUES ('SAT-09', 'kotak');

-- Tabel: komoditas (15 baris)
INSERT INTO komoditas VALUES ('KMD-01', 'KAT-01', 'SAT-01', 'Beras Medium', 1, 500);
INSERT INTO komoditas VALUES ('KMD-02', 'KAT-01', 'SAT-06', 'Mie Instan', 1, 100);
INSERT INTO komoditas VALUES ('KMD-03', 'KAT-01', 'SAT-06', 'Susu Formula Bayi', 1, 50);
INSERT INTO komoditas VALUES ('KMD-04', 'KAT-02', 'SAT-02', 'Air Mineral Kemasan', 1, 600);
INSERT INTO komoditas VALUES ('KMD-05', 'KAT-02', 'SAT-02', 'Air Bersih Galon', 1, 300);
INSERT INTO komoditas VALUES ('KMD-06', 'KAT-02', 'SAT-04', 'Tablet Penjernih Air', 1, 40);
INSERT INTO komoditas VALUES ('KMD-07', 'KAT-03', 'SAT-03', 'Selimut Tebal', 0, 80);
INSERT INTO komoditas VALUES ('KMD-08', 'KAT-03', 'SAT-07', 'Terpal Tenda 4x6m', 0, 30);
INSERT INTO komoditas VALUES ('KMD-09', 'KAT-03', 'SAT-04', 'Paket Pakaian Layak Dewasa & Anak', 0, 60);
INSERT INTO komoditas VALUES ('KMD-10', 'KAT-04', 'SAT-04', 'Paket Kebersihan Keluarga', 1, 80);
INSERT INTO komoditas VALUES ('KMD-11', 'KAT-04', 'SAT-08', 'Popok Bayi', 0, 50);
INSERT INTO komoditas VALUES ('KMD-12', 'KAT-04', 'SAT-08', 'Pembalut Wanita', 0, 50);
INSERT INTO komoditas VALUES ('KMD-13', 'KAT-05', 'SAT-05', 'Paracetamol 500mg', 1, 120);
INSERT INTO komoditas VALUES ('KMD-14', 'KAT-05', 'SAT-09', 'Oralit & Antiseptik Kit', 1, 50);
INSERT INTO komoditas VALUES ('KMD-15', 'KAT-05', 'SAT-09', 'P3K & Vitamin Anak', 1, 40);

-- Tabel: pengaturan_sistem (11 baris)
INSERT INTO pengaturan_sistem VALUES ('ambang_hampir_kedaluwarsa_hari', '30', 'Batas sisa masa simpan (hari) untuk status hampir kedaluwarsa', 'USR-01', '2026-11-01 08:00:00');
INSERT INTO pengaturan_sistem VALUES ('batas_persetujuan_permintaan_jam', '24', 'Batas waktu (jam) permintaan posko ditandai tertunda', 'USR-01', '2026-11-01 08:00:00');
INSERT INTO pengaturan_sistem VALUES ('batas_konfirmasi_distribusi_jam', '48', 'Batas waktu (jam) distribusi ditandai belum dikonfirmasi', 'USR-01', '2026-11-01 08:00:00');
INSERT INTO pengaturan_sistem VALUES ('batas_pembaruan_pengungsi_jam', '24', 'Batas waktu (jam) data pengungsi ditandai belum diperbarui', 'USR-01', '2026-11-01 08:00:00');
INSERT INTO pengaturan_sistem VALUES ('batas_laporan_warga_per_hari', '5', 'Maksimal jumlah laporan warga per akun per hari', 'USR-01', '2026-11-01 08:00:00');
INSERT INTO pengaturan_sistem VALUES ('bobot_prioritas_kekurangan', '0.40', 'Bobot faktor kekurangan pemenuhan pada skor prioritas', 'USR-01', '2026-11-01 08:00:00');
INSERT INTO pengaturan_sistem VALUES ('bobot_prioritas_pengungsi', '0.25', 'Bobot faktor jumlah pengungsi relatif pada skor prioritas', 'USR-01', '2026-11-01 08:00:00');
INSERT INTO pengaturan_sistem VALUES ('bobot_prioritas_rentan', '0.20', 'Bobot faktor proporsi kelompok rentan (bayi+lansia)', 'USR-01', '2026-11-01 08:00:00');
INSERT INTO pengaturan_sistem VALUES ('bobot_prioritas_menunggu', '0.15', 'Bobot faktor lama menunggu persetujuan permintaan', 'USR-01', '2026-11-01 08:00:00');
INSERT INTO pengaturan_sistem VALUES ('ambang_peta_posko_aman_persen', '80', 'Minimum persentase pemenuhan posko berstatus aman', 'USR-01', '2026-11-01 08:00:00');
INSERT INTO pengaturan_sistem VALUES ('ambang_peta_posko_menipis_persen', '40', 'Minimum persentase pemenuhan posko berstatus menipis (dibawahnya kritis)', 'USR-01', '2026-11-01 08:00:00');

-- Tabel: donasi (28 baris)
INSERT INTO donasi VALUES ('DON-2026-001', 'USR-24', 'BNC-01', 'KMD-01', 'PSK-01', 'PSK-01', 'USR-01', '2026-11-30 09:00:00', 0, 200, '2027-06-30', '2026-12-01', 'diterima posko', '2026-11-30 13:00:00', NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-002', 'USR-26', 'BNC-01', 'KMD-02', 'PSK-01', 'PSK-02', 'USR-01', '2026-12-01 10:00:00', 0, 100, '2027-01-04', '2026-12-02', 'diterima posko', '2026-12-01 12:30:00', 'Disetujui khusus: sisa simpan 33 hari, langsung dialokasikan ke Samarinda', 'Dialihkan dari PSK-01 ke PSK-02 karena skor prioritas kritis');
INSERT INTO donasi VALUES ('DON-2026-003', 'USR-29', 'BNC-02', 'KMD-01', 'PSK-04', 'PSK-04', 'USR-02', '2026-12-06 08:30:00', 0, 300, '2027-08-15', '2026-12-07', 'diterima posko', '2026-12-06 10:15:00', NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-004', 'USR-25', 'BNC-01', 'KMD-11', 'PSK-01', 'PSK-01', 'USR-01', '2026-12-03 11:00:00', 1, 60, NULL, '2026-12-04', 'diterima posko', '2026-12-03 14:00:00', NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-005', 'USR-26', 'BNC-06', 'KMD-01', 'PSK-13', 'PSK-13', 'USR-01', '2026-10-12 09:00:00', 0, 250, '2027-05-01', '2026-10-13', 'diterima posko', '2026-10-12 11:00:00', NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-006', 'USR-25', 'BNC-01', 'KMD-07', NULL, 'PSK-02', 'USR-01', '2026-12-02 09:20:00', 1, 150, NULL, '2026-12-04', 'didistribusikan', '2026-12-02 13:10:00', NULL, 'Preferensi umum dialokasikan ke PSK-02');
INSERT INTO donasi VALUES ('DON-2026-007', 'USR-28', 'BNC-01', 'KMD-03', 'PSK-02', 'PSK-02', 'USR-01', '2026-12-04 10:15:00', 0, 80, '2027-01-08', '2026-12-05', 'didistribusikan', '2026-12-04 13:00:00', NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-008', 'USR-29', 'BNC-02', 'KMD-08', 'PSK-05', 'PSK-05', 'USR-02', '2026-12-07 14:00:00', 0, 60, NULL, '2026-12-08', 'didistribusikan', '2026-12-07 16:00:00', NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-009', 'USR-26', 'BNC-03', 'KMD-04', 'PSK-07', 'PSK-07', 'USR-02', '2026-12-09 13:00:00', 0, 500, '2027-09-01', '2026-12-10', 'didistribusikan', '2026-12-09 15:30:00', NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-010', 'USR-30', 'BNC-04', 'KMD-07', 'PSK-09', 'PSK-10', 'USR-03', '2026-12-11 10:00:00', 0, 100, NULL, '2026-12-12', 'didistribusikan', '2026-12-11 12:00:00', NULL, 'Dialihkan sebagian ke PSK-10 karena jumlah pengungsi lebih besar');
INSERT INTO donasi VALUES ('DON-2026-011', 'USR-27', 'BNC-05', 'KMD-10', 'PSK-11', 'PSK-11', 'USR-01', '2026-12-08 09:00:00', 0, 120, '2027-10-20', '2026-12-10', 'didistribusikan', '2026-12-08 11:30:00', NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-012', 'USR-29', 'BNC-02', 'KMD-14', NULL, 'PSK-06', 'USR-02', '2026-12-08 15:00:00', 0, 70, '2027-11-30', '2026-12-09', 'didistribusikan', '2026-12-08 17:00:00', NULL, 'Dialokasikan ke PSK-06 sesuai permintaan aktif');
INSERT INTO donasi VALUES ('DON-2026-013', 'USR-27', 'BNC-02', 'KMD-04', NULL, NULL, 'USR-01', '2026-12-09 10:30:00', 0, 350, '2027-08-25', '2026-12-11', 'masuk gudang', '2026-12-09 14:00:00', NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-014', 'USR-28', 'BNC-01', 'KMD-12', 'PSK-03', NULL, 'USR-01', '2026-12-10 08:45:00', 1, 80, NULL, '2026-12-11', 'masuk gudang', '2026-12-10 11:00:00', NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-015', 'USR-30', 'BNC-03', 'KMD-09', 'PSK-08', NULL, 'USR-03', '2026-12-10 14:20:00', 0, 90, NULL, '2026-12-12', 'masuk gudang', '2026-12-10 16:30:00', NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-016', 'USR-26', 'BNC-04', 'KMD-15', 'PSK-09', NULL, 'USR-02', '2026-12-11 15:00:00', 0, 60, '2027-12-15', '2026-12-13', 'masuk gudang', '2026-12-11 17:30:00', NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-017', 'USR-24', 'BNC-05', 'KMD-06', 'PSK-12', NULL, 'USR-01', '2026-12-11 09:10:00', 0, 55, '2028-01-10', '2026-12-13', 'masuk gudang', '2026-12-11 11:45:00', NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-018', 'USR-29', 'BNC-01', 'KMD-05', NULL, NULL, 'USR-01', '2026-12-12 08:00:00', 0, 240, '2027-07-01', '2026-12-14', 'masuk gudang', '2026-12-12 10:30:00', NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-019', 'USR-28', 'BNC-02', 'KMD-07', 'PSK-04', NULL, 'USR-02', '2026-12-13 15:00:00', 1, 75, NULL, '2026-12-17', 'diverifikasi', '2026-12-14 09:00:00', NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-020', 'USR-26', 'BNC-03', 'KMD-01', 'PSK-07', NULL, 'USR-03', '2026-12-14 10:00:00', 0, 400, '2027-10-01', '2026-12-18', 'diverifikasi', '2026-12-14 14:15:00', NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-021', 'USR-29', 'BNC-04', 'KMD-04', NULL, NULL, 'USR-01', '2026-12-14 16:00:00', 0, 500, '2027-11-20', '2026-12-18', 'diverifikasi', '2026-12-15 08:30:00', NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-022', 'USR-24', 'BNC-01', 'KMD-04', NULL, NULL, NULL, '2026-12-15 10:20:00', 0, 300, '2027-09-30', '2026-12-19', 'diajukan', NULL, NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-023', 'USR-27', 'BNC-05', 'KMD-02', 'PSK-11', NULL, NULL, '2026-12-16 08:45:00', 0, 80, '2027-08-01', '2026-12-20', 'diajukan', NULL, NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-024', 'USR-30', 'BNC-03', 'KMD-11', 'PSK-08', NULL, NULL, '2026-12-16 11:30:00', 1, 70, NULL, '2026-12-19', 'diajukan', NULL, NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-025', 'USR-24', 'BNC-01', 'KMD-13', 'PSK-02', NULL, 'USR-01', '2026-12-04 11:00:00', 0, 60, '2026-12-22', '2026-12-05', 'ditolak', '2026-12-04 15:00:00', 'Sisa masa simpan obat hanya 18 hari (di bawah ambang 30 hari)', NULL);
INSERT INTO donasi VALUES ('DON-2026-026', 'USR-28', 'BNC-02', 'KMD-03', 'PSK-05', NULL, 'USR-02', '2026-12-13 13:00:00', 0, 40, '2026-12-28', '2026-12-14', 'ditolak', '2026-12-13 16:30:00', 'Sisa masa simpan susu bayi hanya 15 hari, berisiko bagi pengungsi bayi', NULL);
INSERT INTO donasi VALUES ('DON-2026-027', 'USR-27', 'BNC-02', 'KMD-01', 'PSK-04', NULL, NULL, '2026-12-10 09:00:00', 0, 100, '2027-10-01', '2026-12-12', 'dibatalkan', NULL, NULL, NULL);
INSERT INTO donasi VALUES ('DON-2026-028', 'USR-30', 'BNC-04', 'KMD-08', 'PSK-10', NULL, NULL, '2026-12-13 08:15:00', 0, 30, NULL, '2026-12-15', 'dibatalkan', NULL, NULL, NULL);

-- Tabel: batch_stok (55 baris)
INSERT INTO batch_stok VALUES ('BTH-001', 'GDG-01', 'KMD-01', NULL, 'USR-04', 'pengadaan', '2026-11-15', '2027-01-10', 1200, 600, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-002', 'GDG-01', 'KMD-01', NULL, 'USR-04', 'pengadaan', '2026-12-01', '2027-06-30', 1800, 1800, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-003', 'GDG-01', 'KMD-02', NULL, 'USR-04', 'pengadaan', '2026-11-20', '2027-01-05', 200, 192, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-004', 'GDG-01', 'KMD-03', 'DON-2026-007', 'USR-04', 'donasi', '2026-12-05', '2027-01-08', 80, 40, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-005', 'GDG-01', 'KMD-04', NULL, 'USR-04', 'pengadaan', '2026-11-18', '2027-01-06', 700, 676, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-006', 'GDG-01', 'KMD-04', 'DON-2026-013', 'USR-04', 'donasi', '2026-12-11', '2027-08-25', 350, 350, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-007', 'GDG-01', 'KMD-05', 'DON-2026-018', 'USR-04', 'donasi', '2026-12-14', '2027-07-01', 240, 240, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-008', 'GDG-01', 'KMD-06', 'DON-2026-017', 'USR-04', 'donasi', '2026-12-13', '2028-01-10', 55, 55, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-009', 'GDG-01', 'KMD-07', 'DON-2026-006', 'USR-04', 'donasi', '2026-12-04', NULL, 150, 60, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-010', 'GDG-01', 'KMD-07', NULL, 'USR-04', 'pengadaan', '2026-12-08', NULL, 250, 170, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-011', 'GDG-01', 'KMD-08', NULL, 'USR-04', 'pengadaan', '2026-11-10', NULL, 120, 120, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-012', 'GDG-01', 'KMD-09', NULL, 'USR-04', 'pengadaan', '2026-11-22', NULL, 180, 120, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-013', 'GDG-01', 'KMD-10', NULL, 'USR-04', 'pengadaan', '2026-11-25', '2027-11-25', 200, 140, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-014', 'GDG-01', 'KMD-10', 'DON-2026-011', 'USR-04', 'donasi', '2026-12-10', '2027-10-20', 120, 80, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-015', 'GDG-01', 'KMD-13', NULL, 'USR-04', 'pengadaan', '2026-10-01', '2026-12-10', 120, 0, 'kedaluwarsa');
INSERT INTO batch_stok VALUES ('BTH-016', 'GDG-01', 'KMD-13', NULL, 'USR-04', 'pengadaan', '2026-12-02', '2028-02-01', 350, 350, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-017', 'GDG-01', 'KMD-14', NULL, 'USR-04', 'pengadaan', '2026-12-01', '2027-12-01', 150, 147, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-018', 'GDG-01', 'KMD-15', NULL, 'USR-04', 'pengadaan', '2026-11-12', '2027-01-12', 45, 45, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-019', 'GDG-02', 'KMD-01', NULL, 'USR-05', 'pengadaan', '2026-11-28', '2027-01-12', 250, 0, 'habis');
INSERT INTO batch_stok VALUES ('BTH-020', 'GDG-02', 'KMD-01', 'DON-2026-001', 'USR-05', 'donasi', '2026-12-01', '2027-06-30', 200, 0, 'habis');
INSERT INTO batch_stok VALUES ('BTH-021', 'GDG-02', 'KMD-01', NULL, 'USR-05', 'pengadaan', '2026-12-10', '2027-09-01', 450, 300, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-022', 'GDG-02', 'KMD-02', 'DON-2026-002', 'USR-05', 'donasi', '2026-12-02', '2027-01-04', 100, 0, 'habis');
INSERT INTO batch_stok VALUES ('BTH-023', 'GDG-02', 'KMD-02', NULL, 'USR-05', 'pengadaan', '2026-12-05', '2027-07-15', 180, 130, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-024', 'GDG-02', 'KMD-04', NULL, 'USR-05', 'pengadaan', '2026-12-02', '2027-05-01', 1100, 500, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-025', 'GDG-02', 'KMD-05', NULL, 'USR-05', 'pengadaan', '2026-12-03', '2027-04-01', 250, 250, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-026', 'GDG-02', 'KMD-11', 'DON-2026-004', 'USR-05', 'donasi', '2026-12-04', NULL, 60, 0, 'habis');
INSERT INTO batch_stok VALUES ('BTH-027', 'GDG-02', 'KMD-11', NULL, 'USR-05', 'pengadaan', '2026-12-09', NULL, 45, 45, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-028', 'GDG-02', 'KMD-12', 'DON-2026-014', 'USR-05', 'donasi', '2026-12-11', NULL, 80, 80, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-029', 'GDG-02', 'KMD-14', NULL, 'USR-05', 'pengadaan', '2026-10-15', '2026-12-13', 50, 0, 'kedaluwarsa');
INSERT INTO batch_stok VALUES ('BTH-030', 'GDG-02', 'KMD-14', NULL, 'USR-05', 'pengadaan', '2026-12-04', '2027-12-04', 90, 90, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-031', 'GDG-02', 'KMD-01', NULL, 'USR-05', 'pengadaan', '2026-12-14', '2027-01-10', 600, 600, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-032', 'GDG-03', 'KMD-01', 'DON-2026-003', 'USR-06', 'donasi', '2026-12-07', '2027-08-15', 300, 0, 'habis');
INSERT INTO batch_stok VALUES ('BTH-033', 'GDG-03', 'KMD-01', NULL, 'USR-06', 'pengadaan', '2026-12-06', '2027-09-10', 900, 700, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-034', 'GDG-03', 'KMD-04', NULL, 'USR-06', 'pengadaan', '2026-12-06', '2027-06-06', 950, 488, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-035', 'GDG-03', 'KMD-07', NULL, 'USR-06', 'pengadaan', '2026-12-05', NULL, 140, 80, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-036', 'GDG-03', 'KMD-08', 'DON-2026-008', 'USR-06', 'donasi', '2026-12-08', NULL, 60, 30, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-037', 'GDG-03', 'KMD-13', NULL, 'USR-06', 'pengadaan', '2026-12-07', '2028-01-15', 220, 220, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-038', 'GDG-03', 'KMD-14', 'DON-2026-012', 'USR-06', 'donasi', '2026-12-09', '2027-11-30', 70, 30, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-039', 'GDG-03', 'KMD-02', NULL, 'USR-06', 'pengadaan', '2026-12-06', '2027-01-11', 85, 35, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-040', 'GDG-04', 'KMD-01', NULL, 'USR-07', 'pengadaan', '2026-12-09', '2027-09-20', 1000, 585, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-041', 'GDG-04', 'KMD-04', 'DON-2026-009', 'USR-07', 'donasi', '2026-12-10', '2027-09-01', 500, 350, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-042', 'GDG-04', 'KMD-04', NULL, 'USR-07', 'pengadaan', '2026-12-09', '2027-07-01', 600, 350, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-043', 'GDG-04', 'KMD-06', NULL, 'USR-07', 'pengadaan', '2026-12-10', '2027-12-10', 70, 40, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-044', 'GDG-04', 'KMD-09', 'DON-2026-015', 'USR-07', 'donasi', '2026-12-12', NULL, 90, 90, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-045', 'GDG-04', 'KMD-10', NULL, 'USR-07', 'pengadaan', '2026-12-09', '2027-01-14', 65, 15, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-046', 'GDG-04', 'KMD-13', NULL, 'USR-07', 'pengadaan', '2026-10-05', '2026-12-12', 40, 0, 'kedaluwarsa');
INSERT INTO batch_stok VALUES ('BTH-047', 'GDG-05', 'KMD-01', NULL, 'USR-08', 'pengadaan', '2026-12-11', '2027-10-15', 800, 500, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-048', 'GDG-05', 'KMD-02', NULL, 'USR-08', 'pengadaan', '2026-12-11', '2027-08-01', 150, 145, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-049', 'GDG-05', 'KMD-07', 'DON-2026-010', 'USR-08', 'donasi', '2026-12-12', NULL, 100, 20, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-050', 'GDG-05', 'KMD-08', NULL, 'USR-08', 'pengadaan', '2026-12-11', NULL, 45, 20, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-051', 'GDG-05', 'KMD-15', 'DON-2026-016', 'USR-08', 'donasi', '2026-12-13', '2027-12-15', 60, 60, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-052', 'GDG-05', 'KMD-04', NULL, 'USR-08', 'pengadaan', '2026-12-11', '2027-06-30', 500, 500, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-053', 'GDG-05', 'KMD-07', NULL, 'USR-08', 'pengadaan', '2026-12-14', NULL, 80, 80, 'tersedia');
INSERT INTO batch_stok VALUES ('BTH-054', 'GDG-06', 'KMD-01', 'DON-2026-005', 'USR-09', 'donasi', '2026-10-13', '2027-05-01', 250, 0, 'habis');
INSERT INTO batch_stok VALUES ('BTH-055', 'GDG-06', 'KMD-04', NULL, 'USR-09', 'pengadaan', '2026-10-12', '2027-04-01', 400, 0, 'habis');

-- Tabel: penyesuaian_stok (10 baris)
INSERT INTO penyesuaian_stok VALUES ('ADJ-001', 'BTH-015', 'USR-04', 'disposal', '2026-12-11 09:00:00', 120, 'Obat Paracetamol melewati tanggal kedaluwarsa (10 Des 2026)');
INSERT INTO penyesuaian_stok VALUES ('ADJ-002', 'BTH-005', 'USR-04', 'koreksi', '2026-12-09 14:00:00', 24, '2 dus kemasan air mineral pecah tertindih palet forklift');
INSERT INTO penyesuaian_stok VALUES ('ADJ-003', 'BTH-029', 'USR-05', 'disposal', '2026-12-14 10:00:00', 50, 'Oralit & Antiseptik Kit melewati tanggal kedaluwarsa (13 Des 2026)');
INSERT INTO penyesuaian_stok VALUES ('ADJ-004', 'BTH-023', 'USR-05', 'disposal', '2026-12-12 15:00:00', 10, '10 dus mie instan rusak basah akibat rembesan atap gudang');
INSERT INTO penyesuaian_stok VALUES ('ADJ-005', 'BTH-034', 'USR-06', 'koreksi', '2026-12-11 11:00:00', 12, '1 dus air mineral bocor saat pengecekan berkala');
INSERT INTO penyesuaian_stok VALUES ('ADJ-006', 'BTH-046', 'USR-07', 'disposal', '2026-12-13 09:30:00', 40, 'Paracetamol melewati masa kedaluwarsa (12 Des 2026)');
INSERT INTO penyesuaian_stok VALUES ('ADJ-007', 'BTH-040', 'USR-07', 'koreksi', '2026-12-13 16:00:00', 15, 'Susut kemasan karung beras sobek saat bongkar muat');
INSERT INTO penyesuaian_stok VALUES ('ADJ-008', 'BTH-048', 'USR-08', 'disposal', '2026-12-14 11:00:00', 5, '5 dus mie instan remuk tidak layak konsumsi');
INSERT INTO penyesuaian_stok VALUES ('ADJ-009', 'BTH-003', 'USR-04', 'disposal', '2026-12-10 15:30:00', 8, '8 dus mie instan kemasan rusak saat penerimaan gudang');
INSERT INTO penyesuaian_stok VALUES ('ADJ-010', 'BTH-017', 'USR-04', 'koreksi', '2026-12-12 10:00:00', 3, 'Selisih stock opname rutin 3 kotak rusak kemasan');

-- Tabel: permintaan_posko (33 baris)
INSERT INTO permintaan_posko VALUES ('REQ-001', 'PSK-01', 'USR-10', 'KMD-01', 'USR-01', '2026-12-01 09:00:00', 450, 'dipenuhi', '2026-12-01 10:15:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-002', 'PSK-01', 'USR-10', 'KMD-04', 'USR-01', '2026-12-03 08:30:00', 600, 'dipenuhi', '2026-12-03 09:45:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-003', 'PSK-01', 'USR-10', 'KMD-11', 'USR-01', '2026-12-05 09:00:00', 60, 'dipenuhi', '2026-12-05 10:10:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-004', 'PSK-01', 'USR-10', 'KMD-14', 'USR-01', '2026-12-15 16:30:00', 40, 'disetujui', '2026-12-16 08:15:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-005', 'PSK-02', 'USR-11', 'KMD-07', 'USR-01', '2026-12-05 11:00:00', 120, 'dipenuhi sebagian', '2026-12-05 13:00:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-006', 'PSK-02', 'USR-11', 'KMD-02', 'USR-01', '2026-12-06 10:00:00', 140, 'dipenuhi', '2026-12-06 11:30:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-007', 'PSK-02', 'USR-11', 'KMD-03', 'USR-01', '2026-12-07 08:45:00', 40, 'dipenuhi', '2026-12-07 09:30:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-008', 'PSK-02', 'USR-11', 'KMD-10', 'USR-01', '2026-12-13 09:00:00', 500, 'ditolak', '2026-12-13 11:20:00', 'Jumlah 500 paket melebihi kebutuhan wajar pengungsi di posko (160 jiwa)');
INSERT INTO permintaan_posko VALUES ('REQ-009', 'PSK-03', 'USR-12', 'KMD-01', 'USR-01', '2026-12-11 09:00:00', 300, 'dipenuhi sebagian', '2026-12-11 10:30:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-010', 'PSK-03', 'USR-12', 'KMD-05', NULL, '2026-12-14 09:30:00', 150, 'diajukan', NULL, NULL);
INSERT INTO permintaan_posko VALUES ('REQ-011', 'PSK-04', 'USR-13', 'KMD-01', 'USR-02', '2026-12-07 09:15:00', 500, 'dipenuhi', '2026-12-07 10:00:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-012', 'PSK-04', 'USR-13', 'KMD-04', 'USR-02', '2026-12-08 14:00:00', 450, 'dipenuhi', '2026-12-08 15:20:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-013', 'PSK-04', 'USR-13', 'KMD-13', NULL, '2026-12-14 08:00:00', 100, 'diajukan', NULL, NULL);
INSERT INTO permintaan_posko VALUES ('REQ-014', 'PSK-05', 'USR-14', 'KMD-07', 'USR-02', '2026-12-08 10:00:00', 60, 'dipenuhi', '2026-12-08 11:00:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-015', 'PSK-05', 'USR-14', 'KMD-08', 'USR-02', '2026-12-12 10:00:00', 30, 'disetujui', '2026-12-12 11:30:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-016', 'PSK-06', 'USR-15', 'KMD-14', 'USR-02', '2026-12-10 08:30:00', 40, 'dipenuhi', '2026-12-10 09:45:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-017', 'PSK-06', 'USR-15', 'KMD-02', 'USR-02', '2026-12-13 09:00:00', 80, 'dipenuhi sebagian', '2026-12-13 10:30:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-018', 'PSK-06', 'USR-15', 'KMD-01', 'USR-02', '2026-12-15 10:00:00', 250, 'disetujui', '2026-12-15 13:00:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-019', 'PSK-07', 'USR-16', 'KMD-01', 'USR-03', '2026-12-10 08:00:00', 400, 'dipenuhi', '2026-12-10 09:30:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-020', 'PSK-07', 'USR-16', 'KMD-04', 'USR-03', '2026-12-11 08:00:00', 500, 'dipenuhi sebagian', '2026-12-11 09:15:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-021', 'PSK-07', 'USR-16', 'KMD-06', 'USR-03', '2026-12-12 10:00:00', 30, 'dipenuhi', '2026-12-12 11:00:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-022', 'PSK-08', 'USR-17', 'KMD-10', 'USR-03', '2026-12-13 11:00:00', 50, 'disetujui', '2026-12-13 13:00:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-023', 'PSK-08', 'USR-17', 'KMD-09', NULL, '2026-12-16 09:00:00', 60, 'diajukan', NULL, NULL);
INSERT INTO permintaan_posko VALUES ('REQ-024', 'PSK-09', 'USR-18', 'KMD-01', 'USR-03', '2026-12-12 09:00:00', 300, 'dipenuhi', '2026-12-12 10:00:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-025', 'PSK-09', 'USR-18', 'KMD-08', 'USR-03', '2026-12-13 08:30:00', 25, 'dipenuhi', '2026-12-13 09:30:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-026', 'PSK-09', 'USR-18', 'KMD-15', NULL, '2026-12-16 10:00:00', 30, 'diajukan', NULL, NULL);
INSERT INTO permintaan_posko VALUES ('REQ-027', 'PSK-10', 'USR-19', 'KMD-07', 'USR-03', '2026-12-13 10:00:00', 80, 'dipenuhi', '2026-12-13 11:30:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-028', 'PSK-10', 'USR-19', 'KMD-02', 'USR-03', '2026-12-14 09:00:00', 120, 'ditolak', '2026-12-14 13:00:00', 'Stok mie instan di posko masih mencukupi berdasarkan laporan harian');
INSERT INTO permintaan_posko VALUES ('REQ-029', 'PSK-11', 'USR-20', 'KMD-10', 'USR-01', '2026-12-12 14:30:00', 100, 'disetujui', '2026-12-12 16:00:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-030', 'PSK-11', 'USR-20', 'KMD-08', NULL, '2026-12-15 11:00:00', 20, 'dibatalkan', NULL, NULL);
INSERT INTO permintaan_posko VALUES ('REQ-031', 'PSK-12', 'USR-21', 'KMD-09', 'USR-01', '2026-12-13 09:30:00', 60, 'dipenuhi', '2026-12-13 11:00:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-032', 'PSK-13', 'USR-22', 'KMD-01', 'USR-01', '2026-10-14 08:00:00', 250, 'dipenuhi', '2026-10-14 09:00:00', NULL);
INSERT INTO permintaan_posko VALUES ('REQ-033', 'PSK-14', 'USR-23', 'KMD-04', 'USR-01', '2026-10-15 08:30:00', 400, 'dipenuhi', '2026-10-15 09:30:00', NULL);

-- Tabel: penetapan_prioritas (12 baris)
INSERT INTO penetapan_prioritas VALUES ('PRI-01', 'BNC-01', 'PSK-02', 'USR-01', '2026-12-15 08:00:00', 1, 0, NULL);
INSERT INTO penetapan_prioritas VALUES ('PRI-02', 'BNC-01', 'PSK-03', 'USR-01', '2026-12-15 08:00:00', 2, 0, NULL);
INSERT INTO penetapan_prioritas VALUES ('PRI-03', 'BNC-01', 'PSK-01', 'USR-01', '2026-12-15 08:00:00', 3, 0, NULL);
INSERT INTO penetapan_prioritas VALUES ('PRI-04', 'BNC-02', 'PSK-04', 'USR-02', '2026-12-15 09:00:00', 1, 1, 'Akses jalan Desa Sebangau rawan longsor susulan sehingga didahulukan dari sistem');
INSERT INTO penetapan_prioritas VALUES ('PRI-05', 'BNC-02', 'PSK-06', 'USR-02', '2026-12-15 09:00:00', 2, 0, NULL);
INSERT INTO penetapan_prioritas VALUES ('PRI-06', 'BNC-02', 'PSK-05', 'USR-02', '2026-12-15 09:00:00', 3, 0, NULL);
INSERT INTO penetapan_prioritas VALUES ('PRI-07', 'BNC-03', 'PSK-08', 'USR-03', '2026-12-15 10:00:00', 1, 0, NULL);
INSERT INTO penetapan_prioritas VALUES ('PRI-08', 'BNC-03', 'PSK-07', 'USR-03', '2026-12-15 10:00:00', 2, 0, NULL);
INSERT INTO penetapan_prioritas VALUES ('PRI-09', 'BNC-04', 'PSK-09', 'USR-03', '2026-12-15 11:00:00', 1, 1, 'Proporsi bayi dan lansia di Cilimus meningkat tajam sejak pagi');
INSERT INTO penetapan_prioritas VALUES ('PRI-10', 'BNC-04', 'PSK-10', 'USR-03', '2026-12-15 11:00:00', 2, 0, NULL);
INSERT INTO penetapan_prioritas VALUES ('PRI-11', 'BNC-05', 'PSK-11', 'USR-01', '2026-12-15 12:00:00', 1, 0, NULL);
INSERT INTO penetapan_prioritas VALUES ('PRI-12', 'BNC-05', 'PSK-12', 'USR-01', '2026-12-15 12:00:00', 2, 0, NULL);

-- Tabel: distribusi (26 baris)
INSERT INTO distribusi VALUES ('SJ-2026-0001', 'REQ-001', 'GDG-02', 'PSK-01', NULL, 'USR-05', NULL, 'permintaan_posko', '2026-12-02 08:15:00', 'diterima');
INSERT INTO distribusi VALUES ('SJ-2026-0002', 'REQ-002', 'GDG-02', 'PSK-01', NULL, 'USR-05', NULL, 'permintaan_posko', '2026-12-03 13:00:00', 'diterima');
INSERT INTO distribusi VALUES ('SJ-2026-0003', 'REQ-003', 'GDG-02', 'PSK-01', NULL, 'USR-05', NULL, 'permintaan_posko', '2026-12-05 14:00:00', 'diterima');
INSERT INTO distribusi VALUES ('SJ-2026-0004', 'REQ-005', 'GDG-01', 'PSK-02', NULL, 'USR-04', NULL, 'permintaan_posko', '2026-12-06 09:00:00', 'selisih');
INSERT INTO distribusi VALUES ('SJ-2026-0005', 'REQ-006', 'GDG-02', 'PSK-02', NULL, 'USR-05', NULL, 'permintaan_posko', '2026-12-07 08:00:00', 'diterima');
INSERT INTO distribusi VALUES ('SJ-2026-0006', 'REQ-007', 'GDG-01', 'PSK-02', NULL, 'USR-04', NULL, 'permintaan_posko', '2026-12-07 13:30:00', 'diterima');
INSERT INTO distribusi VALUES ('SJ-2026-0007', 'REQ-009', 'GDG-02', 'PSK-03', NULL, 'USR-05', NULL, 'permintaan_posko', '2026-12-12 08:30:00', 'diterima');
INSERT INTO distribusi VALUES ('SJ-2026-0008', 'REQ-011', 'GDG-03', 'PSK-04', NULL, 'USR-06', NULL, 'permintaan_posko', '2026-12-07 14:00:00', 'selisih');
INSERT INTO distribusi VALUES ('SJ-2026-0009', 'REQ-012', 'GDG-03', 'PSK-04', NULL, 'USR-06', NULL, 'permintaan_posko', '2026-12-09 08:30:00', 'diterima');
INSERT INTO distribusi VALUES ('SJ-2026-0010', 'REQ-014', 'GDG-03', 'PSK-05', NULL, 'USR-06', NULL, 'permintaan_posko', '2026-12-09 10:00:00', 'diterima');
INSERT INTO distribusi VALUES ('SJ-2026-0011', 'REQ-015', 'GDG-03', 'PSK-05', NULL, 'USR-06', NULL, 'permintaan_posko', '2026-12-13 08:00:00', 'dikirim');
INSERT INTO distribusi VALUES ('SJ-2026-0012', 'REQ-016', 'GDG-03', 'PSK-06', NULL, 'USR-06', NULL, 'permintaan_posko', '2026-12-10 13:00:00', 'diterima');
INSERT INTO distribusi VALUES ('SJ-2026-0013', 'REQ-017', 'GDG-03', 'PSK-06', NULL, 'USR-06', NULL, 'permintaan_posko', '2026-12-14 09:00:00', 'diterima');
INSERT INTO distribusi VALUES ('SJ-2026-0014', 'REQ-019', 'GDG-04', 'PSK-07', NULL, 'USR-07', NULL, 'permintaan_posko', '2026-12-10 13:30:00', 'diterima');
INSERT INTO distribusi VALUES ('SJ-2026-0015', 'REQ-020', 'GDG-04', 'PSK-07', NULL, 'USR-07', NULL, 'permintaan_posko', '2026-12-11 14:00:00', 'selisih');
INSERT INTO distribusi VALUES ('SJ-2026-0016', 'REQ-021', 'GDG-04', 'PSK-07', NULL, 'USR-07', NULL, 'permintaan_posko', '2026-12-12 15:00:00', 'diterima');
INSERT INTO distribusi VALUES ('SJ-2026-0017', 'REQ-022', 'GDG-04', 'PSK-08', NULL, 'USR-07', NULL, 'permintaan_posko', '2026-12-15 14:00:00', 'dikirim');
INSERT INTO distribusi VALUES ('SJ-2026-0018', 'REQ-024', 'GDG-05', 'PSK-09', NULL, 'USR-08', NULL, 'permintaan_posko', '2026-12-12 14:00:00', 'diterima');
INSERT INTO distribusi VALUES ('SJ-2026-0019', 'REQ-025', 'GDG-05', 'PSK-09', NULL, 'USR-08', NULL, 'permintaan_posko', '2026-12-13 13:00:00', 'diterima');
INSERT INTO distribusi VALUES ('SJ-2026-0020', 'REQ-027', 'GDG-05', 'PSK-10', NULL, 'USR-08', NULL, 'permintaan_posko', '2026-12-14 09:30:00', 'diterima');
INSERT INTO distribusi VALUES ('SJ-2026-0021', 'REQ-029', 'GDG-01', 'PSK-11', NULL, 'USR-04', NULL, 'permintaan_posko', '2026-12-15 10:00:00', 'dikirim');
INSERT INTO distribusi VALUES ('SJ-2026-0022', 'REQ-031', 'GDG-01', 'PSK-12', NULL, 'USR-04', NULL, 'permintaan_posko', '2026-12-14 08:30:00', 'diterima');
INSERT INTO distribusi VALUES ('SJ-2026-0023', 'REQ-032', 'GDG-06', 'PSK-13', NULL, 'USR-09', NULL, 'permintaan_posko', '2026-10-14 13:00:00', 'diterima');
INSERT INTO distribusi VALUES ('SJ-2026-0024', 'REQ-033', 'GDG-06', 'PSK-14', NULL, 'USR-09', NULL, 'permintaan_posko', '2026-10-15 13:00:00', 'diterima');
INSERT INTO distribusi VALUES ('SJ-2026-0025', NULL, 'GDG-01', NULL, 'GDG-02', 'USR-04', 'USR-01', 'transfer_gudang', '2026-12-13 07:30:00', 'diterima');
INSERT INTO distribusi VALUES ('SJ-2026-0026', NULL, 'GDG-01', NULL, 'GDG-05', 'USR-04', 'USR-02', 'transfer_gudang', '2026-12-13 09:00:00', 'diterima');

-- Tabel: distribusi_detail_batch (31 baris)
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0001', 'BTH-019', 250, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0001', 'BTH-020', 200, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0002', 'BTH-024', 600, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0003', 'BTH-026', 60, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0004', 'BTH-009', 90, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0005', 'BTH-022', 100, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0005', 'BTH-023', 40, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0006', 'BTH-004', 40, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0007', 'BTH-021', 150, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0008', 'BTH-032', 300, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0008', 'BTH-033', 200, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0009', 'BTH-034', 450, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0010', 'BTH-035', 60, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0011', 'BTH-036', 30, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0012', 'BTH-038', 40, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0013', 'BTH-039', 50, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0014', 'BTH-040', 400, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0015', 'BTH-042', 250, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0015', 'BTH-041', 150, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0016', 'BTH-043', 30, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0017', 'BTH-045', 50, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0018', 'BTH-047', 300, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0019', 'BTH-050', 25, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0020', 'BTH-049', 80, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0021', 'BTH-013', 60, 1, 'Palet BTH-013 berada di jalur muat depan dan darurat diberangkatkan');
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0021', 'BTH-014', 40, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0022', 'BTH-012', 60, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0023', 'BTH-054', 250, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0024', 'BTH-055', 400, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0025', 'BTH-001', 600, 0, NULL);
INSERT INTO distribusi_detail_batch VALUES ('SJ-2026-0026', 'BTH-010', 80, 1, 'BTH-009 disisakan khusus untuk pemenuhan lanjutan Samarinda sesuai preferensi donasi');

-- Tabel: konfirmasi_penerimaan (23 baris)
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-001', 'SJ-2026-0001', 'USR-10', NULL, '2026-12-02 14:20:00', 450, 0, 'Diterima lengkap dan kering', NULL, NULL);
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-002', 'SJ-2026-0002', 'USR-10', NULL, '2026-12-03 16:30:00', 600, 0, 'Kondisi kemasan utuh', NULL, NULL);
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-003', 'SJ-2026-0003', 'USR-10', NULL, '2026-12-05 16:45:00', 60, 0, 'Diterima sesuai surat jalan', NULL, NULL);
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-004', 'SJ-2026-0004', 'USR-11', 'USR-01', '2026-12-06 15:40:00', 86, 4, '4 selimut sobek dan basah akibat terpal truk bocor', '2026-12-07 09:00:00', 'Selisih 4 pcs rusak diverifikasi, sisa kebutuhan 34 pcs masuk antrean kirim tahap 2');
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-005', 'SJ-2026-0005', 'USR-11', NULL, '2026-12-07 12:10:00', 140, 0, 'Diterima lengkap', NULL, NULL);
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-006', 'SJ-2026-0006', 'USR-11', NULL, '2026-12-08 09:00:00', 40, 0, 'Diterima baik dan masih tersegel', NULL, NULL);
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-007', 'SJ-2026-0007', 'USR-12', NULL, '2026-12-12 13:20:00', 150, 0, 'Pengiriman tahap 1 diterima baik', NULL, NULL);
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-008', 'SJ-2026-0008', 'USR-13', 'USR-02', '2026-12-07 17:10:00', 495, 5, '1 karung beras 5 kg robek saat bongkar muat', '2026-12-08 08:30:00', 'Dicatat sebagai susut angkut 5 kg; posko menyatakan stok mencukupi');
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-009', 'SJ-2026-0009', 'USR-13', NULL, '2026-12-09 12:00:00', 450, 0, 'Diterima lengkap', NULL, NULL);
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-010', 'SJ-2026-0010', 'USR-14', NULL, '2026-12-09 14:15:00', 60, 0, 'Kondisi baik', NULL, NULL);
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-011', 'SJ-2026-0012', 'USR-15', NULL, '2026-12-10 16:30:00', 40, 0, 'Obat dan antiseptik lengkap', NULL, NULL);
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-012', 'SJ-2026-0013', 'USR-15', NULL, '2026-12-14 13:00:00', 50, 0, 'Pengiriman parsial diterima baik', NULL, NULL);
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-013', 'SJ-2026-0014', 'USR-16', NULL, '2026-12-10 17:00:00', 400, 0, 'Lengkap sesuai surat jalan', NULL, NULL);
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-014', 'SJ-2026-0015', 'USR-16', 'USR-03', '2026-12-11 18:10:00', 388, 12, '1 dus (12 liter) kemasan air bocor di perjalanan', '2026-12-12 09:00:00', 'Diverifikasi rusak angkut 12 liter, kekurangan dicatat ke pengiriman berikutnya');
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-015', 'SJ-2026-0016', 'USR-16', NULL, '2026-12-12 17:40:00', 30, 0, 'Baik dan tersegel', NULL, NULL);
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-016', 'SJ-2026-0018', 'USR-18', NULL, '2026-12-12 17:15:00', 300, 0, 'Beras diterima lengkap', NULL, NULL);
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-017', 'SJ-2026-0019', 'USR-18', NULL, '2026-12-13 16:00:00', 25, 0, 'Terpal lengkap dan siap pasang', NULL, NULL);
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-018', 'SJ-2026-0020', 'USR-19', NULL, '2026-12-14 13:45:00', 80, 0, 'Diterima baik', NULL, NULL);
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-019', 'SJ-2026-0022', 'USR-21', NULL, '2026-12-14 15:30:00', 60, 0, 'Paket pakaian diterima lengkap', NULL, NULL);
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-020', 'SJ-2026-0023', 'USR-22', NULL, '2026-10-14 16:00:00', 250, 0, 'Lengkap', NULL, NULL);
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-021', 'SJ-2026-0024', 'USR-23', NULL, '2026-10-15 16:30:00', 400, 0, 'Lengkap', NULL, NULL);
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-022', 'SJ-2026-0025', 'USR-05', NULL, '2026-12-14 13:00:00', 600, 0, 'Masuk Gudang Samarinda menjadi batch BTH-031', NULL, NULL);
INSERT INTO konfirmasi_penerimaan VALUES ('KNF-023', 'SJ-2026-0026', 'USR-08', NULL, '2026-12-14 14:30:00', 80, 0, 'Masuk Gudang Sintang menjadi batch BTH-053', NULL, NULL);

-- Tabel: data_pengungsi (36 baris)
INSERT INTO data_pengungsi VALUES ('PNG-001', 'PSK-01', 'USR-10', '2026-12-10 09:00:00', 160, 55, 14, 30);
INSERT INTO data_pengungsi VALUES ('PNG-002', 'PSK-01', 'USR-10', '2026-12-13 09:30:00', 180, 64, 18, 36);
INSERT INTO data_pengungsi VALUES ('PNG-003', 'PSK-01', 'USR-10', '2026-12-16 08:30:00', 195, 70, 20, 40);
INSERT INTO data_pengungsi VALUES ('PNG-004', 'PSK-02', 'USR-11', '2026-12-11 10:00:00', 80, 30, 9, 19);
INSERT INTO data_pengungsi VALUES ('PNG-005', 'PSK-02', 'USR-11', '2026-12-14 11:00:00', 88, 34, 11, 22);
INSERT INTO data_pengungsi VALUES ('PNG-006', 'PSK-02', 'USR-11', '2026-12-16 09:00:00', 92, 36, 13, 24);
INSERT INTO data_pengungsi VALUES ('PNG-007', 'PSK-03', 'USR-12', '2026-12-12 08:00:00', 110, 42, 11, 25);
INSERT INTO data_pengungsi VALUES ('PNG-008', 'PSK-03', 'USR-12', '2026-12-15 17:00:00', 125, 48, 14, 28);
INSERT INTO data_pengungsi VALUES ('PNG-009', 'PSK-04', 'USR-13', '2026-12-09 08:30:00', 130, 45, 12, 22);
INSERT INTO data_pengungsi VALUES ('PNG-010', 'PSK-04', 'USR-13', '2026-12-12 09:00:00', 150, 52, 14, 26);
INSERT INTO data_pengungsi VALUES ('PNG-011', 'PSK-04', 'USR-13', '2026-12-14 11:00:00', 165, 58, 16, 31);
INSERT INTO data_pengungsi VALUES ('PNG-012', 'PSK-05', 'USR-14', '2026-12-10 14:00:00', 60, 22, 6, 12);
INSERT INTO data_pengungsi VALUES ('PNG-013', 'PSK-05', 'USR-14', '2026-12-13 15:00:00', 72, 27, 8, 16);
INSERT INTO data_pengungsi VALUES ('PNG-014', 'PSK-06', 'USR-15', '2026-12-11 09:00:00', 105, 35, 10, 20);
INSERT INTO data_pengungsi VALUES ('PNG-015', 'PSK-06', 'USR-15', '2026-12-14 09:30:00', 118, 40, 12, 24);
INSERT INTO data_pengungsi VALUES ('PNG-016', 'PSK-06', 'USR-15', '2026-12-16 07:45:00', 122, 42, 13, 25);
INSERT INTO data_pengungsi VALUES ('PNG-017', 'PSK-07', 'USR-16', '2026-12-10 10:00:00', 140, 50, 15, 28);
INSERT INTO data_pengungsi VALUES ('PNG-018', 'PSK-07', 'USR-16', '2026-12-13 10:30:00', 155, 54, 16, 30);
INSERT INTO data_pengungsi VALUES ('PNG-019', 'PSK-07', 'USR-16', '2026-12-16 10:00:00', 148, 52, 15, 29);
INSERT INTO data_pengungsi VALUES ('PNG-020', 'PSK-08', 'USR-17', '2026-12-11 11:00:00', 85, 32, 9, 18);
INSERT INTO data_pengungsi VALUES ('PNG-021', 'PSK-08', 'USR-17', '2026-12-14 11:30:00', 95, 36, 11, 21);
INSERT INTO data_pengungsi VALUES ('PNG-022', 'PSK-08', 'USR-17', '2026-12-16 08:15:00', 98, 38, 12, 22);
INSERT INTO data_pengungsi VALUES ('PNG-023', 'PSK-09', 'USR-18', '2026-12-12 09:00:00', 90, 35, 14, 26);
INSERT INTO data_pengungsi VALUES ('PNG-024', 'PSK-09', 'USR-18', '2026-12-14 09:00:00', 102, 39, 17, 30);
INSERT INTO data_pengungsi VALUES ('PNG-025', 'PSK-09', 'USR-18', '2026-12-16 09:15:00', 110, 42, 19, 34);
INSERT INTO data_pengungsi VALUES ('PNG-026', 'PSK-10', 'USR-19', '2026-12-12 13:00:00', 135, 48, 12, 25);
INSERT INTO data_pengungsi VALUES ('PNG-027', 'PSK-10', 'USR-19', '2026-12-14 14:00:00', 142, 50, 13, 27);
INSERT INTO data_pengungsi VALUES ('PNG-028', 'PSK-11', 'USR-20', '2026-12-10 09:00:00', 95, 30, 8, 16);
INSERT INTO data_pengungsi VALUES ('PNG-029', 'PSK-11', 'USR-20', '2026-12-13 09:00:00', 72, 22, 6, 12);
INSERT INTO data_pengungsi VALUES ('PNG-030', 'PSK-11', 'USR-20', '2026-12-16 08:00:00', 50, 15, 4, 8);
INSERT INTO data_pengungsi VALUES ('PNG-031', 'PSK-12', 'USR-21', '2026-12-11 09:00:00', 68, 24, 5, 11);
INSERT INTO data_pengungsi VALUES ('PNG-032', 'PSK-12', 'USR-21', '2026-12-15 18:00:00', 45, 16, 3, 7);
INSERT INTO data_pengungsi VALUES ('PNG-033', 'PSK-13', 'USR-22', '2026-10-15 10:00:00', 120, 40, 10, 20);
INSERT INTO data_pengungsi VALUES ('PNG-034', 'PSK-13', 'USR-22', '2026-11-01 10:00:00', 0, 0, 0, 0);
INSERT INTO data_pengungsi VALUES ('PNG-035', 'PSK-14', 'USR-23', '2026-10-16 10:00:00', 80, 28, 6, 14);
INSERT INTO data_pengungsi VALUES ('PNG-036', 'PSK-14', 'USR-23', '2026-11-01 11:00:00', 0, 0, 0, 0);

-- Tabel: laporan_warga (20 baris)
INSERT INTO laporan_warga VALUES ('LPR-001', 'USR-24', 'BNC-01', 'PSK-01', 'USR-01', 'Posko GOR Segiri Samarinda, Samarinda', 'Kekurangan Air Bersih', 'Antrean air minum pagi hari sangat panjang karena pengungsi bertambah', '2026-12-03 07:30:00', 'selesai', 'Pengiriman 600 liter air mineral sudah tiba via SJ-2026-0002', '2026-12-03 17:00:00');
INSERT INTO laporan_warga VALUES ('LPR-002', 'USR-24', 'BNC-01', 'PSK-02', 'USR-01', 'Posko Samarinda Seberang, Samarinda', 'Kekurangan Logistik', 'Pengungsi lansia kedinginan malam hari butuh tambahan selimut tebal', '2026-12-13 19:00:00', 'diproses', NULL, NULL);
INSERT INTO laporan_warga VALUES ('LPR-003', 'USR-28', 'BNC-01', 'PSK-02', NULL, 'Posko Samarinda Seberang, Samarinda', 'Kebutuhan Bayi', 'Stok susu formula bayi di posko mulai menipis', '2026-12-15 10:00:00', 'diterima', NULL, NULL);
INSERT INTO laporan_warga VALUES ('LPR-004', 'USR-25', 'BNC-01', NULL, 'USR-01', 'Desa Loa Janan, Kutai Kartanegara, Kaltim', 'Wilayah Belum Terjangkau', 'Akses jembatan terputus, 25 KK belum menerima bantuan air bersih', '2026-12-10 08:15:00', 'selesai', 'Tim relawan BPBD telah menyalurkan bantuan logistik darurat pada 12 Des 2026', '2026-12-12 16:30:00');
INSERT INTO laporan_warga VALUES ('LPR-005', 'USR-30', 'BNC-01', 'PSK-03', NULL, 'Posko Stadion Aji Imbut Tenggarong, Samarinda', 'Kekurangan Air Bersih', 'Warga membutuhkan tambahan air bersih galon untuk memasak dapur umum', '2026-12-15 14:20:00', 'diterima', NULL, NULL);
INSERT INTO laporan_warga VALUES ('LPR-006', 'USR-27', 'BNC-02', 'PSK-04', 'USR-02', 'Posko GOR Sabaru Sebangau, Palangka Raya', 'Obat Dasar', 'Beberapa pengungsi mengalami demam dan flu, paracetamol kosong', '2026-12-14 07:45:00', 'diproses', NULL, NULL);
INSERT INTO laporan_warga VALUES ('LPR-007', 'USR-25', 'BNC-02', 'PSK-05', 'USR-02', 'Posko Balai Desa Kalampangan, Palangka Raya', 'Tenda Bocor', 'Terpal tenda pengungsian robek saat hujan deras semalam', '2026-12-14 06:30:00', 'diproses', NULL, NULL);
INSERT INTO laporan_warga VALUES ('LPR-008', 'USR-27', 'BNC-02', NULL, NULL, 'Kel. Kereng Bangkirai, Sebangau, Palangka Raya', 'Wilayah Belum Terjangkau', '15 rumah terisolasi longsor kecil butuh beras dan mie instan', '2026-12-15 13:00:00', 'diterima', NULL, NULL);
INSERT INTO laporan_warga VALUES ('LPR-009', 'USR-29', 'BNC-02', 'PSK-06', 'USR-02', 'Posko Kantor Camat Jabiren Raya, Palangka Raya', 'Kesehatan & Obat', 'Beberapa anak mengeluh diare, butuh oralit segera', '2026-12-10 08:00:00', 'selesai', '40 kotak Oralit & Antiseptik Kit sudah dikirim dan diterima via SJ-2026-0012', '2026-12-10 17:30:00');
INSERT INTO laporan_warga VALUES ('LPR-010', 'USR-26', 'BNC-03', 'PSK-07', 'USR-03', 'Posko Stadion Demang Lehman Martapura, Banjar', 'Kekurangan Air Bersih', 'Air sumur warga keruh terendam banjir, butuh tablet penjernih air', '2026-12-11 09:00:00', 'selesai', '30 paket tablet penjernih air sudah diterima di PSK-07 via SJ-2026-0016', '2026-12-12 18:00:00');
INSERT INTO laporan_warga VALUES ('LPR-011', 'USR-30', 'BNC-03', 'PSK-08', 'USR-03', 'Posko Balai Kota Banjarmasin, Banjar', 'Kebersihan', 'Pengungsi butuh sabun, sikat gigi, dan paket kebersihan keluarga', '2026-12-14 11:00:00', 'diproses', NULL, NULL);
INSERT INTO laporan_warga VALUES ('LPR-012', 'USR-28', 'BNC-03', NULL, NULL, 'Desa Sungai Tabuk, Kab. Banjar, Kalsel', 'Wilayah Belum Terjangkau', 'Banjir rob masih setinggi lutut, warga kesulitan akses logistik pangan', '2026-12-16 09:30:00', 'diterima', NULL, NULL);
INSERT INTO laporan_warga VALUES ('LPR-013', 'USR-29', 'BNC-04', 'PSK-09', 'USR-03', 'Posko Balai Adat Sintang, Sintang', 'Tenda & Terpal', 'Kapasitas tenda kurang karena warga takut gempa susulan', '2026-12-12 20:00:00', 'selesai', '25 lembar terpal tenda 4x6m sudah dikirim via SJ-2026-0019', '2026-12-13 17:00:00');
INSERT INTO laporan_warga VALUES ('LPR-014', 'USR-25', 'BNC-04', 'PSK-10', 'USR-03', 'Posko GOR Uncak Kapuas, Sintang', 'Kekurangan Logistik', 'Suhu malam cukup dingin, butuh tambahan selimut untuk anak dan lansia', '2026-12-13 08:00:00', 'selesai', '80 pcs selimut tebal sudah diterima di PSK-10 via SJ-2026-0020', '2026-12-14 14:30:00');
INSERT INTO laporan_warga VALUES ('LPR-015', 'USR-30', 'BNC-04', 'PSK-09', NULL, 'Posko Balai Adat Sintang, Sintang', 'Vitamin & P3K', 'Banyak anak-anak kelelahan butuh suplemen vitamin dan P3K', '2026-12-16 10:30:00', 'diterima', NULL, NULL);
INSERT INTO laporan_warga VALUES ('LPR-016', 'USR-26', 'BNC-05', 'PSK-11', 'USR-01', 'Posko Tanjung Selor Bulungan, Bulungan', 'Kebersihan', 'Pengungsi butuh paket kebersihan pascabanjir untuk membersihkan rumah', '2026-12-14 10:00:00', 'diproses', NULL, NULL);
INSERT INTO laporan_warga VALUES ('LPR-017', 'USR-24', 'BNC-05', NULL, NULL, 'Desa Antutan, Tanjung Palas, Bulungan', 'Kekurangan Logistik', 'Pos darurat warga di masjid setempat kekurangan popok bayi dan pakaian', '2026-12-16 08:00:00', 'diterima', NULL, NULL);
INSERT INTO laporan_warga VALUES ('LPR-018', 'USR-28', 'BNC-05', 'PSK-12', 'USR-01', 'Posko Balai Adat Malinau, Bulungan', 'Sandang', 'Banyak warga kehilangan pakaian akibat rumah terendam', '2026-12-12 14:00:00', 'selesai', '60 paket pakaian layak sudah diterima di PSK-12 via SJ-2026-0022', '2026-12-14 16:00:00');
INSERT INTO laporan_warga VALUES ('LPR-019', 'USR-28', 'BNC-06', 'PSK-13', 'USR-01', 'Posko GOR Delta Pawan, Ketapang', 'Penerangan Posko', 'Butuh lampu darurat tambahan di tenda belakang', '2026-10-16 18:00:00', 'selesai', 'Ditangani oleh tim BPBD Ketapang pada 17 Okt 2026', '2026-10-17 11:00:00');
INSERT INTO laporan_warga VALUES ('LPR-020', 'USR-24', 'BNC-06', 'PSK-14', 'USR-01', 'Posko Balai Desa Benua Kayong, Ketapang', 'Air Bersih', 'Kebutuhan air minum kemasan meningkat siang hari', '2026-10-15 07:00:00', 'selesai', '400 liter air mineral sudah disalurkan via SJ-2026-0024', '2026-10-15 17:00:00');

-- Tabel: audit_log (40 baris)
INSERT INTO audit_log VALUES ('AUD-001', 'USR-01', '2026-11-01 08:00:00', 'pengaturan_sistem', 'ambang_hampir_kedaluwarsa_hari', 'UPDATE', 'nilai=14', 'nilai=30');
INSERT INTO audit_log VALUES ('AUD-002', 'USR-01', '2026-11-10 16:00:00', 'akun', 'USR-09', 'UPDATE', 'is_aktif=1', 'is_aktif=0');
INSERT INTO audit_log VALUES ('AUD-003', 'USR-01', '2026-11-10 16:05:00', 'gudang', 'GDG-06', 'UPDATE', 'is_aktif=1', 'is_aktif=0');
INSERT INTO audit_log VALUES ('AUD-004', 'USR-01', '2026-11-10 16:10:00', 'bencana', 'BNC-06', 'UPDATE', 'status=pemulihan', 'status=selesai');
INSERT INTO audit_log VALUES ('AUD-005', 'USR-01', '2026-11-28 07:00:00', 'bencana', 'BNC-01', 'INSERT', NULL, 'Banjir Bandang DAS Mahakam (status=aktif)');
INSERT INTO audit_log VALUES ('AUD-006', 'USR-01', '2026-11-29 08:00:00', 'bencana', 'BNC-01', 'UPDATE', 'status=aktif', 'status=tanggap darurat');
INSERT INTO audit_log VALUES ('AUD-007', 'USR-24', '2026-11-30 09:00:00', 'donasi', 'DON-2026-001', 'INSERT', NULL, 'status=diajukan, jumlah=200 KMD-01');
INSERT INTO audit_log VALUES ('AUD-008', 'USR-01', '2026-11-30 13:00:00', 'donasi', 'DON-2026-001', 'UPDATE', 'status=diajukan', 'status=diverifikasi');
INSERT INTO audit_log VALUES ('AUD-009', 'USR-05', '2026-12-01 08:30:00', 'batch_stok', 'BTH-020', 'INSERT', NULL, 'GDG-02, KMD-01, asal=donasi, jumlah_awal=200');
INSERT INTO audit_log VALUES ('AUD-010', 'USR-10', '2026-12-01 09:00:00', 'permintaan_posko', 'REQ-001', 'INSERT', NULL, 'PSK-01, KMD-01, jumlah=450, status=diajukan');
INSERT INTO audit_log VALUES ('AUD-011', 'USR-01', '2026-12-01 10:15:00', 'permintaan_posko', 'REQ-001', 'UPDATE', 'status=diajukan', 'status=disetujui');
INSERT INTO audit_log VALUES ('AUD-012', 'USR-05', '2026-12-02 08:15:00', 'distribusi', 'SJ-2026-0001', 'INSERT', NULL, 'REQ-001, GDG-02->PSK-01, total=450 (BTH-019:250, BTH-020:200)');
INSERT INTO audit_log VALUES ('AUD-013', 'USR-10', '2026-12-02 14:20:00', 'konfirmasi_penerimaan', 'KNF-001', 'INSERT', NULL, 'SJ-2026-0001, baik=450, rusak=0');
INSERT INTO audit_log VALUES ('AUD-014', 'USR-01', '2026-12-04 15:00:00', 'donasi', 'DON-2026-025', 'UPDATE', 'status=diajukan', 'status=ditolak (exp < 30 hari)');
INSERT INTO audit_log VALUES ('AUD-015', 'USR-04', '2026-12-06 09:00:00', 'distribusi', 'SJ-2026-0004', 'INSERT', NULL, 'REQ-005, GDG-01->PSK-02, BTH-009:90');
INSERT INTO audit_log VALUES ('AUD-016', 'USR-11', '2026-12-06 15:40:00', 'konfirmasi_penerimaan', 'KNF-004', 'INSERT', NULL, 'SJ-2026-0004, baik=86, rusak=4 -> status=selisih');
INSERT INTO audit_log VALUES ('AUD-017', 'USR-01', '2026-12-07 09:00:00', 'konfirmasi_penerimaan', 'KNF-004', 'UPDATE', 'catatan_tindak_lanjut=NULL', 'Selisih 4 pcs rusak diverifikasi');
INSERT INTO audit_log VALUES ('AUD-018', 'USR-06', '2026-12-07 14:00:00', 'distribusi', 'SJ-2026-0008', 'INSERT', NULL, 'REQ-011, GDG-03->PSK-04, total=500');
INSERT INTO audit_log VALUES ('AUD-019', 'USR-13', '2026-12-07 17:10:00', 'konfirmasi_penerimaan', 'KNF-008', 'INSERT', NULL, 'SJ-2026-0008, baik=495, rusak=5 -> status=selisih');
INSERT INTO audit_log VALUES ('AUD-020', 'USR-02', '2026-12-08 08:30:00', 'konfirmasi_penerimaan', 'KNF-008', 'UPDATE', 'catatan_tindak_lanjut=NULL', 'Dicatat sebagai susut angkut 5 kg');
INSERT INTO audit_log VALUES ('AUD-021', 'USR-04', '2026-12-09 14:00:00', 'penyesuaian_stok', 'ADJ-002', 'INSERT', 'BTH-005 jumlah_sisa=700', 'koreksi=-24, jumlah_sisa=676 (forklift)');
INSERT INTO audit_log VALUES ('AUD-022', 'USR-27', '2026-12-10 12:30:00', 'donasi', 'DON-2026-027', 'UPDATE', 'status=diajukan', 'status=dibatalkan');
INSERT INTO audit_log VALUES ('AUD-023', 'USR-04', '2026-12-11 09:00:00', 'penyesuaian_stok', 'ADJ-001', 'INSERT', 'BTH-015 status=tersedia, sisa=120', 'disposal=120, status=kedaluwarsa, sisa=0');
INSERT INTO audit_log VALUES ('AUD-024', 'USR-16', '2026-12-11 18:10:00', 'konfirmasi_penerimaan', 'KNF-014', 'INSERT', NULL, 'SJ-2026-0015, baik=388, rusak=12 -> status=selisih');
INSERT INTO audit_log VALUES ('AUD-025', 'USR-03', '2026-12-12 09:00:00', 'konfirmasi_penerimaan', 'KNF-014', 'UPDATE', 'catatan_tindak_lanjut=NULL', 'Diverifikasi rusak angkut 12 liter');
INSERT INTO audit_log VALUES ('AUD-026', 'USR-05', '2026-12-12 15:00:00', 'penyesuaian_stok', 'ADJ-004', 'INSERT', 'BTH-023 jumlah_sisa=140', 'disposal=-10, jumlah_sisa=130 (atap rembes)');
INSERT INTO audit_log VALUES ('AUD-027', 'USR-07', '2026-12-13 09:30:00', 'penyesuaian_stok', 'ADJ-006', 'INSERT', 'BTH-046 status=tersedia, sisa=40', 'disposal=40, status=kedaluwarsa, sisa=0');
INSERT INTO audit_log VALUES ('AUD-028', 'USR-01', '2026-12-13 11:20:00', 'permintaan_posko', 'REQ-008', 'UPDATE', 'status=diajukan', 'status=ditolak (melebihi kebutuhan wajar)');
INSERT INTO audit_log VALUES ('AUD-029', 'USR-04', '2026-12-13 07:30:00', 'distribusi', 'SJ-2026-0025', 'INSERT', NULL, 'Transfer antar gudang GDG-01->GDG-02, BTH-001:600 (disetujui USR-01)');
INSERT INTO audit_log VALUES ('AUD-030', 'USR-04', '2026-12-13 09:00:00', 'distribusi_detail_batch', 'SJ-2026-0026/BTH-010', 'INSERT', 'Rekomendasi FIFO=BTH-009', 'Override ke BTH-010:80 (BTH-009 disisakan untuk Samarinda)');
INSERT INTO audit_log VALUES ('AUD-031', 'USR-06', '2026-12-13 08:00:00', 'distribusi', 'SJ-2026-0011', 'INSERT', NULL, 'REQ-015, GDG-03->PSK-05, BTH-036:30');
INSERT INTO audit_log VALUES ('AUD-032', 'USR-05', '2026-12-14 10:00:00', 'penyesuaian_stok', 'ADJ-003', 'INSERT', 'BTH-029 status=tersedia, sisa=50', 'disposal=50, status=kedaluwarsa, sisa=0');
INSERT INTO audit_log VALUES ('AUD-033', 'USR-05', '2026-12-14 13:00:00', 'konfirmasi_penerimaan', 'KNF-022', 'INSERT', NULL, 'SJ-2026-0025 (transfer), baik=600 -> batch baru BTH-031');
INSERT INTO audit_log VALUES ('AUD-034', 'USR-03', '2026-12-14 13:00:00', 'permintaan_posko', 'REQ-028', 'UPDATE', 'status=diajukan', 'status=ditolak');
INSERT INTO audit_log VALUES ('AUD-035', 'USR-02', '2026-12-15 09:00:00', 'penetapan_prioritas', 'PRI-04', 'INSERT', 'Urutan sistem=#2', 'Override urutan admin=#1 (Akses jalan Sebangau rawan putus)');
INSERT INTO audit_log VALUES ('AUD-036', 'USR-04', '2026-12-15 10:00:00', 'distribusi_detail_batch', 'SJ-2026-0021/BTH-013', 'INSERT', 'Rekomendasi FEFO=BTH-014', 'Override ke BTH-013:60 (palet di jalur muat depan)');
INSERT INTO audit_log VALUES ('AUD-037', 'USR-20', '2026-12-15 14:00:00', 'permintaan_posko', 'REQ-030', 'UPDATE', 'status=diajukan', 'status=dibatalkan');
INSERT INTO audit_log VALUES ('AUD-038', 'USR-01', '2026-12-16 08:15:00', 'permintaan_posko', 'REQ-004', 'UPDATE', 'status=diajukan', 'status=disetujui');
INSERT INTO audit_log VALUES ('AUD-039', 'USR-10', '2026-12-16 08:30:00', 'data_pengungsi', 'PNG-003', 'INSERT', 'Total sebelumnya=298', 'Total baru=325 (D:195, A:70, B:20, L:40)');
INSERT INTO audit_log VALUES ('AUD-040', 'USR-18', '2026-12-16 09:15:00', 'data_pengungsi', 'PNG-025', 'INSERT', 'Total sebelumnya=188', 'Total baru=205 (D:110, A:42, B:19, L:34)');

-- Tabel: notifikasi (36 baris)
INSERT INTO notifikasi VALUES ('NTF-001', 'USR-01', '2026-12-06 15:41:00', 'selisih_penerimaan', 'Selisih penerimaan pada SJ-2026-0004 di Posko Samarinda Seberang (4 selimut rusak)', 1);
INSERT INTO notifikasi VALUES ('NTF-002', 'USR-02', '2026-12-07 17:11:00', 'selisih_penerimaan', 'Selisih penerimaan pada SJ-2026-0008 di Posko GOR Sabaru Sebangau (5 kg beras susut)', 1);
INSERT INTO notifikasi VALUES ('NTF-003', 'USR-03', '2026-12-11 18:11:00', 'selisih_penerimaan', 'Selisih penerimaan pada SJ-2026-0015 di Posko Martapura (12 L air bocor)', 1);
INSERT INTO notifikasi VALUES ('NTF-004', 'USR-01', '2026-12-15 09:35:00', 'permintaan_tertunda', 'Permintaan REQ-010 (PSK-03 Air Bersih Galon) belum diputuskan >24 jam', 0);
INSERT INTO notifikasi VALUES ('NTF-005', 'USR-02', '2026-12-15 08:05:00', 'permintaan_tertunda', 'Permintaan REQ-013 (PSK-04 Paracetamol) belum diputuskan >24 jam', 0);
INSERT INTO notifikasi VALUES ('NTF-006', 'USR-02', '2026-12-15 08:10:00', 'distribusi_belum_konfirmasi', 'Pengiriman SJ-2026-0011 ke PSK-05 belum dikonfirmasi >48 jam', 0);
INSERT INTO notifikasi VALUES ('NTF-007', 'USR-01', '2026-12-16 07:00:00', 'peringatan_stok', '7 batch hampir kedaluwarsa (<=30 hari) dan beberapa komoditas stok menipis di 5 gudang aktif', 0);
INSERT INTO notifikasi VALUES ('NTF-008', 'USR-02', '2026-12-16 07:00:00', 'peringatan_pengungsi', 'Data pengungsi di PSK-04 dan PSK-05 belum diperbarui lebih dari 24 jam', 0);
INSERT INTO notifikasi VALUES ('NTF-009', 'USR-03', '2026-12-16 07:00:00', 'peringatan_pengungsi', 'Data pengungsi di PSK-10 GOR Uncak Kapuas belum diperbarui lebih dari 24 jam', 0);
INSERT INTO notifikasi VALUES ('NTF-010', 'USR-01', '2026-12-15 10:25:00', 'donasi_baru', 'Donasi baru DON-2026-022 (300 L Air Mineral) menunggu verifikasi', 0);
INSERT INTO notifikasi VALUES ('NTF-011', 'USR-04', '2026-12-16 07:00:00', 'peringatan_stok', 'GDG-01: BTH-001, BTH-003, BTH-004, BTH-005, BTH-018 hampir kedaluwarsa; KMD-03 & KMD-05 menipis', 0);
INSERT INTO notifikasi VALUES ('NTF-012', 'USR-05', '2026-12-16 07:00:00', 'peringatan_stok', 'GDG-02: KMD-04 (500/600 L), KMD-05 (250/300 L), KMD-11 (45/50 pak) menipis; BTH-031 hampir exp', 0);
INSERT INTO notifikasi VALUES ('NTF-013', 'USR-05', '2026-12-16 08:16:00', 'permintaan_disetujui', 'Permintaan REQ-004 (PSK-01, 40 kotak Oralit) telah disetujui dan siap dikirim', 0);
INSERT INTO notifikasi VALUES ('NTF-014', 'USR-06', '2026-12-16 07:00:00', 'peringatan_stok', 'GDG-03: KMD-02 (35/100 dus, exp 11 Jan 2027), KMD-04 (500/600 L), KMD-14 (30/50 kotak) menipis', 0);
INSERT INTO notifikasi VALUES ('NTF-015', 'USR-06', '2026-12-15 13:05:00', 'permintaan_disetujui', 'Permintaan REQ-018 (PSK-06, 250 kg Beras) telah disetujui dan siap dikirim', 0);
INSERT INTO notifikasi VALUES ('NTF-016', 'USR-07', '2026-12-16 07:00:00', 'peringatan_stok', 'GDG-04: KMD-10 (15/80 paket, BTH-045 hampir exp 14 Jan 2027) menipis kritis', 0);
INSERT INTO notifikasi VALUES ('NTF-017', 'USR-08', '2026-12-16 07:00:00', 'peringatan_stok', 'GDG-05: KMD-04 (500/600 L) dan KMD-08 (20/30 lembar) stok menipis', 0);
INSERT INTO notifikasi VALUES ('NTF-018', 'USR-10', '2026-12-16 08:15:00', 'status_permintaan', 'Permintaan REQ-004 (40 kotak Oralit) disetujui oleh admin Budi Santoso', 0);
INSERT INTO notifikasi VALUES ('NTF-019', 'USR-11', '2026-12-13 11:21:00', 'status_permintaan', 'Permintaan REQ-008 (500 paket kebersihan) ditolak admin: melebihi kebutuhan wajar', 1);
INSERT INTO notifikasi VALUES ('NTF-020', 'USR-12', '2026-12-12 08:35:00', 'pengiriman_menuju_posko', 'Kiriman SJ-2026-0007 (150 kg Beras) sedang menuju Posko Stadion Aji Imbut Tenggarong', 1);
INSERT INTO notifikasi VALUES ('NTF-021', 'USR-13', '2026-12-15 12:00:00', 'peringatan_pengungsi', 'Pengingat: Data pengungsi PSK-04 belum diperbarui lebih dari 24 jam', 0);
INSERT INTO notifikasi VALUES ('NTF-022', 'USR-14', '2026-12-13 08:05:00', 'pengiriman_menuju_posko', 'Kiriman SJ-2026-0011 (30 lembar terpal) sedang menuju Posko Kalampangan - harap segera konfirmasi', 0);
INSERT INTO notifikasi VALUES ('NTF-023', 'USR-15', '2026-12-15 13:02:00', 'status_permintaan', 'Permintaan REQ-018 (250 kg Beras) telah disetujui admin', 0);
INSERT INTO notifikasi VALUES ('NTF-024', 'USR-17', '2026-12-15 14:05:00', 'pengiriman_menuju_posko', 'Kiriman SJ-2026-0017 (50 paket kebersihan) sedang dalam perjalanan ke PSK-08', 0);
INSERT INTO notifikasi VALUES ('NTF-025', 'USR-19', '2026-12-14 13:05:00', 'status_permintaan', 'Permintaan REQ-028 (120 dus Mie Instan) ditolak admin', 1);
INSERT INTO notifikasi VALUES ('NTF-026', 'USR-20', '2026-12-15 10:05:00', 'pengiriman_menuju_posko', 'Kiriman SJ-2026-0021 (100 paket kebersihan) sedang menuju Posko Tanjung Selor', 0);
INSERT INTO notifikasi VALUES ('NTF-027', 'USR-24', '2026-12-02 14:25:00', 'status_donasi', 'Donasi DON-2026-001 (200 kg Beras) telah diterima di Posko GOR Segiri Samarinda. Bukti penerimaan tersedia.', 1);
INSERT INTO notifikasi VALUES ('NTF-028', 'USR-24', '2026-12-04 15:05:00', 'status_donasi', 'Donasi DON-2026-025 ditolak admin karena sisa masa simpan obat di bawah 30 hari', 1);
INSERT INTO notifikasi VALUES ('NTF-029', 'USR-25', '2026-12-06 09:10:00', 'status_donasi', 'Donasi DON-2026-006 (Selimut) mulai didistribusikan ke Posko Samarinda Seberang', 1);
INSERT INTO notifikasi VALUES ('NTF-030', 'USR-25', '2026-12-12 16:35:00', 'status_laporan', 'Laporan warga LPR-004 (Desa Loa Janan) telah diselesaikan admin', 1);
INSERT INTO notifikasi VALUES ('NTF-031', 'USR-26', '2026-12-01 12:35:00', 'pengalihan_donasi', 'Tujuan donasi DON-2026-002 dialihkan admin dari PSK-01 ke PSK-02 sesuai prioritas kritis', 1);
INSERT INTO notifikasi VALUES ('NTF-032', 'USR-26', '2026-12-07 12:15:00', 'status_donasi', 'Donasi DON-2026-002 (100 dus Mie Instan) telah diterima penuh di Posko Samarinda Seberang', 1);
INSERT INTO notifikasi VALUES ('NTF-033', 'USR-27', '2026-12-11 11:00:00', 'status_donasi', 'Donasi DON-2026-013 (350 L Air Mineral) telah masuk Gudang Induk BPBD Kalimantan Timur', 1);
INSERT INTO notifikasi VALUES ('NTF-034', 'USR-28', '2026-12-13 16:35:00', 'status_donasi', 'Donasi DON-2026-026 (Susu Bayi) ditolak admin: sisa masa simpan 15 hari', 0);
INSERT INTO notifikasi VALUES ('NTF-035', 'USR-28', '2026-12-14 09:05:00', 'status_donasi', 'Donasi DON-2026-019 (75 pcs Selimut) telah diverifikasi, silakan antar sesuai jadwal 17 Des 2026', 0);
INSERT INTO notifikasi VALUES ('NTF-036', 'USR-30', '2026-12-12 14:00:00', 'pengalihan_donasi', 'Tujuan donasi DON-2026-010 dialihkan sebagian ke PSK-10 GOR Uncak Kapuas sesuai prioritas', 1);

-- =============================================================================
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

-- =============================================================================
-- STORED PROCEDURES - SIGRA (Siaga Segera)
-- Target DBMS: MySQL 8.0+ / MariaDB 10.4+
-- =============================================================================

DELIMITER $$

-- Procedure: Mengecek peringatan stok menipis & hampir kedaluwarsa (BR-17, BR-18)
-- Jika p_id_gudang IS NULL -> lintas seluruh gudang aktif (untuk Admin).
-- Jika p_id_gudang diisi     -> khusus gudang tersebut (untuk Petugas Gudang).
DROP PROCEDURE IF EXISTS sp_cek_peringatan_stok$$
CREATE PROCEDURE sp_cek_peringatan_stok(IN p_id_gudang VARCHAR(10))
BEGIN
    -- Result Set 1: Stok menipis per (gudang, komoditas)
    SELECT
        id_gudang,
        nama_gudang,
        id_komoditas,
        nama_komoditas,
        nama_kategori,
        nama_satuan,
        total_stok_tersedia,
        ambang_menipis,
        status_stok
    FROM vw_stok_gudang_ringkasan
    WHERE status_stok = 'menipis'
      AND (p_id_gudang IS NULL OR id_gudang = p_id_gudang)
    ORDER BY id_gudang, total_stok_tersedia ASC, nama_komoditas;

    -- Result Set 2: Batch hampir kedaluwarsa & kedaluwarsa
    SELECT
        id_batch,
        id_gudang,
        nama_gudang,
        id_komoditas,
        nama_komoditas,
        nama_kategori,
        nama_satuan,
        jumlah_sisa,
        tgl_masuk,
        tgl_kedaluwarsa,
        sisa_hari,
        ambang_hari,
        jenis_peringatan
    FROM vw_batch_hampir_kedaluwarsa
    WHERE (p_id_gudang IS NULL OR id_gudang = p_id_gudang)
    ORDER BY sisa_hari ASC, id_gudang, id_batch;
END$$

DELIMITER ;

SET FOREIGN_KEY_CHECKS = 1;