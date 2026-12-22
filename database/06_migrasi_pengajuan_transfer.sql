-- =============================================================================
-- SIGRA - Migrasi: tabel pengajuan_transfer (persetujuan transfer antar gudang)
-- Jalankan SEKALI pada database sigra_db yang sudah ada (phpMyAdmin > tab SQL).
-- Aman dijalankan ulang: tabel hanya dibuat bila belum ada, data lain tidak diubah.
-- Instalasi baru dari 01_schema.sql / sigra_3nf_mysql.sql sudah memuat tabel ini.
-- =============================================================================

USE sigra_db;

CREATE TABLE IF NOT EXISTS pengajuan_transfer (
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
