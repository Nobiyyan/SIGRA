# Spesifikasi Fitur: Aktor Warga / Donatur (`SPEC_WARGA_DONATUR.md`)

> **Kode Fitur:** `SIGRA-ACTOR-WARGA-DONATUR`  
> **Aktor:** `warga_donatur` (termasuk akses baca publik untuk pengunjung belum login pada data transparansi, peta, dan pelacakan donasi)  
> **Status:** Draft Perencanaan — Siap Dieksekusi  
> **Dokumen Terkait:** [docs/DESIGN.md](docs/DESIGN.md), [database/01_schema.sql](database/01_schema.sql), [database/02_views.sql](database/02_views.sql), [SPEC_PERINGATAN_STOK.md](SPEC_PERINGATAN_STOK.md)

---

## 0. Konteks & Gap Analysis (Kondisi Saat Ini)

Berdasarkan kondisi repo saat ini, sebagian pondasi sudah tersedia dan **akan dimanfaatkan ulang tanpa mengubah modul lain yang tidak relevan**:

| Lapisan | Sudah Tersedia | Yang Perlu Ditambahkan |
| :--- | :--- | :--- |
| **Database** | Tabel lengkap: `bencana`, `gudang`, `posko`, `akun`, `komoditas`, `donasi`, `batch_stok`, `permintaan_posko`, `distribusi`, `distribusi_detail_batch`, `konfirmasi_penerimaan`, `data_pengungsi`, `laporan_warga`, `notifikasi`, `audit_log`. View: `vw_stok_gudang_ringkasan`, `vw_pengungsi_terbaru`, `vw_transparansi_publik`, `vw_lacak_donasi_publik`. | Tidak perlu tabel baru. Cukup query agregat pada service (atau opsional view kontak posko & bukti donasi). |
| **Backend** | `GET /api/overview` (publik), `POST /api/donations` (`warga_donatur`), `/api/auth/login`, `/api/auth/register`, `/api/auth/me`, `/api/notifications` (`GET`, `PATCH /:id/read`, `PATCH /read-all`), `requireAuth` & `requireRole` di `authMiddleware.js`, `httpError.js`. | Endpoint terpusat `/api/warga/*` (dan publik `/api/public/*` atau reuse `/api/overview`) untuk: detail bencana aktif, ringkasan agregat & kebutuhan mendesak posko, cari posko terdekat, lacak donasi per kode (publik + anonim), riwayat donasi saya, bukti penerimaan donasi, filter & ekspor laporan transparansi (CSV), ajukan & riwayat laporan warga, serta `PATCH /api/auth/profile` untuk ubah profil. |
| **Frontend** | `LandingPage.vue`, `PetaKalimantanPage.vue` (peta 2D/3D + marker status stok + `SigraPanels.vue`), `LoginPage.vue`, `RegisterPage.vue`, `AppShell.vue`, `AppModal.vue`, `StatusBadge.vue`, `NotificationBell.vue`, `stores/auth.js`. | Halaman operasional `/dashboard` ([DashboardPage.vue](frontend/src/pages/DashboardPage.vue)) masih placeholder `"Segera hadir"`. Perlu dibangun layout & sub-halaman/tab lengkap untuk `warga_donatur` memakai `AppShell.vue` yang sudah ada (seperti pola `/admin`). |

---

## 1. Requirements

### 1.1 Functional Requirements (FR)

Seluruh poin pada permintaan dikelompokkan ke dalam 13 FR berikut:

