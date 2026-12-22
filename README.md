<div align="center">
  <img src="frontend/public/brand/sigra-lockup-horizontal-color.svg" alt="SIGRA Logo" width="280" />
  <h3>Siaga Segera — Sistem Basis Data Manajemen Logistik Tanggap Darurat Bencana</h3>
  <p>
    Platform terpadu manajemen stok per batch (FEFO/FIFO), distribusi prioritas wilayah, peta interaktif 2D/3D, dan transparansi donasi bencana di Indonesia.
  </p>

  <p>
    <img src="https://img.shields.io/badge/Vue-3.5-4FC08D?logo=vuedotjs&logoColor=white" alt="Vue 3" />
    <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/Express-5-10291A?logo=express&logoColor=white" alt="Express 5" />
    <img src="https://img.shields.io/badge/Database-MySQL_8_%7C_SQLite_3NF-00758F?logo=mysql&logoColor=white" alt="MySQL & SQLite" />
    <img src="https://img.shields.io/badge/Map-MapLibre_GL_%2B_Three.js-2F5C0A" alt="MapLibre GL + Three.js" />
  </p>
</div>

---

## Tentang Proyek

**SIGRA (Siaga Segera)** adalah sistem informasi berbasis web dan basis data relasional (3NF) untuk mengoordinasikan logistik tanggap darurat bencana secara cepat, terukur, dan transparan—mulai dari pencatatan barang masuk per batch di gudang, pemeringkatan prioritas posko kritis, pengiriman berbasis masa simpan terdekat (FEFO/FIFO), konfirmasi penerimaan lapangan, hingga pelacakan donasi warga secara publik.

Arsitektur peta dan data dirancang untuk cakupan **seluruh Indonesia**, dengan data studi kasus aktif berfokus pada wilayah **Kalimantan** agar tampilan peta 3D tetap ringan saat dijalankan secara lokal.

---

## Tim Pengembang

> **Proyek UAS Mata Kuliah Basis Data (RL315)**  
> Program Studi Rekayasa Perangkat Lunak — **Kampus UPI di Cibiru, Universitas Pendidikan Indonesia**

| Informasi | Detail |
|---|---|
| **Kelompok / Kelas** | Kelompok 1 — RPL 3B |
| **Dosen Pengampu** | **DIAN ANGGRAINI, S.ST., M.T.** |
| **Anggota 1** | Azka Athallah Asadul Usud |
| **Anggota 2** | Aurel Arta Ghani |
| **Anggota 3** | Muhammad Rayyan Firmansyah |

---

## Fitur Utama Berdasarkan Peran (RBAC)

### 1. Publik & Warga / Donatur (`/`, `/peta`, `/dashboard`)
- **Landing Page Interaktif:** Ringkasan metrik dampak nyata dari database, perbandingan *Sebelum vs Sesudah* dengan diagram aliran data interaktif, dan **Lacak Kode Donasi** tanpa perlu login.
- **Peta Persebaran 2D & 3D Indonesia:** Visualisasi posko (status *Kritis*, *Menipis*, *Aman* beserta skor prioritas 0–100), gudang logistik, dan rute distribusi aktif menggunakan **MapLibre GL** & **Three.js** (100% open-source, tanpa API key berbayar).
- **Portal Warga & Donatur:** Registrasi akun mandiri, pengajuan donasi logistik (opsi anonim), pelacakan status donasi 5 tahap (*Diajukan → Diverifikasi → Masuk Gudang → Didistribusikan → Diterima Posko*), dan pelaporan kondisi lapangan.

### 2. Admin / Koordinator BPBD (`/admin`)
- **Ringkasan Eksekutif:** Pantauan posko kritis, total pengungsi & kelompok rentan, stok menipis, pengiriman berjalan, serta penerimaan bermasalah.
- **Persetujuan & Prioritas Wilayah:** Verifikasi/tolak permintaan posko & donasi warga, serta **Form Penetapan Urutan Prioritas Wilayah** dengan deteksi override & alasan wajib ke audit log.
- **Peringatan Stok & Konfigurasi:** Monitor stok menipis & batch hampir kedaluwarsa di semua gudang, atur ambang menipis per komoditas dan hari kedaluwarsa global.
- **Manajemen Data Master:** CRUD data bencana, gudang & posko (dengan pilih titik peta), akun pengguna, rekap tren pengungsi, dan **Audit Log Aktivitas** lengkap dengan filter tabel/aksi/pelaku/tanggal.

