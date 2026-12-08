# Sistem Booking Travel Mahasiswa Unsri (Palembang ↔ Kampus Indralaya)

Proyek mata kuliah **Manajemen Proyek Sistem Informasi** — aplikasi web *full-stack* yang menghubungkan **Mahasiswa Unsri** dengan **Mitra Supir Travel** pada rute Palembang ↔ Kampus Indralaya secara *real-time*, dilengkapi verifikasi mitra supir oleh **Admin**, pencegahan *overbooking* di tingkat transaksi database, pembayaran QRIS simulasi, pencatatan akuntansi *append-only ledger*, saldo supir, penarikan dana, dan dashboard rekonsiliasi keuangan admin.

---

## Teknologi (Stack)
- **Framework**: Next.js 15 (App Router) + React 19 + TypeScript (satu *codebase*, API via Route Handlers `/app/api/...`)
- **Database & ORM**: MySQL 8 + Prisma ORM (dengan `prisma.$transaction`, `SELECT ... FOR UPDATE` *row lock*, dan tabel `LedgerEntry` *append-only*)
- **Styling**: Tailwind CSS (*Plus Jakarta Sans* + *JetBrains Mono*, layout bingkai HP `440px` untuk Mahasiswa/Supir dan dashboard *full-width* desktop untuk Admin)
- **Autentikasi**: JWT di `httpOnly` cookie (`jose`) + *hashing* password (`bcrypt`)
- **Validasi Input**: `zod`

---

## Cara Instalasi

### 1. Prasyarat
- **Node.js** v20 atau v22+
- **MySQL 8.x** (melalui **Laragon**, **XAMPP**, atau **Docker**)

### 2. Buat Database MySQL
Pastikan service MySQL sudah berjalan di port `3306`, lalu buat database kosong bernama `booking_travel_unsri`:

```sql
CREATE DATABASE IF NOT EXISTS booking_travel_unsri
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

*(Contoh melalui CLI Laragon/XAMPP)*:
```bat
mysql -u root -e "CREATE DATABASE IF NOT EXISTS booking_travel_unsri CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

### 3. Konfigurasi Environment (`.env`)
Salin file `.env.example` menjadi `.env`:

```bat
copy .env.example .env
```

Sesuaikan isi `.env` (dibaca terpusat oleh `src/lib/config.ts`):
```env
DATABASE_URL="mysql://root@localhost:3306/booking_travel_unsri"
JWT_SECRET="ganti-dengan-rahasia-jwt-minimal-32-karakter"
COMMISSION_RATE="0.08"
PAYMENT_HOLD_MINUTES="10"
MAX_SEATS_PER_BOOKING="3"
CANCEL_CUTOFF_HOURS="2"
DEMO_MODE="true"
```

### 4. Pasang Dependensi, Jalankan Migrasi, & Isi Data Awal (Seed)
```bat
npm install
npx prisma migrate deploy
npx prisma db seed
```

---

## Cara Menjalankan

### Menjalankan Server Development
```bat
npm run dev
```
Buka browser ke:
- **Portal Utama / Login & Register**: `http://localhost:3000`
- **Aplikasi Mahasiswa**: `http://localhost:3000/student`
- **Halaman Pembayaran QRIS**: `http://localhost:3000/booking/[id]/bayar`
- **Aplikasi Supir (Jadwal)**: `http://localhost:3000/driver/trips`
- **Dompet & Saldo Supir**: `http://localhost:3000/supir/saldo`
- **Dashboard Admin (Verifikasi Supir)**: `http://localhost:3000/admin/drivers`
- **Dashboard Admin (Keuangan & Penarikan)**: `http://localhost:3000/admin/keuangan`
- **Health Check Database**: `http://localhost:3000/api/health`

