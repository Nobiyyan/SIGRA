# Spesifikasi Fitur: Peringatan Stok (BR-17 & BR-18)

> **Kode Fitur:** `SIGRA-FEAT-STOCK-ALERT`  
> **Aturan Bisnis:** **BR-17** (Stok Menipis & Hampir Kedaluwarsa), **BR-18** (Penerima Peringatan)  
> **Status:** Draft Perencanaan — Siap Dieksekusi  
> **Dokumen Terkait:** [docs/DESIGN.md](docs/DESIGN.md), [database/01_schema.sql](database/01_schema.sql), [database/02_views.sql](database/02_views.sql)

---

## 0. Konteks & Kondisi Saat Ini (Gap Analysis)

Sebagian pondasi fitur peringatan stok **sudah tersedia** di repositori:

| Lapisan | Sudah Ada | Celah / Belum Sesuai BR-17 & BR-18 |
| :--- | :--- | :--- |
| **Database** | Kolom `komoditas.ambang_menipis` (default `50`), setting `pengaturan_sistem.ambang_hampir_kedaluwarsa_hari` (default `30`), view `vw_stok_gudang_ringkasan`, tabel `notifikasi` (`jenis_notifikasi = 'peringatan_stok'`). | Belum ada view terpadu peringatan hampir kedaluwarsa & kedaluwarsa; `vw_stok_gudang_ringkasan` hanya mengecek `batch_stok` yang pernah ada (`INNER JOIN`). |
| **Backend** | `gudangService.js` menghitung `alerts.lowStock`, `alerts.nearExpiry`, `alerts.expiredPendingDisposal` dan mengirim notifikasi saat `createDistributionOrTransfer`. | Belum ada service terpusat `stockAlertService.js`; notifikasi **belum dipicu** saat disposal/koreksi, batch baru hampir exp, sinkronisasi batch expired, atau perubahan ambang; **belum ada deduplikasi**; **belum ada endpoint admin** (lihat alert lintas gudang & ubah ambang); **belum ada endpoint mark-as-read**; `sigraService.js` masih mengecek `menipis` **per batch**, bukan total **per komoditas di gudang** (melanggar BR-17). |
| **Frontend** | `GudangPage.vue` menampilkan kartu ringkas dan banner alert untuk stok menipis, hampir kedaluwarsa, dan expired. | `DashboardPage.vue` (Admin) masih placeholder (`"Segera hadir"`) — belum ada panel peringatan stok lintas gudang maupun form pengaturan ambang; belum ada UI mark-as-read notifikasi; `GudangPage.vue` belum punya filter/aksi cepat dari item alert ke tabel batch. |

---

## 1. Requirements

### 1.1 Referensi Business Rules

* **BR-17 (Definisi Peringatan Stok):**
  * **Stok menipis:** total `jumlah_sisa` dari seluruh batch berstatus `'tersedia'` (dan belum kedaluwarsa) untuk suatu komoditas di suatu gudang aktif `<= komoditas.ambang_menipis` (ditetapkan admin per komoditas).
  * **Hampir kedaluwarsa:** batch berstatus `'tersedia'` dengan `jumlah_sisa > 0`, `tgl_kedaluwarsa IS NOT NULL`, dan `0 <= (tgl_kedaluwarsa - hari_ini) <= ambang_hampir_kedaluwarsa_hari` (default `30` hari di `pengaturan_sistem`).
* **BR-18 (Distribusi Penerima):**
  * Peringatan stok **hanya** muncul untuk:
    1. **Petugas gudang terkait** (`peran = 'petugas_gudang'`, `id_gudang = <gudang_terdampak>`, `is_aktif = 1`).
    2. **Admin** (`peran = 'admin'`, `is_aktif = 1`) untuk seluruh gudang aktif.
  * Peran `petugas_posko` dan `warga_donatur` **tidak boleh** mengakses maupun menerima notifikasi peringatan stok internal gudang.

### 1.2 Functional Requirements (FR)