### 3. Petugas Gudang (`/gudang`)
- **Isolasi Data per Gudang:** Terikat pada 1 gudang masing-masing; dilengkapi peta highlight, kapasitas tersisa, dan peringatan stok menipis/hampir kedaluwarsa.
- **Stok Masuk per Batch:** Pencatatan stok dari pengadaan pemerintah atau donasi terverifikasi lengkap dengan validasi kapasitas & tanggal kedaluwarsa.
- **Distribusi Otomatis FEFO/FIFO & Surat Jalan:** Daftar permintaan disetujui terurut sesuai prioritas admin, alokasi otomatis batch kedaluwarsa terdekat (multi-batch), override manual beralasan, transfer antargudang, dan cetak **Surat Jalan** bernomor unik.
- **Penyesuaian & Barang Rusak/Kedaluwarsa:** Penandaan otomatis batch melewati tanggal kedaluwarsa dan form disposal/koreksi beralasan wajib.

### 4. Petugas Posko (`/posko`)
- **Dashboard Pemenuhan Posko:** Persentase pemenuhan kebutuhan posko, status permintaan aktif, dan pantauan pengiriman menuju posko.
- **Permintaan Kebutuhan:** Tambah, ubah, dan batalkan permintaan komoditas (dibatasi status `diajukan` & bencana masih aktif).
- **Konfirmasi Penerimaan:** Input jumlah diterima kondisi **baik** dan **rusak** (immutable setelah disimpan); otomatis menandai status `selisih` & mengirim notifikasi ke admin jika tidak sesuai.
- **Pendataan Pengungsi Berkala:** Pencatatan agregat per kategori (*dewasa, anak, bayi, lansia*) dengan riwayat bertanggal dan penanda otomatis jika data >24 jam belum diperbarui.

---

## Tech Stack

| Layer | Teknologi |
|---|---|
| **Frontend** | Vue 3 (`^3.5`), Vite 8, Tailwind CSS v4, Pinia, Vue Router 5, Axios, GSAP, Lenis, Lucide Icons |
| **Peta & Visualisasi 3D** | MapLibre GL JS (`^6.22`), Three.js (`^0.187`), Leaflet (`^1.9`) — 100% gratis & open-source |
| **Backend** | Node.js ESM, Express 5, Zod (validasi skema), JWT (`jsonwebtoken`), `bcryptjs` |
| **Database** | MySQL 8 (`mysql2`) dengan fallback otomatis ke SQLite 3 (`node:sqlite`, tanpa instalasi tambahan) |

---

## Arsitektur Basis Data (20 Tabel 3NF)

Skema basis data telah dinormalisasi hingga **Third Normal Form (3NF)** beserta Views (`database/02_views.sql`) dan Stored Procedures (`database/03_procedures.sql`):

- **Master & Konfigurasi (8 tabel):** `bencana`, `gudang`, `posko`, `kategori_komoditas`, `satuan`, `komoditas`, `akun`, `pengaturan_sistem`
- **Transaksi Logistik & Posko (8 tabel):** `batch_stok`, `penyesuaian_stok`, `permintaan_posko`, `penetapan_prioritas`, `distribusi`, `distribusi_detail_batch`, `konfirmasi_penerimaan`, `data_pengungsi`
- **Transparansi Warga & Audit (4 tabel):** `donasi`, `laporan_warga`, `audit_log`, `notifikasi`

---

## Struktur Direktori

```text
SIGRA/
├── backend/                  # REST API Express 5 + layanan transaksi ACID
│   ├── src/
│   │   ├── config/           # Koneksi MySQL 8 + fallback SQLite 3NF
│   │   ├── middlewares/      # Autentikasi JWT & otorisasi peran (RBAC)
│   │   ├── routes/           # Route auth, sigra, admin, gudang, posko, warga, notifikasi
│   │   ├── services/         # Logika bisnis FEFO, prioritas, audit log, alert stok
│   │   └── validators/       # Validasi input berbasis Zod
│   └── .env.example
├── frontend/                 # Aplikasi SPA Vue 3 + Vite + Tailwind CSS v4
│   ├── public/               # Favicon & aset brand SIGRA
│   └── src/
│       ├── api/              # Klien Axios per modul
│       ├── components/       # Peta 2D/3D, Logo SIGRA, panel, notifikasi, UI reusable
│       ├── pages/            # Landing, Peta, Login/Daftar, Admin, Gudang, Posko, Warga
│       ├── router/           # Guard autentikasi & isolasi peran
│       └── stores/           # State autentikasi Pinia
├── database/                 # Skema SQL 3NF, views, procedures, seed & SQLite siap pakai
│   ├── 01_schema.sql
│   ├── 02_views.sql
│   ├── 03_procedures.sql
│   ├── 05_seed.sql
│   ├── sigra_3nf_mysql.sql   # Gabungan lengkap siap import MySQL
│   └── sigra_3nf_sqlite.db   # Database SQLite 3NF siap jalan
└── docs/                     # Panduan desain & brand guidelines SIGRA
```