### Menjalankan Tes Otomatis
Saat `npm run dev` sedang berjalan, buka terminal kedua lalu jalankan:
```bat
npm run test:concurrency
npm run test:payment
npm run test:settlement
```
- `test:concurrency`: Menguji 5 permintaan booking bersamaan pada 1 kursi tersisa (tepat 1 berhasil `201`, 4 ditolak `409`), lazy expiration (`KEDALUWARSA` + kursi kembali), serta pembatalan & refund.
- `test:payment`: Menguji pembuatan `Payment`, `GET /api/payments/by-booking/[bookingId]`, idempoten `simulate-pay` (tidak mencatat ledger dua kali), penolakan `KEDALUWARSA`, dan `DIREFUND` saat booking `LUNAS` dibatalkan.
- `test:settlement`: Menguji alur lengkap **bayar → trip selesai → pengajuan & persetujuan penarikan**, memverifikasi `cekInvarian()` berselisih `0`, serta memastikan saldo supir tidak pernah bernilai negatif.

---

## Akun Demo & Mode Demo

Seluruh akun hasil seed menggunakan password: **`demo1234`**

| Role | Email | Password | Status / Keterangan | Halaman Tujuan |
| :--- | :--- | :--- | :--- | :--- |
| **Mahasiswa (Demo)** | `mahasiswa@demo.id` | `demo1234` | NIM `09031282328001` (Raka Pratama) | `/student` |
| **Supir (Demo)** | `supir@demo.id` | `demo1234` | `DISETUJUI` (Pak Hendra Wijaya, punya trip & saldo) | `/driver/trips` |
| **Admin (Demo)** | `admin@demo.id` | `demo1234` | Pengelola verifikasi supir, keuangan, & penarikan | `/admin/drivers` |
| **Supir Pending** | `budi.pending@unsri-travel.id` | `demo1234` | `PENDING` (menunggu verifikasi Admin) | `/driver/trips` |
| **Supir Ditolak** | `agus.ditolak@unsri-travel.id` | `demo1234` | `DITOLAK` | `/driver/trips` |

### Pengaturan `DEMO_MODE` & Tombol "Reset data demo"
- **`DEMO_MODE="true"`**: Menampilkan bar **MODE DEMO** di atas layar dengan dropdown **"Masuk sebagai: Mahasiswa / Supir / Admin"** dan tombol **"Reset data demo"** (`POST /api/demo/reset`). Tombol reset memanggil service `jalankanSeedLengkap()` ([src/lib/services/seed.ts](src/lib/services/seed.ts)) — service yang sama dengan CLI `npx prisma db seed` — sehingga seluruh pengguna, trip, booking, payment, withdrawal, notifikasi, dan seluruh tabel `LedgerEntry` dikembalikan bersih ke kondisi awal serta terverifikasi `cekInvarian()` berselisih `Rp0`.
- **`DEMO_MODE="false"`**: Bar demo dan endpoint `simulate-pay` serta `/api/demo/reset` otomatis dinonaktifkan (`403`), dan supir hanya dapat menandai trip `SELESAI` setelah melewati `waktuBerangkat`.

---

## Skenario Demo 4 Menit (Presentasi End-to-End)

Pastikan `DEMO_MODE="true"` aktif di `.env` dan server berjalan di `http://localhost:3000`. Sebelum memulai, klik **"Reset data demo"** jika ingin memulai dari data seed awal yang bersih (tarif baku `Rp15.000`/kursi, komisi platform `8%`).

### 1. Mahasiswa: Booking Kursi → Bayar QRIS → Notifikasi (0:00 – 1:15)
1. Pada bar **MODE DEMO** di atas layar, pilih **`Masuk sebagai: Mahasiswa`** (`mahasiswa@demo.id` — Raka Pratama) sehingga masuk ke beranda pencarian `/student`.
2. Pilih salah satu jadwal aktif milik **Pak Hendra Wijaya** (`supir@demo.id`) yang masih memiliki minimal 2 kursi (tarif **`Rp15.000`** per kursi), misalnya rute `Kampus Unsri Indralaya → Kampus Bukit` untuk jadwal besok.
3. Di halaman detail perjalanan:
   - Pilih **`2 Kursi`** (total **`Rp30.000`**: komisi `8%` = `Rp2.400`, bagian supir `92%` = `Rp27.600`).
   - Isi titik jemput spesifik (misal `Gerbang Utama Unsri Indralaya`).
   - Klik **Booking & Lanjut ke Pembayaran** → kursi langsung ditahan `10 menit` dan halaman otomatis berpindah ke `/booking/[id]/bayar`.