| ID | Requirement | Prioritas |
| :--- | :--- | :--- |
| **FR-01** | Sistem mengevaluasi kondisi **stok menipis** per kombinasi `(id_gudang, id_komoditas)` pada seluruh gudang aktif menggunakan total `batch_stok.jumlah_sisa` (status `'tersedia'` dan belum lewat tanggal kedaluwarsa). | Wajib |
| **FR-02** | Sistem mengevaluasi kondisi **hampir kedaluwarsa** per `id_batch` untuk batch berstatus `'tersedia'` dengan `jumlah_sisa > 0` dan `0 <= sisa_hari <= ambang_hampir_kedaluwarsa_hari`. | Wajib |
| **FR-03** | Sistem tetap menandai batch yang sudah melewati `tgl_kedaluwarsa` (`sisa_hari < 0`) sebagai `'kedaluwarsa'` (terpisah dari `'hampir_kedaluwarsa'`) dan memunculkannya sebagai peringatan wajib *disposal* (selaras BR-15). | Wajib |
| **FR-04** | Peringatan stok dievaluasi otomatis pada setiap event perubahan stok: distribusi keluar, penyesuaian/disposal stok, pencatatan batch masuk (jika langsung hampir kedaluwarsa), konfirmasi transfer masuk, sinkronisasi batch kedaluwarsa, dan saat admin mengubah nilai ambang. | Wajib |
| **FR-05** | Saat kondisi peringatan terpenuhi, sistem mengirim record `notifikasi` (`jenis_notifikasi = 'peringatan_stok'`) ke seluruh **petugas gudang aktif terkait** dan seluruh **admin aktif** — dengan mekanisme **deduplikasi** agar tidak terjadi spam notifikasi yang sama dalam kondisi belum dibaca / dalam 24 jam terakhir. | Wajib |
| **FR-06** | **Petugas gudang** hanya dapat melihat daftar alert & notifikasi peringatan stok milik gudangnya sendiri (`id_gudang` terikat pada akun). | Wajib |
| **FR-07** | **Admin** dapat melihat ringkasan & daftar peringatan stok **lintas seluruh gudang aktif**, dengan filter berdasarkan gudang, jenis peringatan (`menipis`, `hampir_kedaluwarsa`, `kedaluwarsa`), dan kategori komoditas. | Wajib |
| **FR-08** | **Admin** dapat mengubah `ambang_menipis` per komoditas (`>= 0`) dan `ambang_hampir_kedaluwarsa_hari` (`>= 1`). Setiap perubahan wajib tercatat di `audit_log` dan memicu evaluasi ulang peringatan stok. | Wajib |
| **FR-09** | Admin dan petugas gudang dapat menandai notifikasi peringatan stok sebagai sudah dibaca (satuan maupun semua sekaligus). | Seharusnya |
| **FR-10** | Pada UI gudang dan admin, setiap alert menyediakan aksi kontekstual: klik alert **hampir kedaluwarsa** → sorot/filter batch terkait (urut FEFO); klik alert **kedaluwarsa** → buka alur disposal; klik alert **stok menipis** → filter komoditas terkait. | Seharusnya |

### 1.3 Non-Functional Requirements (NFR)

* **Keamanan (Auth & Isolasi Peran):** Semua endpoint peringatan stok dan pengaturan ambang wajib melewati `requireAuth` dan `requireRole` dari `authMiddleware.js` (memverifikasi `is_aktif`, `gudang_aktif` di DB).
* **Konsistensi Transaksi:** Pemicu peringatan stok yang berjalan bersamaan dengan mutasi stok (distribusi, disposal, batch masuk, ubah ambang) harus berjalan dalam transaksi ACID yang sama (`withTransaction`).
* **Kompatibilitas Dual-DB:** Query SQL wajib kompatibel dengan **MySQL 8.0+** dan **SQLite 3** (`db.js` fallback). Hindari fungsi spesifik MySQL seperti `DATEDIFF`/`CURDATE` di query service; hitung selisih hari di Node atau sediakan view MySQL yang ekuivalen di `02_views.sql`.
* **Performa:** Manfaatkan index yang sudah ada (`idx_batch_fefo`, `idx_notifikasi_user`).
* **Desain Visual:** Mengikuti token & estetika [docs/DESIGN.md](docs/DESIGN.md) (`--ink: #10291a`, `--mist: #e7ebe8`, `--lime: #c6f35c`, `--status-kritis: #d93829`, `--status-menipis: #d97706`, tipografi `Inter Tight` + `JetBrains Mono`).