---

## Cara Menjalankan Secara Lokal

### Prasyarat
- **Node.js v22.5+** (disarankan v24 LTS agar `node:sqlite` native aktif)
- **npm**
- *(Opsional)* **MySQL 8 / XAMPP** — jika MySQL tidak dinyalakan, backend otomatis menggunakan `database/sigra_3nf_sqlite.db`.

### 1. Clone Repositori
```bash
git clone https://github.com/Nobiyyan/SIGRA.git
cd SIGRA
```

### 2. Instal Dependensi
```bash
npm --prefix backend install
npm --prefix frontend install
```

### 3. Konfigurasi Lingkungan (Opsional untuk MySQL)
Salin `backend/.env.example` menjadi `backend/.env` jika ingin menghubungkan ke MySQL lokal, lalu import `database/sigra_3nf_mysql.sql` ke MySQL Anda.  
Jika ingin langsung berjalan tanpa setup MySQL, lewati langkah ini—backend akan otomatis memakai `database/sigra_3nf_sqlite.db`.

### 4. Jalankan Backend & Frontend
Buka **2 terminal** terpisah:

**Terminal 1 — Backend (`http://localhost:3000`):**
```bash
npm --prefix backend run dev
```

**Terminal 2 — Frontend (`http://localhost:5173`):**
```bash
npm --prefix frontend run dev
```

Buka **`http://localhost:5173`** di browser.

---

## Akun Demo untuk Pengujian

Seluruh akun demo menggunakan kata sandi default: **`password`**

| Peran | Email | Cakupan Akses |
|---|---|---|
| **Admin BPBD** | `budi.admin@sigra.id` | Seluruh wilayah, persetujuan, prioritas, master data, & audit log |
| **Petugas Gudang** | `siti.gdg01@sigra.id` | Gudang Induk BPBD Kalimantan Timur (`GDG-01`) |
| **Petugas Posko** | `rina.psk01@sigra.id` | Posko GOR Segiri Samarinda (`PSK-01`) |
| **Warga / Donatur** | `hendra.w@mail.com` | Donasi, lacak kode donasi, & laporan warga |

Contoh kode donasi publik untuk dicoba di widget **Lacak Donasi**: `DON-2026-001`, `DON-2026-006`, `DON-2026-024`.

---

## Ringkasan Endpoint API

| Prefix | Akses | Kegunaan |
|---|---|---|
| `GET /api/overview` | Publik | Data peta 2D/3D, ringkasan publik, & daftar donasi terlacak |
| `/api/auth/*` | Publik / Auth | Login, registrasi warga, profil aktif |
| `/api/admin/*` | `admin` | Dashboard, persetujuan, prioritas wilayah, peringatan stok, master data, audit log |
| `/api/gudang/*` | `petugas_gudang` | Dashboard gudang, stok masuk batch, preview FEFO, distribusi, transfer, disposal |
| `/api/posko/*` | `petugas_posko` | Dashboard posko, permintaan kebutuhan, konfirmasi penerimaan, pendataan pengungsi |
| `/api/warga/*` | `warga_donatur` | Ringkasan, donasi saya, pelacakan, laporan warga |
| `/api/notifications/*` | Auth | Daftar notifikasi & tandai sudah dibaca |

---

## Disclaimer Akademis

> **SIGRA** dikembangkan semata-mata untuk memenuhi tugas proyek mata kuliah **Basis Data (RL315)**, Program Studi Rekayasa Perangkat Lunak, Kampus UPI di Cibiru, Universitas Pendidikan Indonesia. Seluruh data bencana, stok gudang, posko, pengungsi, distribusi, dan donasi yang ditampilkan bersifat simulasi (*data dummy*) untuk keperluan akademis Kelompok 1 RPL-3B (2026).