4. Pada halaman pembayaran `/booking/[id]/bayar`:
   - Tunjukkan QRIS tiruan (SVG deterministik), nominal besar **`Rp30.000`**, rincian **`2 kursi × Rp15.000`**, dan hitung mundur yang berjalan tiap detik.
   - Klik tombol **`Simulasikan pembayaran berhasil`** → layar berubah menjadi **"Pembayaran selesai"** dan angka badge **ikon lonceng notifikasi** di pojok kanan atas langsung bertambah (berisi *"Pembayaran selesai untuk booking..."*).

### 2. Supir: Notifikasi Lunas → Tandai Selesai → Saldo Tersedia → Ajukan Penarikan (1:15 – 2:40)
1. Ubah dropdown bar atas ke **`Masuk sebagai: Supir`** (`supir@demo.id` — Pak Hendra Wijaya).
2. Buka **ikon lonceng notifikasi** untuk memperlihatkan notifikasi baru (*"Booking baru sudah lunas: 2 kursi..."*).
3. Buka tab navigasi bawah **Saldo** (`/supir/saldo`) dan tunjukkan:
   - **Saldo Tertahan** berisi dana dari perjalanan yang masih berstatus `LUNAS` (termasuk `+Rp27.600` dari booking barusan).
4. Pindah ke tab **Jadwal** (`/driver/trips`), buka detail perjalanan yang baru dipesan Raka Pratama tadi, tunjukkan nama penumpang berstatus **`LUNAS`**, lalu klik tombol **`Tandai SELESAI`**.
5. Kembali ke tab **Saldo** (`/supir/saldo`):
   - Tunjukkan dana **`Rp27.600`** telah otomatis berpindah dari **Saldo Tertahan** ke **Saldo Tersedia**, dan pada daftar **Pendapatan per Perjalanan** status dananya berubah menjadi `DANA TERSEDIA`.
6. Pada form **Ajukan Penarikan Saldo**, isi nominal **`27600`** (atau klik **Tarik Semua** untuk menarik penuh sesuai batas tersedia) lalu klik **`Ajukan Penarikan`** → pengajuan langsung tercatat pada **Riwayat Penarikan** dengan status **`DIAJUKAN`**.

### 3. Admin: Setujui Penarikan & Tunjukkan Dashboard Keuangan (2:40 – 4:00)
1. Ubah dropdown bar atas ke **`Masuk sebagai: Admin`** (`admin@demo.id`), lalu klik menu sidebar **Keuangan & Saldo** (`/admin/keuangan`).
2. Pada bagian **Antrean Penarikan Saldo**, temukan pengajuan penarikan **Pak Hendra Wijaya** berstatus `DIAJUKAN`, lalu klik tombol **`Setuju`**:
   - Status pengajuan berubah menjadi **`DISETUJUI`** dan sistem mengirim notifikasi pencairan ke akun supir.
   - Kartu **Dana di Platform** dan **Kewajiban ke Supir** langsung berkurang sebesar nominal pencairan.
3. Arahkan perhatian audiens ke 5 kartu ringkasan & badge akuntansi di bagian atas halaman `/admin/keuangan`:
   - Tunjukkan **Pendapatan Komisi** nilainya tepat **`8%`** dari total nominal transaksi berstatus `SELESAI` (`8% dari Rp... transaksi selesai`).
   - Tunjukkan badge hijau **`Rekonsiliasi: selisih Rp0`** sebagai bukti invarian ledger selalu seimbang (`PLATFORM_KAS = SUPIR_TERTAHAN + SUPIR_TERSEDIA + KOMISI_TERTAHAN + KOMISI_PLATFORM`).
4. *(Opsional penutup)*: Tunjukkan filter **Tanggal Berangkat / Supir Travel / Status Booking** pada **Tabel Transaksi**, lalu klik tombol **`Reset data demo`** pada bar atas untuk mengembalikan seluruh data dan entri ledger ke kondisi seed awal dalam satu klik.