| ID | Fitur | Deskripsi Requirement | Akses |
| :--- | :--- | :--- | :--- |
| **FR-01** | Lihat bencana aktif | Menampilkan daftar bencana aktif (`aktif`, `tanggap darurat`, `pemulihan`) lengkap dengan nama, jenis, lokasi, tanggal mulai, status, serta jumlah posko aktif terkait. | Publik & Warga |
| **FR-02** | Peta persebaran publik | Menampilkan titik gudang dan posko di peta 2D/3D dengan warna status stok (`aman`, `menipis`, `kritis`), termasuk integrasi tautan langsung ke [PetaKalimantanPage.vue](frontend/src/pages/PetaKalimantanPage.vue) (`/peta`). | Publik & Warga |
| **FR-03** | Ringkasan stok & distribusi per posko | Menampilkan ringkasan **agregat** per posko (total permintaan, total tersalur/diterima baik, persentase pemenuhan, status stok, total pengungsi & kelompok rentan agregat) **tanpa data pribadi pengungsi** (tanpa NIK/nama). | Publik & Warga |
| **FR-04** | Kebutuhan mendesak posko | Menampilkan daftar permintaan posko yang belum terpenuhi (`status IN ('diajukan', 'disetujui', 'dipenuhi sebagian')` dan `defisit > 0`), diurutkan berdasarkan skor prioritas/defisit, dengan filter bencana & posko serta tombol pintas *"Donasikan"*. | Publik & Warga |
| **FR-05** | Ajukan donasi | Form pengajuan donasi oleh `warga_donatur`: pilih bencana aktif, komoditas, jumlah (`> 0`), perkiraan kedaluwarsa (wajib bila komoditas `punya_kedaluwarsa = 1`), tujuan (posko tertentu atau `Umum / Prioritas BPBD`), jadwal antar (`>= hari ini`), dan opsi **donasi anonim** (`is_anonim`). Menghasilkan `kode_donasi` unik. | `warga_donatur` |
| **FR-06** | Lacak donasi lewat kode | Pencarian status donasi berdasarkan `kode_donasi` dengan stepper 5 tahap: `diajukan → diverifikasi → masuk gudang → didistribusikan → diterima posko` (serta status terminal `ditolak` / `dibatalkan` beserta alasan penolakan bila ada). Identitas donatur disamarkan menjadi `'Hamba Allah (Anonim)'` bila `is_anonim = 1`. | Publik & Warga |
| **FR-07** | Riwayat donasi milik sendiri | Daftar seluruh donasi milik akun `warga_donatur` yang sedang login (`id_donatur = req.user.id_akun`), menampilkan kode, komoditas, jumlah, tujuan preferensi/alokasi, jadwal antar, status, catatan pengalihan/tolak, serta opsi batal jika status masih `diajukan`. | `warga_donatur` |
| **FR-08** | Bukti penerimaan donasi | Menampilkan dokumen/kartu **Bukti Penerimaan Donasi** (siap cetak via `window.print()`) yang terbentuk dari relasi `donasi → batch_stok → distribusi_detail_batch → distribusi → konfirmasi_penerimaan` di posko tujuan (nomor surat jalan, tanggal terima, nama posko penerima, jumlah diterima kondisi baik/rusak, catatan kondisi). | `warga_donatur` (pemilik) / Publik via kode (tanpa data pribadi donatur anonim) |
| **FR-09** | Laporan transparansi publik | Menampilkan total **masuk** (donasi terverifikasi & stok masuk), **tersalur** (ke posko), dan **sisa** (stok tersedia) per **komoditas** dan per **bencana**. Mendukung filter (`id_bencana`, `id_kategori`, kata kunci) dan tombol **unduh CSV** (UTF-8 BOM agar rapi di Excel). | Publik & Warga |
| **FR-10** | Laporan warga | Form untuk melaporkan posko yang kekurangan atau wilayah yang belum menerima bantuan (`id_bencana`, `id_posko` opsional, `lokasi_wilayah`, `jenis_masalah`, `deskripsi`), dibatasi kuota harian dari `pengaturan_sistem.batas_laporan_warga_per_hari` (default `5`/hari/akun). Menampilkan daftar & status laporan milik sendiri (`diterima`, `diproses`, `selesai`) beserta tanggapan admin. | `warga_donatur` |
| **FR-11** | Cari posko terdekat | Pencarian posko aktif berdasarkan kata kunci/wilayah atau koordinat pengguna (input lokasi/GPS browser opsional dengan perhitungan jarak Haversine), menampilkan **nama, alamat, kontak petugas posko (`no_telepon` akun petugas posko aktif bila tersedia), jarak (km), status stok, dan daftar kebutuhan mendesak**. | Publik & Warga |
| **FR-12** | Notifikasi perubahan status | Menampilkan notifikasi in-app (`notifikasi` milik `req.user.id_akun`) untuk perubahan status donasi (`status_donasi`, `pengalihan_donasi`) maupun laporan warga (`status_laporan`), lengkap dengan badge unread dan fitur tandai dibaca (memanfaatkan `/api/notifications` & `NotificationBell.vue` / `AppShell.vue`). | `warga_donatur` |
| **FR-13** | Akun dan profil | Daftar akun donatur baru (`POST /api/auth/register`), login (`POST /api/auth/login`), **ubah profil** (`nama_lengkap`, `no_telepon`, opsional ganti kata sandi), dan **opsi donasi anonim** (toggle `is_anonim` saat mengajukan donasi; default dapat disimpan di preferensi klien). | Publik (daftar/login) & `warga_donatur` (ubah profil) |