### 1.4 Acceptance Criteria (AC)

1. **AC-01 (BR-17 Menipis — Batas Tepat):** Jika `Beras Medium` (`ambang_menipis = 500`) di `GDG-02` memiliki 2 batch tersedia masing-masing `300 kg` dan `200 kg` (total `500 kg`), maka statusnya **`menipis`** (karena `<=`). Jika total `501 kg`, statusnya **`aman`**.
2. **AC-02 (BR-17 Hampir Kedaluwarsa — Batas Tepat):** Jika `ambang_hampir_kedaluwarsa_hari = 30`, batch tersedia dengan sisa `30 hari` atau `0 hari` masuk daftar **`hampir_kedaluwarsa`**. Sisa `31 hari` tidak masuk. Sisa `-1 hari` masuk **`kedaluwarsa`**, bukan `hampir_kedaluwarsa`.
3. **AC-03 (Komoditas Non-Kedaluwarsa):** Batch dengan `tgl_kedaluwarsa IS NULL` (mis. `Selimut Tebal`) tidak pernah memicu peringatan `hampir_kedaluwarsa`.
4. **AC-04 (BR-18 Isolasi Penerima):**
   * `petugas_gudang` `GDG-01` hanya melihat alert & notifikasi `GDG-01`, tidak pernah `GDG-02`.
   * `admin` melihat alert dari seluruh gudang aktif (`GDG-01` s.d. `GDG-05`), tidak termasuk gudang nonaktif (`GDG-06`).
   * `petugas_posko` dan `warga_donatur` mendapat `403 Forbidden` jika mengakses endpoint peringatan stok.
5. **AC-05 (No Spam / Deduplikasi):** Dua kali distribusi beruntun yang membuat stok `KMD-10` di `GDG-04` tetap `<= ambang_menipis` tidak membuat duplikat notifikasi `peringatan_stok` yang identik jika notifikasi serupa masih `is_dibaca = 0` pada hari yang sama.
6. **AC-06 (Perubahan Ambang oleh Admin):** Admin mengubah `ambang_hampir_kedaluwarsa_hari` dari `30` ke `45` → `audit_log` bertambah 1 baris, dan daftar `nearExpiry` di dashboard admin & gudang langsung mencerminkan ambang `45` hari.
7. **AC-07 (Konsistensi `/api/overview`):** `sigraService.js` tidak lagi menandai batch sebagai `menipis` hanya karena `jumlah_sisa` satu batch `<= ambang_menipis`, melainkan mengikuti total stok komoditas di gudang.

### 1.5 Out of Scope (Versi Ini)

* Pengiriman notifikasi keluar aplikasi (email / WhatsApp / push notification browser).
* Rekomendasi pengadaan/PO otomatis berbasis *forecasting* permintaan.
* Penentuan `ambang_menipis` yang berbeda per gudang (sesuai BR-17, ambang ditetapkan per **komoditas**).

---

## 2. Design Fitur

### 2.1 Arsitektur Aliran Data

```text
[Event Mutasi Stok / Perubahan Ambang / Sync Expired]
        │
        ▼
stockAlertService.evaluateAndNotifyStockAlerts(tx, { idGudang, idKomoditas?, triggerSource })
        │
        ├──► 1. Hitung stok menipis per (id_gudang, id_komoditas) [BR-17]
        ├──► 2. Hitung batch hampir kedaluwarsa (0 <= sisa_hari <= ambang) [BR-17]
        ├──► 3. Deduplikasi terhadap notifikasi 'peringatan_stok' belum dibaca hari ini
        └──► 4. Insert ke tabel `notifikasi` untuk:
                  • petugas_gudang aktif dengan id_gudang terkait [BR-18]
                  • seluruh admin aktif [BR-18]

[UI Request]
  ├── Petugas Gudang ──► GET /api/gudang/dashboard (atau GET /api/gudang/alerts)
  ├── Admin          ──► GET /api/admin/stock-alerts
  ├── Admin          ──► PATCH /api/admin/commodities/:id/threshold
  ├── Admin          ──► PATCH /api/admin/settings/near-expiry
  └── Admin / Gudang ──► PATCH /api/notifications/:id/read | /read-all
```

