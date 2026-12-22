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