### 1.2 Non-Functional Requirements (NFR)

* **Privasi Data:**
  * Data pengungsi publik **selalu agregat** (`dewasa`, `anak`, `bayi`, `lansia`, `total`); tidak pernah menampilkan data pribadi individu.
  * Donasi dengan `is_anonim = 1` **tidak pernah** membocorkan nama/email/telepon donatur ke endpoint publik (`/lacak`, `/transparansi`, `/bukti`).
  * Nomor kontak posko hanya menampilkan `no_telepon` petugas posko aktif untuk keperluan koordinasi bantuan, tanpa menampilkan email/password.
* **Otorisasi & Isolasi:**
  * Endpoint mutasi dan riwayat pribadi wajib melewati `requireAuth` & `requireRole('warga_donatur')` dari [authMiddleware.js](backend/src/middlewares/authMiddleware.js).
  * Warga hanya dapat melihat/membatalkan donasi miliknya sendiri dan melihat laporan warga miliknya sendiri.
* **Transaksi & Audit:** Pengajuan donasi, pembatalan donasi, pembuatan laporan warga, dan perubahan profil dijalankan dengan transaksi ACID (`withTransaction`) dan dicatat ke `audit_log`.
* **Kompatibilitas Dual-DB:** Query SQL wajib kompatibel dengan **MySQL 8.0+** dan **SQLite 3** fallback (perhitungan jarak Haversine & tanggal dilakukan di Node.js).
* **Konsistensi UI:** Mengikuti token [docs/DESIGN.md](docs/DESIGN.md) dan memanfaatkan kembali komponen `AppShell.vue`, `AppModal.vue`, `StatusBadge.vue`, serta `NotificationBell.vue` tanpa mengubah halaman admin, gudang, atau posko.

### 1.3 Acceptance Criteria (AC)

1. **AC-01 (Bencana Aktif & Peta):** Daftar bencana aktif tidak menampilkan bencana berstatus `'selesai'` kecuali diminta filter; peta menampilkan titik gudang & posko dengan status `aman`/`menipis`/`kritis`.
2. **AC-02 (Agregat Tanpa PII):** Response ringkasan posko dan kebutuhan mendesak tidak mengandung field pribadi pengungsi (hanya agregat angka).
3. **AC-03 (Ajukan Donasi & Anonim):** Donasi dengan `is_anonim = 1` berhasil dibuat dan menghasilkan `kode_donasi`; saat dilacak lewat `/api/public/donations/track/:kode`, `nama_donatur_publik` bernilai `'Hamba Allah (Anonim)'`.
4. **AC-04 (Validasi Donasi):** Pengajuan donasi dengan `jumlah <= 0`, komoditas ber-kedaluwarsa tanpa `perkiraan_kedaluwarsa`, atau `jadwal_antar` di masa lalu ditolak dengan `400 Bad Request`.
5. **AC-05 (Bukti Penerimaan Donasi):** Donasi berstatus `'diterima posko'` (atau sudah memiliki `konfirmasi_penerimaan` lewat batch-nya) mengembalikan detail surat jalan, posko tujuan, tanggal terima, jumlah baik & rusak. Donasi yang belum diterima mengembalikan status `tersedia: false` dengan pesan informatif.
6. **AC-06 (Transparansi & CSV):** Filter `id_bencana` dan `id_kategori` mengubah total masuk/tersalur/sisa secara akurat; endpoint/tombol unduh CSV menghasilkan file valid yang bisa dibuka di Excel.
7. **AC-07 (Kuota Laporan Warga):** Jika akun sudah mengirim laporan sebanyak `batas_laporan_warga_per_hari` pada hari yang sama, pengiriman berikutnya ditolak `429 Too Many Requests` / `400` dengan pesan jelas.
8. **AC-08 (Posko Terdekat):** Jika parameter `lat` & `lng` diberikan, daftar posko terurut dari jarak terdekat (`jarak_km` naik) lengkap dengan alamat, kontak posko, dan daftar kebutuhan mendesak.
9. **AC-09 (Ubah Profil):** Warga dapat memperbarui `nama_lengkap` dan `no_telepon` (dan opsional password dengan validasi password lama), perubahan tersimpan di DB dan tercermin di `authStore`.
10. **AC-10 (Regresi Minimal):** Halaman `/admin`, `/gudang`, `/posko`, `/peta`, dan `/` tetap berjalan normal tanpa perubahan perilaku yang tidak relevan.