### 2.2 Perubahan Database (`database/`)

1. **Perbaikan & Tambahan View (`database/02_views.sql` & `sigra_3nf_mysql.sql`):**
   * Pertahankan `vw_stok_gudang_ringkasan` agar tetap kompatibel, tambahkan filter `AND (b.tgl_kedaluwarsa IS NULL OR b.tgl_kedaluwarsa >= CURDATE())` pada penjumlahan stok `'tersedia'` (agar batch lewat tanggal tidak terhitung tersedia meski cron belum berjalan).
   * Tambahkan view `vw_batch_hampir_kedaluwarsa` (untuk dokumentasi UAS & query MySQL langsung):
     ```sql
     CREATE VIEW vw_batch_hampir_kedaluwarsa AS
     SELECT
       b.id_batch,
       b.id_gudang,
       g.nama_gudang,
       b.id_komoditas,
       k.nama_komoditas,
       s.nama_satuan,
       b.jumlah_sisa,
       b.tgl_kedaluwarsa,
       DATEDIFF(b.tgl_kedaluwarsa, CURDATE()) AS sisa_hari,
       CAST(ps.nilai_pengaturan AS UNSIGNED) AS ambang_hari,
       CASE
         WHEN DATEDIFF(b.tgl_kedaluwarsa, CURDATE()) < 0 THEN 'kedaluwarsa'
         ELSE 'hampir_kedaluwarsa'
       END AS jenis_peringatan
     FROM batch_stok b
     JOIN gudang g ON g.id_gudang = b.id_gudang
     JOIN komoditas k ON k.id_komoditas = b.id_komoditas
     JOIN satuan s ON s.id_satuan = k.id_satuan
     JOIN pengaturan_sistem ps ON ps.kunci_pengaturan = 'ambang_hampir_kedaluwarsa_hari'
     WHERE g.is_aktif = 1
       AND b.status IN ('tersedia', 'kedaluwarsa')
       AND b.jumlah_sisa > 0
       AND b.tgl_kedaluwarsa IS NOT NULL
       AND DATEDIFF(b.tgl_kedaluwarsa, CURDATE()) <= CAST(ps.nilai_pengaturan AS UNSIGNED);
     ```
2. **Opsional Nilai Tambah UAS (`database/03_procedures.sql` / `04_triggers.sql`):**
   * `03_procedures.sql`: Stored procedure `sp_cek_peringatan_stok(IN p_id_gudang VARCHAR(10))` yang mengembalikan 2 result set (stok menipis & hampir kedaluwarsa) untuk demonstrasi SQL langsung.
   * Tidak ada perubahan struktur tabel inti — seluruh kolom yang dibutuhkan (`ambang_menipis`, `pengaturan_sistem`, `notifikasi`, `audit_log`) sudah tersedia di `01_schema.sql`.

### 2.3 Desain Backend (`backend/src/`)

#### A. Service Baru: `services/stockAlertService.js`
Single source of truth untuk logika **BR-17** & **BR-18** (dipakai oleh `gudangService`, `adminRoutes`, dan `sigraService`):

