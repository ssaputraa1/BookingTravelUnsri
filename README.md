# Sistem Booking Travel Mahasiswa Unsri (Palembang ↔ Kampus Indralaya)

Proyek mata kuliah **Manajemen Proyek Sistem Informasi** — aplikasi web *full-stack* yang menghubungkan **Mahasiswa Unsri** dengan **Mitra Supir Travel** pada rute Palembang ↔ Kampus Indralaya secara *real-time*, dilengkapi verifikasi mitra supir oleh **Admin** dan pencegahan *overbooking* di tingkat transaksi database.

---

## Teknologi (Stack)
- **Framework**: Next.js 15 (App Router) + TypeScript (satu *codebase*, API via Route Handlers `/app/api/...`)
- **Database & ORM**: MySQL 8 + Prisma ORM (dengan `prisma.$transaction` & `SELECT ... FOR UPDATE` *row lock*)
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

Sesuaikan isi `.env` dengan kredensial MySQL lokal Anda:
```env
DATABASE_URL="mysql://root@localhost:3306/booking_travel_unsri"
JWT_SECRET="ganti-dengan-rahasia-jwt-minimal-32-karakter"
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
- **Portal Utama / Login & Register**: http://localhost:3000
- **Aplikasi Mahasiswa**: http://localhost:3000/student
- **Aplikasi Supir**: http://localhost:3000/driver/trips
- **Dashboard Admin**: http://localhost:3000/admin/drivers
- **Health Check Database**: http://localhost:3000/api/health

### Menjalankan Tes Otomatis Anti-Overbooking (Konkurensi 5 Request Bersamaan)
Saat `npm run dev` sedang berjalan, buka terminal kedua lalu jalankan:
```bat
npm run test:concurrency
```
Skrip ini mensimulasikan **5 mahasiswa memesan 1 kursi terakhir pada saat bersamaan** dan memverifikasi bahwa **tepat 1 berhasil (`201`)** sementara **4 lainnya ditolak (`409`)** berkat *row lock* `SELECT ... FOR UPDATE`.

---

## Akun Demo & Mode Demo

Seluruh akun dari `prisma/seed.ts` menggunakan password: **`demo1234`**

| Role | Email | Password | Status / Keterangan | Halaman Tujuan |
| :--- | :--- | :--- | :--- | :--- |
| **Mahasiswa (Demo)** | `mahasiswa@demo.id` | `demo1234` | NIM `09031282328001` (Raka Pratama) | `/student` |
| **Supir (Demo)** | `supir@demo.id` | `demo1234` | `DISETUJUI` (Pak Hendra Wijaya) | `/driver/trips` |
| **Admin (Demo)** | `admin@demo.id` | `demo1234` | Pengelola verifikasi mitra supir | `/admin/drivers` |
| **Supir Pending** | `budi.pending@unsri-travel.id` | `demo1234` | `PENDING` (menunggu verifikasi Admin) | `/driver/trips` |
| **Supir Ditolak** | `agus.ditolak@unsri-travel.id` | `demo1234` | `DITOLAK` | `/driver/trips` |

### Pengaturan `DEMO_MODE` di `.env`
- **`DEMO_MODE="true"`**: Menampilkan bar **MODE DEMO** di bagian atas layar yang berisi dropdown **"Masuk sebagai: Mahasiswa / Supir / Admin"** (memanggil API `/api/auth/login` asli lalu mengalihkan ke layout role terkait) serta tombol **"Reset data demo"** (menjalankan ulang seed melalui endpoint terproteksi `POST /api/demo/reset`).
- **`DEMO_MODE="false"`**: Seluruh bar dropdown demo disembunyikan dari tampilan dan endpoint `/api/demo/reset` otomatis dikunci (`403`).

---

## Skenario Demo 3 Menit (Alur Presentasi Kelas)

Pastikan `DEMO_MODE="true"` aktif di `.env` dan server berjalan di http://localhost:3000.

### 1. Admin Memverifikasi Supir (0:00 – 0:45)
1. *(Opsional pengantar 10 detik)*: Login manual di `/` menggunakan akun supir `budi.pending@unsri-travel.id` (`demo1234`) untuk memperlihatkan bahwa supir berstatus **`PENDING`** hanya melihat layar **"Menunggu Verifikasi Admin"** dan belum bisa memposting perjalanan.
2. Pada bar **MODE DEMO** di atas layar, pilih dropdown **`Masuk sebagai: Admin`** → sistem otomatis login sebagai `admin@demo.id` dan membuka dashboard desktop **Verifikasi Supir** (`/admin/drivers`).
3. Pada filter **Menunggu (PENDING)**, klik **Cek Data** untuk melihat Foto KTP & Spesifikasi Mobil, lalu klik **Setuju** pada baris **Pak Budi Santoso** → status berubah menjadi **`DISETUJUI`** dan sistem otomatis mengirimkan notifikasi persetujuan ke akun supir tersebut.

### 2. Supir Memposting Perjalanan Baru (0:45 – 1:30)
1. Pada bar atas, ubah dropdown ke **`Masuk sebagai: Supir`** → tampilan beralih ke bingkai HP (`440px`) milik **Pak Hendra Wijaya** (`DISETUJUI`).
2. Klik menu navigasi bawah **Posting** (`+ Posting`).
3. Pilih titik jemput **`Simpang Charitas`**, tujuan **`Kampus Unsri Indralaya`**, atur jam keberangkatan (> 2 jam ke depan), tarif **`28000`**, dan total kursi **`2`** (dibuat sedikit agar efek kursi berkurang langsung terlihat jelas), lalu klik **Terbitkan Perjalanan**.

### 3. Mahasiswa Mencari & Booking Kursi Real-Time (1:30 – 2:20)
1. Ubah dropdown atas ke **`Masuk sebagai: Mahasiswa`** → otomatis beralih ke beranda pencarian **Raka Pratama** (`/student`).
2. Gunakan filter titik jemput **`Simpang Charitas`** lalu klik **Cari Perjalanan**, dan buka kartu perjalanan yang baru saja diposting supir.
3. Di halaman detail, pilih **`2 Kursi`** (menghabiskan sisa kursi), isi titik jemput spesifik **`Halte RS Charitas`**, lalu klik **Booking Kursi Sekarang**.
4. Tunjukkan bahwa:
   - **Sisa kursi langsung menjadi `0/2`** dan status trip otomatis berubah menjadi **`PENUH`**.
   - Muncul kartu **Booking Aktif Anda** (lengkap dengan tombol **Batalkan Booking** yang aktif selama keberangkatan masih > 2 jam).
   - **Badge ikon lonceng notifikasi** di pojok kanan atas langsung bertambah; klik lonceng untuk memperlihatkan notifikasi konfirmasi booking.

### 4. Supir Melihat Daftar Penumpang & Reset Demo (2:20 – 3:00)
1. Ubah kembali dropdown atas ke **`Masuk sebagai: Supir`**.
2. Perhatikan **ikon lonceng** supir memiliki notifikasi baru (*"Booking baru: Raka Pratama memesan 2 kursi..."*).
3. Buka detail perjalanan `Simpang Charitas → Kampus Unsri Indralaya` tadi → tunjukkan bagian **Daftar Penumpang** yang menampilkan nama **Raka Pratama**, NIM, nomor HP, jumlah kursi (`2 Kursi`), dan titik jemput spesifik **`Halte RS Charitas`**.
4. Sebagai penutup, klik tombol **`Reset data demo`** pada bar atas untuk mengembalikan seluruh database ke kondisi awal dalam satu klik.