### 1.4 Out of Scope

* Pembayaran uang / donasi tunai (payment gateway).
* Unggah file foto/lampiran laporan warga (skema `laporan_warga` saat ini berbasis teks).
* Panel tindak lanjut laporan warga di sisi Admin (tetap mengikuti cakupan aktor Admin yang ada; jika diperlukan bisa jadi task terpisah).

---

## 2. Design Fitur

### 2.1 Arsitektur & Ruang Lingkup File (Minimal Touch)

Agar **tidak mengubah hal yang tidak relevan**, fitur ini dipisahkan ke modul sendiri:

* **Backend (baru + minimal edit):**
  * Baru: `backend/src/services/wargaService.js`
  * Baru: `backend/src/routes/wargaRoutes.js` (mount di `/api/warga` untuk endpoint privat `warga_donatur` dan `/api/public` atau sub-path publik)
  * Edit minimal: `backend/src/validators/sigraValidators.js` (tambahkan schema Zod untuk profil, laporan warga, dan filter), `backend/src/index.js` (mount route baru), `backend/src/services/authService.js` + `backend/src/routes/authRoutes.js` (tambah `updateProfil` / `PATCH /api/auth/profile`), `backend/src/routes/sigraRoutes.js` (tetap menjaga `GET /overview` & `POST /donations` kompatibel).
* **Frontend (baru + minimal edit):**
  * Baru: `frontend/src/api/wargaApi.js`
  * Baru: `frontend/src/pages/warga/WargaLayout.vue` (memakai `AppShell.vue` seperti `AdminLayout.vue`)
  * Baru: sub-halaman ringkas di `frontend/src/pages/warga/`:
    * `RingkasanPage.vue` — Bencana aktif, highlight kebutuhan mendesak, ringkasan agregat posko, pintasan ke Peta 2D/3D (`/peta`)
    * `PoskoTerdekatPage.vue` — Pencarian posko terdekat (Haversine via GPS opsional / filter wilayah), alamat, kontak petugas posko, & kebutuhan mendesak
    * `DonasiPage.vue` — Form Ajukan Donasi (termasuk opsi anonim & prefill dari kebutuhan mendesak), Riwayat Donasi milik sendiri, tombol batalkan (`diajukan`)
    * `LacakDonasiPage.vue` — Lacak kode donasi (stepper 5 tahap) + modal **Bukti Penerimaan Donasi** siap cetak
    * `TransparansiPage.vue` — Laporan transparansi publik (filter bencana & kategori, agregat masuk/tersalur/sisa, tombol **Unduh CSV**)
    * `LaporanWargaPage.vue` — Form kirim laporan warga (indikator kuota harian) + daftar status laporan milik sendiri
    * `ProfilPage.vue` — Ubah nama, no. telepon, ganti kata sandi opsional, preferensi default donasi anonim
  * Edit minimal: `frontend/src/router/index.js` (arahkan `/dashboard` ke `WargaLayout.vue` dengan child routes, tetap menjaga guard peran lainnya).
  * **Tidak disentuh:** `pages/admin/*`, `GudangPage.vue`, `PoskoPage.vue`, `LandingPage.vue`, `PetaKalimantanPage.vue`, `KalimantanMap2D.vue`, `KalimantanMap3D.vue`.