1. `getNearExpiryThresholdDays(db)` — membaca `pengaturan_sistem` (`'ambang_hampir_kedaluwarsa_hari'`, fallback `30`).
2. `computeStockAlerts(db, { idGudang = null, todayStr = todayDateStr() })` — mengembalikan:
   ```js
   {
     ambang_hampir_kedaluwarsa_hari: 30,
     lowStock: [ /* per (id_gudang, id_komoditas) dengan total_stok_tersedia <= ambang_menipis */ ],
     nearExpiry: [ /* per id_batch: status='tersedia', jumlah_sisa>0, 0 <= days_left <= ambang */ ],
     expiredPendingDisposal: [ /* per id_batch: status='kedaluwarsa' atau days_left < 0, jumlah_sisa>0 */ ],
     summary: {
       low_stock_count,
       near_expiry_count,
       expired_count,
       affected_warehouses_count,
       total_alerts,
     }
   }
   ```
   * Menggunakan parameter `idGudang` opsional: jika diisi (`petugas_gudang`), query difilter `WHERE g.id_gudang = ? AND g.is_aktif = 1`. Jika `null` (`admin`), mencakup seluruh `g.is_aktif = 1`.
   * Perhitungan `days_left` dilakukan di JavaScript (`daysUntil`) agar 100% identik di MySQL dan SQLite.
3. `evaluateAndNotifyStockAlerts(tx, { idGudang, idKomoditas = null, triggerSource = 'stok_berubah' })`:
   * Mengambil seluruh petugas gudang aktif di `idGudang` + seluruh admin aktif.
   * **Strategi Deduplikasi:** sebelum insert notifikasi untuk penerima `id_akun_penerima`, cek apakah sudah ada row `notifikasi` dengan `jenis_notifikasi = 'peringatan_stok'`, `is_dibaca = 0`, `DATE(waktu_kirim) = hari_ini` (atau `waktu_kirim LIKE 'YYYY-MM-DD%'` agar kompatibel SQLite & MySQL), dan pesan mengandung kunci unik seperti `[GDG-04][KMD-10]` atau `[GDG-01][BTH-003]`. Jika sudah ada, **skip**.
   * Menjaga pesan singkat, jelas, dan actionable:
     * Menipis: `[GDG-04][KMD-10] Stok menipis di Gudang Logistik Wilayah Banjarmasin: Paket Kebersihan Keluarga tersisa 15 paket (ambang 80).`
     * Hampir kedaluwarsa: `[GDG-01][BTH-003] Batch hampir kedaluwarsa di Gudang Induk BPBD Kalimantan Timur: Mie Instan sisa 192 dus, kedaluwarsa 2027-01-05 (17 hari lagi).`
4. `updateCommodityThreshold(adminUser, idKomoditas, ambangMenipis)`:
   * Transaksi ACID: update `komoditas.ambang_menipis`, tulis `audit_log` (nilai lama → nilai baru), lalu panggil `evaluateAndNotifyStockAlerts` untuk semua gudang aktif.
5. `updateNearExpirySetting(adminUser, days)`:
   * Transaksi ACID: update `pengaturan_sistem` (`nilai_pengaturan`, `diubah_oleh`, `diperbarui_pada`), tulis `audit_log`, lalu panggil `evaluateAndNotifyStockAlerts` untuk semua gudang aktif.

#### B. Service Baru: `services/notificationService.js`
* `getMyNotifications(user, { unreadOnly, jenis, limit })` — selalu terikat `id_akun_penerima = user.id_akun`.
* `markNotificationRead(user, idNotifikasi)` — validasi kepemilikan `id_akun_penerima = user.id_akun`.
* `markAllNotificationsRead(user, jenis = null)`.

#### C. Kontrak API & Otorisasi

