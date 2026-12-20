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