### 2.2 Kontrak API

#### A. Endpoint Publik (bisa diakses tanpa login maupun oleh `warga_donatur`)

| Method | Path | Query / Body | Output Utama |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/warga/public/bencana-aktif` | `?includeSelesai=false` | Daftar bencana aktif + jumlah posko aktif & total pengungsi agregat. |
| `GET` | `/api/warga/public/posko` | `?lat=&lng=&id_bencana=&q=` | Daftar posko aktif (terurut `jarak_km` jika `lat`/`lng` valid), alamat, `kontak_posko`, status stok, pemenuhan %, agregat pengungsi, dan `kebutuhan_mendesak`. |
| `GET` | `/api/warga/public/kebutuhan-mendesak` | `?id_bencana=&id_posko=&q=` | Permintaan belum terpenuhi dengan `defisit > 0`, info posko, bencana, komoditas, satuan. |
| `GET` | `/api/warga/public/donations/track/:kode` | — | Data dari `vw_lacak_donasi_publik` + array timeline 5 tahap + alasan tolak/catatan pengalihan + `bukti_tersedia`. |
| `GET` | `/api/warga/public/donations/:kode/bukti` | — | Bukti penerimaan donasi dari relasi `donasi → batch_stok → distribusi_detail_batch → distribusi → konfirmasi_penerimaan` (nama donatur disamarkan bila `is_anonim = 1`). |
| `GET` | `/api/warga/public/transparansi` | `?id_bencana=&id_kategori=&q=` | Agregat `total_masuk`, `total_tersalur`, `total_sisa` per komoditas dan per bencana. |
| `GET` | `/api/warga/public/transparansi/export` | `?id_bencana=&id_kategori=&q=` | File CSV (`text/csv; charset=utf-8`, UTF-8 BOM). |

#### B. Endpoint Privat (`requireAuth`, `requireRole('warga_donatur')`)

| Method | Path | Payload / Query | Keterangan |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/warga/dashboard` | — | Ringkasan akun warga: statistik donasi saya, laporan saya, bencana aktif, kebutuhan mendesak top 5, dan notifikasi terbaru (`notifikasi` milik sendiri). |
| `GET` | `/api/warga/donations` | `?status=&q=` | Riwayat donasi milik `req.user.id_akun` (mengikutsertakan `id_posko_preferensi`, `id_posko_alokasi`, `bukti_tersedia`, `can_cancel`). |
| `POST` | `/api/warga/donations` | `{ id_bencana, id_komoditas, jumlah, perkiraan_kedaluwarsa?, id_posko_preferensi?, is_anonim, jadwal_antar }` | Ajukan donasi (reuse logika validasi dari `sigraService.createDonationInDb` + validasi tanggal kedaluwarsa & bencana aktif). |
| `POST` | `/api/warga/donations/:kode/cancel` | — | Batalkan donasi milik sendiri hanya jika `status === 'diajukan'` + tulis `audit_log`. |
| `GET` | `/api/warga/donations/:kode/bukti` | — | Bukti penerimaan untuk donasi milik sendiri (termasuk nama asli donatur pada cetakan pribadinya bila perlu). |
| `GET` | `/api/warga/laporan` | `?status=` | Riwayat laporan warga milik `req.user.id_akun` + info `kuota_hari_ini` & `batas_harian`. |
| `POST` | `/api/warga/laporan` | `{ id_bencana, id_posko?, lokasi_wilayah, jenis_masalah, deskripsi }` | Buat laporan warga baru (cek kuota harian `batas_laporan_warga_per_hari`, tulis `audit_log`, kirim notifikasi ke admin aktif). |
| `PATCH` | `/api/auth/profile` | `{ namaLengkap, noTelepon?, passwordLama?, passwordBaru? }` | Ubah profil akun login (`requireAuth`), validasi `passwordLama` bila mengganti kata sandi. |

### 2.3 Validasi Zod (`backend/src/validators/sigraValidators.js`)