| Method | Path | Akses | Keterangan |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/gudang/alerts` | `petugas_gudang` | Daftar alert stok khusus gudang sendiri (filter `type`, `category`, `search`). |
| `GET` | `/api/admin/stock-alerts` | `admin` | Daftar alert stok lintas seluruh gudang aktif (filter `id_gudang`, `type`, `category`, `search`) + daftar komoditas & setting ambang. |
| `PATCH` | `/api/admin/commodities/:id/threshold` | `admin` | Body: `{ ambang_menipis: number (>= 0) }`. Update + audit + re-evaluasi alert. |
| `PATCH` | `/api/admin/settings/near-expiry` | `admin` | Body: `{ ambang_hampir_kedaluwarsa_hari: number (1..365) }`. Update + audit + re-evaluasi alert. |
| `GET` | `/api/notifications` | `admin`, `petugas_gudang` *(atau semua akun login untuk miliknya sendiri)* | Daftar notifikasi milik akun aktif + `unread_count`. |
| `PATCH` | `/api/notifications/:id/read` | Akun pemilik notifikasi | Tandai 1 notifikasi sudah dibaca. |
| `PATCH` | `/api/notifications/read-all` | Akun pemilik notifikasi | Tandai semua notifikasi sudah dibaca (opsional filter `jenis`). |

*Semua endpoint baru wajib menggunakan `requireAuth` & `requireRole` dari [backend/src/middlewares/authMiddleware.js](backend/src/middlewares/authMiddleware.js).*

#### D. Validasi Zod (`backend/src/validators/sigraValidators.js`)
Tambahkan:
* `commodityThresholdSchema`: `{ ambang_menipis: z.coerce.number().int().min(0, 'Ambang tidak boleh negatif').max(1000000) }`
* `nearExpirySettingSchema`: `{ ambang_hampir_kedaluwarsa_hari: z.coerce.number().int().min(1, 'Minimal 1 hari').max(365, 'Maksimal 365 hari') }`

#### E. Integrasi ke Titik Mutasi Eksisting
* `gudangService.js`:
  * `getGudangDashboard` → gunakan `computeStockAlerts` agar perhitungan seragam.
  * `syncExpiredBatchesForWarehouse` → setelah menandai batch expired, panggil `evaluateAndNotifyStockAlerts` (stok tersedia bisa turun di bawah ambang).
  * `recordIncomingBatch` → setelah insert batch baru, panggil `evaluateAndNotifyStockAlerts` (jika batch donasi/pengadaan langsung hampir kedaluwarsa).
  * `createDistributionOrTransfer` → ganti blok inline baris 803–822 dengan panggilan `evaluateAndNotifyStockAlerts` (mendapatkan deduplikasi + notifikasi ke **seluruh** petugas gudang terkait, bukan hanya pengirim).
  * `recordStockAdjustment` → setelah disposal/koreksi, panggil `evaluateAndNotifyStockAlerts`.
* `sigraService.js`:
  * Perbaiki baris 380 agar status `menipis` di `/api/overview` dihitung dari **total stok per `(id_gudang, id_komoditas)`**, bukan sisa 1 batch tunggal.

### 2.4 Desain UI / Frontend (`frontend/src/`)

Selaras dengan [docs/DESIGN.md](docs/DESIGN.md) (*misty pale-grey*, *forest ink* `#10291a`, *electric lime* `#c6f35c`, *amber* `#d97706`, *crimson* `#d93829`, `Inter Tight` + `JetBrains Mono`):

#### A. Komponen Baru Reusable
1. `frontend/src/api/alertApi.js` — wrapper Axios untuk `/admin/stock-alerts`, `/admin/commodities/:id/threshold`, `/admin/settings/near-expiry`, `/gudang/alerts`, dan `/notifications`.
2. `frontend/src/components/StockAlertsPanel.vue` — panel modular yang dipakai di **Admin** (mode `scope="all"`) dan dapat digunakan ulang di **Gudang** (mode `scope="warehouse"`):
   * **Header KPI Strip (3 kartu):**
     * *Stok Menipis* (`#d97706` amber)
     * *Hampir Kedaluwarsa (`≤ N hari`)* (`#d97706` / `#d93829` bila `≤ 7 hari`)
     * *Kedaluwarsa (Wajib Disposal)* (`#d93829` crimson)
   * **Filter Bar:** Chip/tab jenis alert (`Semua`, `Stok Menipis`, `Hampir Kedaluwarsa`, `Kedaluwarsa`), dropdown Gudang (khusus admin), dropdown Kategori, dan kolom pencarian.
   * **Tabel/Kartu Alert:** Badge status mono, informasi gudang/komoditas/batch, angka stok `sisa / ambang`, sisa hari kedaluwarsa (`tabular-nums`), dan tombol aksi kontekstual (`Lihat Batch FEFO`, `Catat Disposal`, atau `Atur Ambang` untuk admin).
   * **Empty State:** Kartu tenang saat seluruh gudang berada dalam status aman.
3. `frontend/src/components/NotificationBell.vue` — tombol lonceng dengan badge angka unread (`--lime` / `#d93829`) + popover daftar notifikasi `peringatan_stok` (dan lainnya) dengan tombol *"Tandai dibaca"* dan *"Tandai semua dibaca"*.
4. `frontend/src/components/ThresholdSettingsModal.vue` *(khusus Admin)* — modal/drawer untuk mengubah:
   * `ambang_hampir_kedaluwarsa_hari` (global)
   * `ambang_menipis` per komoditas (tabel ringkas inline edit + tombol Simpan per baris).

#### B. Integrasi ke Halaman
* **`GudangPage.vue`:**
  * Pasang `NotificationBell.vue` di header bar.
  * Tingkatkan banner alert yang sudah ada agar memiliki aksi klik → langsung memfilter tab stok FEFO (`status=hampir_kedaluwarsa` / `status=menipis`) atau membuka modal disposal untuk batch `kedaluwarsa`.
  * Sinkronkan badge unread notifikasi setelah mutasi stok berhasil.
* **`DashboardPage.vue` (Admin):**
  * Untuk `peran === 'admin'`, tampilkan `NotificationBell.vue` di navbar serta bagian utama **Peringatan Stok Lintas Gudang** (`StockAlertsPanel` dengan `scope="all"`) dan tombol **Atur Ambang** (`ThresholdSettingsModal`).
  * Untuk `peran === 'warga_donatur'`, **tidak** menampilkan panel peringatan stok maupun tombol pengaturan ambang (BR-18).

### 2.5 Risiko & Mitigasi

| Risiko | Mitigasi |
| :--- | :--- |
| Spam notifikasi saat gudang aktif melakukan banyak transaksi pada stok menipis | Deduplikasi dengan tag `[GDG-XX][KMD-XX]` / `[GDG-XX][BTH-XXX]` dan pengecekan `is_dibaca = 0` di tanggal yang sama. |
| Perbedaan zona waktu/tanggal acuan antara `sigraService.js` (`REF_DATE`) dan `gudangService.js` (`new Date()`) | Gunakan helper tunggal `todayDateStr()` di `auditHelper.js` untuk `stockAlertService.js`; dokumentasikan apakah demo memakai tanggal sistem atau override env `SIGRA_TODAY`. |
| Inkonsistensi query `DATEDIFF` / `CURDATE` di SQLite vs MySQL | Di layer Node (`stockAlertService.js`), semua kalkulasi sisa hari memakai `daysUntil()` JS; fungsi SQL spesifik MySQL hanya dipakai di `database/02_views.sql` & `03_procedures.sql`. |

---

## 3. Task Breakdown (Rencana Eksekusi)

Urutan eksekusi disusun agar setiap fase dapat diverifikasi secara bertahap.

### Fase 1 — Database & Views
- [x] **T1.1** Perbarui `vw_stok_gudang_ringkasan` di [database/02_views.sql](database/02_views.sql) agar mengecualikan batch yang sudah lewat `tgl_kedaluwarsa` dari perhitungan stok tersedia.
- [x] **T1.2** Tambahkan view `vw_batch_hampir_kedaluwarsa` di [database/02_views.sql](database/02_views.sql).
- [x] **T1.3** *(Opsional UAS)* Tambahkan stored procedure `sp_cek_peringatan_stok` di [database/03_procedures.sql](database/03_procedures.sql).
- [x] **T1.4** Sinkronkan perubahan SQL ke [database/sigra_3nf_mysql.sql](database/sigra_3nf_mysql.sql).