* `donationCreateSchema` (pastikan ada atau sesuaikan tanpa memutus `sigraRoutes.js`): `id_bencana`, `id_komoditas`, `jumlah` (int `> 0`), `perkiraan_kedaluwarsa` (nullable ISO date), `id_posko_preferensi` (nullable string), `is_anonim` (boolean/0/1), `jadwal_antar` (ISO date `>= hari ini`).
* `laporanWargaCreateSchema`: `id_bencana` (wajib), `id_posko` (opsional/nullable), `lokasi_wilayah` (min 5, max 200), `jenis_masalah` (min 3, max 80), `deskripsi` (min 10, max 1000).
* `updateProfileSchema`: `namaLengkap` (min 3, max 150), `noTelepon` (opsional regex `+62/08...`), `passwordLama` (opsional), `passwordBaru` (opsional min 8).

### 2.4 Alur Data Khusus

1. **Bukti Penerimaan Donasi (FR-08):**
   * Join `donasi d` → `batch_stok bs ON bs.kode_donasi = d.kode_donasi` → `distribusi_detail_batch ddb ON ddb.id_batch = bs.id_batch` → `distribusi dist ON dist.no_surat_jalan = ddb.no_surat_jalan` → `konfirmasi_penerimaan knf ON knf.no_surat_jalan = dist.no_surat_jalan` → `posko p ON p.id_posko = dist.id_posko_tujuan`.
   * Mengembalikan ringkasan penerima (`nama_posko`, `alamat`, `tgl_terima`, `no_surat_jalan`, `jumlah_baik`, `jumlah_rusak`, `catatan_kondisi`, `status_distribusi`).
   * Bila `d.is_anonim = 1` dan diakses via endpoint publik, `nama_donatur` dikembalikan sebagai `'Hamba Allah (Anonim)'`.
2. **Pencarian Posko Terdekat (FR-11):**
   * Formula Haversine di Node.js (`EARTH_RADIUS_KM = 6371`) memakai `posko.latitude` dan `posko.longitude` (tipe `DECIMAL(9,6)`).
   * Kontak posko diambil via `LEFT JOIN akun a ON a.id_posko = p.id_posko AND a.peran = 'petugas_posko' AND a.is_aktif = 1` (hanya `nama_lengkap` & `no_telepon`).
3. **Laporan Transparansi & Ekspor CSV (FR-09):**
   * Menggabungkan `vw_transparansi_publik` + stok tersedia per komoditas (non-expired) sehingga menghasilkan `total_masuk`, `total_tersalur`, dan `total_sisa`.
   * Ekspor CSV menambahkan BOM `\uFEFF` dan melakukan *escape* tanda kutip ganda untuk mencegah CSV injection/kerusakan kolom.
4. **Menu Navigasi `WargaLayout.vue` (via `AppShell.vue`):**
   * `Ringkasan` (`/dashboard`)
   * `Posko Terdekat` (`/dashboard/posko`)
   * `Ajukan & Riwayat Donasi` (`/dashboard/donasi`)
   * `Lacak & Bukti Donasi` (`/dashboard/lacak`)
   * `Transparansi Publik` (`/dashboard/transparansi`)
   * `Laporan Warga` (`/dashboard/laporan`)
   * `Profil Saya` (`/dashboard/profil`)
   * Pintasan ke `Peta 2D/3D` (`/peta`) — langsung menggunakan halaman peta publik yang sudah ada.

---

## 3. Task Breakdown (Rencana Eksekusi)

### Fase 1 — Backend Services & Validasi
- [x] **T1.1** Tambahkan `laporanWargaCreateSchema` dan `updateProfileSchema` (serta cek kompatibilitas `donationCreateSchema`) di [backend/src/validators/sigraValidators.js](backend/src/validators/sigraValidators.js).
- [x] **T1.2** Tambahkan fungsi `updateProfilAkun` di [backend/src/services/authService.js](backend/src/services/authService.js) dan endpoint `PATCH /api/auth/profile` di [backend/src/routes/authRoutes.js](backend/src/routes/authRoutes.js).
- [x] **T1.3** Buat `backend/src/services/wargaService.js` berisi:
  - `getBencanaAktif(filters)`
  - `getPoskoPublikTerdekat(filters)` (Haversine + kontak petugas posko + agregat pengungsi + kebutuhan mendesak)
  - `getKebutuhanMendesak(filters)`
  - `trackDonationByCode(kodeDonasi)` & `getBuktiPenerimaanDonasi(kodeDonasi, viewer)`
  - `getTransparansiPublik(filters)` & `buildTransparansiCsv(filters)`
  - `getMyDonations(user, filters)` & `cancelMyDonation(user, kodeDonasi)`
  - `getMyLaporanWarga(user, filters)` & `createLaporanWarga(user, payload)` (dengan cek kuota `batas_laporan_warga_per_hari` + notifikasi admin)
  - `getWargaDashboard(user)`