### Fase 2 — Backend Core Logic & API
- [x] **T2.1** Tambahkan `commodityThresholdSchema` dan `nearExpirySettingSchema` di [backend/src/validators/sigraValidators.js](backend/src/validators/sigraValidators.js).
- [x] **T2.2** Buat `backend/src/services/stockAlertService.js` (`getNearExpiryThresholdDays`, `computeStockAlerts`, `evaluateAndNotifyStockAlerts` dengan deduplikasi, `updateCommodityThreshold`, `updateNearExpirySetting`).
- [x] **T2.3** Buat `backend/src/services/notificationService.js` (`getMyNotifications`, `markNotificationRead`, `markAllNotificationsRead`).
- [x] **T2.4** Buat route baru:
  - `backend/src/routes/adminAlertRoutes.js` (mount di `/api/admin` dengan `requireAuth, requireRole('admin')`): `GET /stock-alerts`, `PATCH /commodities/:id/threshold`, `PATCH /settings/near-expiry`.
  - `backend/src/routes/notificationRoutes.js` (mount di `/api/notifications` dengan `requireAuth`): `GET /`, `PATCH /:id/read`, `PATCH /read-all`.
  - Tambahkan `GET /api/gudang/alerts` di [backend/src/routes/gudangRoutes.js](backend/src/routes/gudangRoutes.js).
- [x] **T2.5** Daftarkan route baru di [backend/src/index.js](backend/src/index.js).
- [x] **T2.6** Integrasikan `computeStockAlerts` dan `evaluateAndNotifyStockAlerts` ke [backend/src/services/gudangService.js](backend/src/services/gudangService.js) (`getGudangDashboard`, `syncExpiredBatchesForWarehouse`, `recordIncomingBatch`, `createDistributionOrTransfer`, `recordStockAdjustment`).
- [x] **T2.7** Perbaiki perhitungan status `menipis` di [backend/src/services/sigraService.js](backend/src/services/sigraService.js) agar berbasis total stok per `(id_gudang, id_komoditas)` sesuai BR-17.

### Fase 3 — Frontend API & Komponen
- [x] **T3.1** Buat `frontend/src/api/alertApi.js` (helper API alert gudang, admin, ubah ambang, dan notifikasi).
- [x] **T3.2** Buat `frontend/src/components/NotificationBell.vue` (lonceng header + badge unread + popover + aksi tandai dibaca).
- [x] **T3.3** Buat `frontend/src/components/StockAlertsPanel.vue` (KPI strip, filter, tabel/kartu alert, empty state, tombol aksi kontekstual).
- [x] **T3.4** Buat `frontend/src/components/ThresholdSettingsModal.vue` (ubah ambang global hampir kedaluwarsa & ambang menipis per komoditas).
- [x] **T3.5** Integrasikan `NotificationBell.vue` dan aksi klik alert → filter/disposal ke [frontend/src/pages/GudangPage.vue](frontend/src/pages/GudangPage.vue).
- [x] **T3.6** Integrasikan `NotificationBell.vue`, `StockAlertsPanel.vue` (`scope="all"`), dan `ThresholdSettingsModal.vue` ke [frontend/src/pages/DashboardPage.vue](frontend/src/pages/DashboardPage.vue) khusus untuk peran `admin` (pastikan tersembunyi untuk `warga_donatur`).

### Fase 4 — Verifikasi & Dokumentasi
- [x] **T4.1** Uji **AC-01 s.d. AC-03** (batas tepat `<= ambang_menipis`, `<= ambang_hampir_kedaluwarsa_hari`, `NULL`, dan `< 0` hari).
- [x] **T4.2** Uji **AC-04** (isolasi peran: `petugas_gudang` hanya gudangnya, `admin` semua gudang aktif, `petugas_posko` & `warga_donatur` ditolak `403`).
- [x] **T4.3** Uji **AC-05** (deduplikasi notifikasi saat 2 distribusi beruntun pada komoditas menipis).
- [x] **T4.4** Uji **AC-06** (admin ubah ambang → cek `audit_log` + perubahan tampilan di dashboard admin & gudang).
- [x] **T4.5** Uji build frontend (`npm run build`) dan perbarui [docs/struktur.docs](docs/struktur.docs) dengan file-file baru.