- [x] **T1.4** Buat `backend/src/routes/wargaRoutes.js` (memisahkan path `/public/*` dan path terproteksi `requireAuth, requireRole('warga_donatur')`) dan daftarkan di [backend/src/index.js](backend/src/index.js) pada `/api/warga`.

### Fase 2 — Frontend API & Layout
- [x] **T2.1** Buat `frontend/src/api/wargaApi.js` untuk seluruh endpoint publik & privat warga/donatur + helper unduh CSV + `updateProfileApi` di [frontend/src/api/sigraApi.js](frontend/src/api/sigraApi.js) & action `updateProfile` di [frontend/src/stores/auth.js](frontend/src/stores/auth.js).
- [x] **T2.2** Buat `frontend/src/pages/warga/WargaLayout.vue` memakai `AppShell.vue` yang sudah ada (beserta slot notifikasi dari `/api/notifications`).
- [x] **T2.3** Daftarkan child routes `/dashboard/*` pada [frontend/src/router/index.js](frontend/src/router/index.js) untuk `warga_donatur` tanpa mengubah route `/admin`, `/gudang`, `/posko`, atau `/peta`.

### Fase 3 — Frontend Halaman Warga / Donatur
- [x] **T3.1** `frontend/src/pages/warga/RingkasanPage.vue` — Bencana aktif, kartu ringkasan donasi/laporan saya, daftar kebutuhan mendesak teratas, pintasan peta `/peta`.
- [x] **T3.2** `frontend/src/pages/warga/PoskoTerdekatPage.vue` — Pencarian posko terdekat (GPS opsional / filter bencana & teks), alamat, kontak posko, agregat pengungsi, kebutuhan mendesak, dan tombol *"Donasikan ke Posko Ini"*.
- [x] **T3.3** `frontend/src/pages/warga/DonasiPage.vue` — Form pengajuan donasi (dukungan prefill posko/komoditas, validasi kedaluwarsa, opsi anonim) + tabel riwayat donasi milik sendiri + aksi batal (`diajukan`) & pintasan lihat bukti.
- [x] **T3.4** `frontend/src/pages/warga/LacakDonasiPage.vue` — Input/query kode donasi, stepper 5 tahap (`diajukan → diterima posko`), catatan pengalihan/tolak, dan modal **Bukti Penerimaan Donasi** siap cetak (`window.print()`).
- [x] **T3.5** `frontend/src/pages/warga/TransparansiPage.vue` — Filter bencana/kategori/kata kunci, tabel agregat masuk/tersalur/sisa, dan tombol **Unduh CSV**.
- [x] **T3.6** `frontend/src/pages/warga/LaporanWargaPage.vue` — Form laporan warga (sisa kuota harian) + daftar status laporan (`diterima`, `diproses`, `selesai`) beserta tanggapan admin.
- [x] **T3.7** `frontend/src/pages/warga/ProfilPage.vue` — Form ubah profil (`namaLengkap`, `noTelepon`), ganti kata sandi opsional, dan preferensi default donasi anonim.

### Fase 4 — Verifikasi & Dokumentasi
- [x] **T4.1** Syntax check semua file backend baru (`node --check`) & smoke test SQLite untuk **AC-01 s.d. AC-09** (memakai salinan DB sementara di `$env:TEMP` agar DB utama tidak berubah).
- [x] **T4.2** Jalankan `npm run build` di `frontend/` dan pastikan tidak ada error maupun regresi pada route lain.
- [x] **T4.3** Perbarui [docs/struktur.docs](docs/struktur.docs) hanya untuk mencatat file baru warga/donatur.
