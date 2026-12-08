import {
  BookingStatus,
  PaymentStatus,
  PrismaClient,
  Role,
  StatusVerifikasi,
  TripStatus,
  WithdrawalStatus,
} from "@prisma/client";
import bcrypt from "bcrypt";
import { CONFIG } from "@/lib/config";
import { prisma as defaultPrisma } from "@/lib/prisma";
import { buatKodeQris } from "@/lib/services/booking";
import {
  catatBayar,
  catatPenarikan,
  catatRefund,
  catatSelesai,
  cekInvarian,
  hitungRincianBayar,
  hitungSaldoSupir,
  RingkasanPlatform,
  ringkasanPlatform,
  SaldoSupir,
} from "@/lib/services/ledger";

function buatWaktuKeberangkatan(
  hariDariSekarang: number,
  jam: number,
  menit: number
): Date {
  const tanggal = new Date();
  tanggal.setDate(tanggal.getDate() + hariDariSekarang);
  tanggal.setHours(jam, menit, 0, 0);
  return tanggal;
}

function buatSampleSvgCard(
  judul: string,
  nama: string,
  sub: string,
  warnaBg: string
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="250" viewBox="0 0 420 250">
    <rect width="420" height="250" rx="16" fill="${warnaBg}"/>
    <rect x="18" y="18" width="384" height="214" rx="12" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2"/>
    <text x="32" y="54" fill="#ffffff" font-family="sans-serif" font-size="14" font-weight="bold" letter-spacing="1">${judul}</text>
    <rect x="32" y="76" width="84" height="104" rx="8" fill="#ffffff" fill-opacity="0.2"/>
    <circle cx="74" cy="112" r="18" fill="#ffffff" fill-opacity="0.75"/>
    <path d="M48 164 C48 142 100 142 100 164" fill="#ffffff" fill-opacity="0.75"/>
    <text x="134" y="108" fill="#ffffff" font-family="sans-serif" font-size="18" font-weight="bold">${nama}</text>
    <text x="134" y="136" fill="#e2e8f0" font-family="monospace" font-size="13">${sub}</text>
    <text x="134" y="172" fill="#cbd5e1" font-family="sans-serif" font-size="11">Dokumen Verifikasi Contoh (Seed)</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export type SeedSummary = {
  adminEmail: string;
  totalSupir: number;
  totalSupirDisetujui: number;
  totalMahasiswa: number;
  totalTrip: number;
  totalBooking: number;
  okupansiPersen: number;
  ringkasan: RingkasanPlatform;
  saldoSupirDemo: SaldoSupir;
};

const TITIK_JEMPUT_PALEMBANG = [
  "Kampus Bukit",
  "Simpang Charitas",
  "Km 5",
  "Ampera / Masjid Agung",
  "Plaju / Jakabaring",
  "Kertapati",
  "Demang Lebar Daun",
  "Kenten / PTC",
  "Polygon / Musi II",
  "Talang Kelapa",
];

const TITIK_SPESIFIK_PALEMBANG: Record<string, string[]> = {
  "Kampus Bukit": [
    "Gerbang Utama Kampus Bukit",
    "Halte Unsri Bukit Besar",
    "Indomaret Jl. Srijaya Negara",
  ],
  "Simpang Charitas": [
    "Depan RS RK Charitas",
    "Halte Sudirman Charitas",
    "Seberang KFC Charitas",
  ],
  "Km 5": [
    "Simpang Polda Km 5",
    "Depan Gramedia World Km 7",
    "Halte Pasar Km 5",
  ],
  "Ampera / Masjid Agung": [
    "Bundaran Air Mancur Masjid Agung",
    "Pelataran Monpera",
    "Dermaga Pasar 16 Ilir",
  ],
  "Plaju / Jakabaring": [
    "Lobby OPI Mall Jakabaring",
    "Gerbang UMP Plaju",
    "Stasiun LRT DJKA",
  ],
  Kertapati: [
    "Stasiun Kereta Kertapati",
    "Simpang Sungki Kertapati",
    "Terminal Karya Jaya",
  ],
  "Demang Lebar Daun": [
    "Simpang Palembang Square",
    "Depan RS Siti Khadijah",
    "Simpang Macan Lindungan",
  ],
  "Kenten / PTC": [
    "Gerbang Utama PTC Mall",
    "Simpang Patal Pusri",
    "Bundaran Kenten Permai",
  ],
  "Polygon / Musi II": [
    "Gerbang Bukit Sejahtera Polygon",
    "Simpang Macan Lindungan",
    "Jembatan Musi II",
  ],
  "Talang Kelapa": [
    "Simpang Bandara / Km 12",
    "Terminal Alang-Alang Lebar",
    "Sp. Sukarno Hatta",
  ],
};

const TITIK_SPESIFIK_INDRALAYA = [
  "Gedung Fasilkom Unsri Indralaya",
  "Gerbang Lama Unsri Indralaya",
  "Masjid Al-Ghazali Unsri Indralaya",
  "Perpustakaan Pusat Unsri Indralaya",
  "Rektorat Unsri Indralaya",
];

export async function runDatabaseSeed(
  prisma: PrismaClient = defaultPrisma
): Promise<SeedSummary> {
  // Hapus berurutan dari tabel anak agar aman terhadap constraint Restrict pada LedgerEntry
  await prisma.ledgerEntry.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.withdrawal.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.trip.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("demo1234", 10);

  // 1. 1 Admin
  const admin = await prisma.user.create({
    data: {
      nama: "Admin Transportasi Unsri",
      email: "admin@demo.id",
      passwordHash,
      noHp: "08117100001",
      role: Role.ADMIN,
    },
  });

  // 2. 12 Supir (10 DISETUJUI termasuk supir@demo.id, 1 PENDING, 1 DITOLAK)
  const daftarSupirDisetujui = [
    {
      nama: "Pak Hendra Wijaya",
      email: "supir@demo.id",
      noHp: "08127100101",
      nik: "1671010101800001",
      spesifikasiMobil: "Toyota Avanza • Putih • BG 1420 UV • 6 Kursi",
    },
    {
      nama: "Bang Rizal Saputra",
      email: "rizal.supir@unsri-travel.id",
      noHp: "08127100102",
      nik: "1671020505850002",
      spesifikasiMobil: "Daihatsu Xenia • Silver • BG 1882 KL • 6 Kursi",
    },
    {
      nama: "Pak Herman Pratama",
      email: "herman.supir@unsri-travel.id",
      noHp: "08127100103",
      nik: "1671031102810003",
      spesifikasiMobil: "Suzuki Ertiga • Hitam • BG 1290 AB • 6 Kursi",
    },
    {
      nama: "Bang Andi Wijaya",
      email: "andi.supir@unsri-travel.id",
      noHp: "08127100104",
      nik: "1671041507870004",
      spesifikasiMobil: "Toyota Calya • Abu-abu • BG 1755 CD • 6 Kursi",
    },
    {
      nama: "Pak Surya Darma",
      email: "surya.supir@unsri-travel.id",
      noHp: "08127100105",
      nik: "1671052203790005",
      spesifikasiMobil: "Honda Mobilio • Putih • BG 1344 EF • 6 Kursi",
    },
    {
      nama: "Bang Reza Gunawan",
      email: "reza.supir@unsri-travel.id",
      noHp: "08127100106",
      nik: "1671060809880006",
      spesifikasiMobil: "Mitsubishi Xpander • Silver • BG 1602 GH • 6 Kursi",
    },
    {
      nama: "Pak Taufik Hidayat",
      email: "taufik.supir@unsri-travel.id",
      noHp: "08127100107",
      nik: "1671071904830007",
      spesifikasiMobil: "Toyota Rush • Merah Maroon • BG 1511 IJ • 6 Kursi",
    },
    {
      nama: "Bang Ilham Akbar",
      email: "ilham.supir@unsri-travel.id",
      noHp: "08127100108",
      nik: "1671082511900008",
      spesifikasiMobil: "Daihatsu Terios • Putih • BG 1923 MN • 6 Kursi",
    },
    {
      nama: "Pak Wahyu Nugroho",
      email: "wahyu.supir@unsri-travel.id",
      noHp: "08127100109",
      nik: "1671093006840009",
      spesifikasiMobil: "Wuling Confero • Hitam • BG 1178 OP • 6 Kursi",
    },
    {
      nama: "Bang Fikri Ramadhan",
      email: "fikri.supir@unsri-travel.id",
      noHp: "08127100110",
      nik: "1671101212890010",
      spesifikasiMobil: "Toyota Veloz • Putih • BG 1499 QR • 6 Kursi",
    },
  ];

  const supirDisetujui = await Promise.all(
    daftarSupirDisetujui.map((s) =>
      prisma.user.create({
        data: {
          nama: s.nama,
          email: s.email,
          passwordHash,
          noHp: s.noHp,
          role: Role.SUPIR,
          fotoKtp: buatSampleSvgCard(
            "KARTU TANDA PENDUDUK (KTP)",
            s.nama,
            `NIK ${s.nik}`,
            "#173F2E"
          ),
          spesifikasiMobil: s.spesifikasiMobil,
          statusVerifikasi: StatusVerifikasi.DISETUJUI,
        },
      })
    )
  );

  const supirDemo = supirDisetujui[0];

  await prisma.user.create({
    data: {
      nama: "Pak Budi Santoso",
      email: "budi.pending@unsri-travel.id",
      passwordHash,
      noHp: "08127100111",
      role: Role.SUPIR,
      fotoKtp: buatSampleSvgCard(
        "KARTU TANDA PENDUDUK (KTP)",
        "Pak Budi Santoso",
        "NIK 1671031208820011",
        "#78350F"
      ),
      spesifikasiMobil: "Suzuki Ertiga • Hitam • BG 1954 MN • 6 Kursi",
      statusVerifikasi: StatusVerifikasi.PENDING,
    },
  });

  const supirDitolak = await prisma.user.create({
    data: {
      nama: "Agus Pratama",
      email: "agus.ditolak@unsri-travel.id",
      passwordHash,
      noHp: "08127100112",
      role: Role.SUPIR,
      fotoKtp: buatSampleSvgCard(
        "KARTU TANDA PENDUDUK (KTP)",
        "Agus Pratama",
        "NIK 1671042009900012",
        "#7F1D1D"
      ),
      spesifikasiMobil: "Honda Mobilio • Abu-abu • BG 1109 XY • 6 Kursi",
      statusVerifikasi: StatusVerifikasi.DITOLAK,
    },
  });

  // 3. 20 Mahasiswa (termasuk mahasiswa@demo.id)
  const namaMahasiswa = [
    "Raka Pratama",
    "Siti Aisyah Putri",
    "Fajar Nugraha",
    "Nadia Permata Sari",
    "Dimas Aditya",
    "Putri Amelia",
    "Bagas Setiawan",
    "Intan Maharani",
    "Rizky Ramadhan",
    "Alya Zahra",
    "Farhan Akbar",
    "Dewi Lestari",
    "yoga Prasetyo",
    "Nabila Khairunnisa",
    "Gilang Mahendra",
    "Tiara Anggraini",
    "Kevin Wijaya",
    "Salsa Bila Azzahra",
    "Rafli Kurniawan",
    "Anisa Rahmawati",
  ];

  const mahasiswa = await Promise.all(
    namaMahasiswa.map((namaRaw, idx) => {
      const nama =
        namaRaw.charAt(0).toUpperCase() + namaRaw.slice(1);
      const urut = String(idx + 1).padStart(2, "0");
      const nim = `090312823280${urut}`;
      const email =
        idx === 0
          ? "mahasiswa@demo.id"
          : `${nama.toLowerCase().replace(/[^a-z0-9]+/g, ".")}.${urut}@student.unsri.ac.id`;

      return prisma.user.create({
        data: {
          nama,
          email,
          noHp: `081371002${urut}`,
          nim,
          fotoKpm: buatSampleSvgCard(
            "KARTU PENGENAL MAHASISWA (KPM) UNSRI",
            nama,
            `NIM ${nim}`,
            "#173F2E"
          ),
          passwordHash,
          role: Role.MAHASISWA,
        },
      });
    })
  );

  const mahasiswaDemo = mahasiswa[0];

  // 4. 60 Trip (10 supir DISETUJUI x 3 hari [kemarin, hari ini, besok] x 2 trip/hari)
  //    Tarif Rp15.000, kapasitas 6 kursi, okupansi keseluruhan ~75% (4-5 kursi/trip)
  const TARIF_BAKU = 15000;
  const KAPASITAS_BAKU = 6;
  const dayOffsets = [-1, 0, 1] as const;

  let totalTripsCreated = 0;
  let totalBookingsCreated = 0;
  let totalKursiTerisiAktif = 0;
  let totalKapasitasSemuaTrip = 0;

  let createdPendingPaymentTripId: number | null = null;
  let createdExpiredBooking = false;
  let createdRefundedBooking = false;
  let createdPendingBooking = false;

  for (let dIdx = 0; dIdx < supirDisetujui.length; dIdx++) {
    const driver = supirDisetujui[dIdx];
    const titikPalembang =
      TITIK_JEMPUT_PALEMBANG[dIdx % TITIK_JEMPUT_PALEMBANG.length];
    const daftarSpesifikPlg = TITIK_SPESIFIK_PALEMBANG[titikPalembang];

    for (const dayOffset of dayOffsets) {
      const isYesterday = dayOffset === -1;

      // 2 trip per hari per supir: pagi Palembang -> Indralaya, sore Indralaya -> Palembang
      const pasanganTrip = [
        {
          slot: 0,
          titikJemput: titikPalembang,
          titikTujuan: "Kampus Unsri Indralaya",
          waktuBerangkat:
            dayOffset === 0
              ? buatWaktuKeberangkatan(0, 18, 30 + (dIdx % 3) * 10)
              : buatWaktuKeberangkatan(dayOffset, 6 + (dIdx % 3), 30),
          spesifikList: daftarSpesifikPlg,
        },
        {
          slot: 1,
          titikJemput: "Kampus Unsri Indralaya",
          titikTujuan: titikPalembang,
          waktuBerangkat:
            dayOffset === 0
              ? buatWaktuKeberangkatan(0, 20, 15 + (dIdx % 3) * 10)
              : buatWaktuKeberangkatan(dayOffset, 15 + (dIdx % 3), 15),
          spesifikList: TITIK_SPESIFIK_INDRALAYA,
        },
      ];

      for (const spec of pasanganTrip) {
        const tripIndex = totalTripsCreated;
        totalTripsCreated++;
        totalKapasitasSemuaTrip += KAPASITAS_BAKU;

        // Pola jumlah kursi terisi per trip: bergantian 4 dan 5 kursi (~75% okupansi, tidak 100%)
        // Kecuali trip khusus besok milik supirDemo slot 0 untuk memastikan mahasiswa@demo.id dapat slot
        const targetSeatCount = tripIndex % 2 === 0 ? 5 : 4;

        // Buat trip terlebih dahulu
        const trip = await prisma.trip.create({
          data: {
            driverId: driver.id,
            titikJemput: spec.titikJemput,
            titikTujuan: spec.titikTujuan,
            waktuBerangkat: spec.waktuBerangkat,
            tarif: TARIF_BAKU,
            totalKursi: KAPASITAS_BAKU,
            kursiTersedia: KAPASITAS_BAKU - targetSeatCount,
            status: isYesterday ? TripStatus.SELESAI : TripStatus.TERSEDIA,
          },
        });

        totalKursiTerisiAktif += targetSeatCount;

        // Pecah targetSeatCount (4 atau 5) menjadi 2-3 booking dengan 1-2 kursi per mahasiswa
        const seatChunks =
          targetSeatCount === 5 ? [2, 2, 1] : [2, 2];

        for (let cIdx = 0; cIdx < seatChunks.length; cIdx++) {
          const jumlahKursi = seatChunks[cIdx];
          // Gunakan index mahasiswa yang berbeda-beda; mahasiswa@demo.id muncul di beberapa trip
          const mhsIndex =
            dIdx === 0 && cIdx === 0 && dayOffset !== 1
              ? 0
              : (tripIndex * 3 + cIdx + 1) % mahasiswa.length;
          const student = mahasiswa[mhsIndex];
          const spesifikJemput =
            spec.spesifikList[(tripIndex + cIdx) % spec.spesifikList.length];

          const rincian = hitungRincianBayar(TARIF_BAKU, jumlahKursi);
          const paidTime = new Date(
            spec.waktuBerangkat.getTime() - 4 * 60 * 60 * 1000
          );

          // Kasus khusus 1: tepat 1 booking MENUNGGU_BAYAR (besok, supir ke-2 slot 0, milik mahasiswa@demo.id)
          if (
            !createdPendingBooking &&
            dayOffset === 1 &&
            dIdx === 1 &&
            cIdx === 0
          ) {
            createdPendingBooking = true;
            createdPendingPaymentTripId = trip.id;

            const booking = await prisma.booking.create({
              data: {
                tripId: trip.id,
                userId: mahasiswaDemo.id,
                jumlahKursi,
                titikJemputPenumpang: spesifikJemput,
                hargaPerKursi: rincian.hargaPerKursi,
                totalBayar: rincian.totalBayar,
                komisi: rincian.komisi,
                bagianSupir: rincian.bagianSupir,
                status: BookingStatus.MENUNGGU_BAYAR,
                expiresAt: new Date(
                  Date.now() + CONFIG.PAYMENT_HOLD_MINUTES * 60 * 1000
                ),
              },
            });

            await prisma.payment.create({
              data: {
                bookingId: booking.id,
                kodeQris: buatKodeQris(booking.id, rincian.totalBayar),
                nominal: rincian.totalBayar,
                status: PaymentStatus.MENUNGGU,
              },
            });

            totalBookingsCreated++;
            continue;
          }

          const booking = await prisma.booking.create({
            data: {
              tripId: trip.id,
              userId: student.id,
              jumlahKursi,
              titikJemputPenumpang: spesifikJemput,
              hargaPerKursi: rincian.hargaPerKursi,
              totalBayar: rincian.totalBayar,
              komisi: rincian.komisi,
              bagianSupir: rincian.bagianSupir,
              status: isYesterday
                ? BookingStatus.SELESAI
                : BookingStatus.LUNAS,
              expiresAt: new Date(
                paidTime.getTime() + CONFIG.PAYMENT_HOLD_MINUTES * 60 * 1000
              ),
              createdAt: paidTime,
            },
          });

          await prisma.payment.create({
            data: {
              bookingId: booking.id,
              kodeQris: buatKodeQris(booking.id, rincian.totalBayar, paidTime),
              nominal: rincian.totalBayar,
              status: PaymentStatus.BERHASIL,
              paidAt: paidTime,
            },
          });

          // Catat ke LedgerEntry memakai service resmi (tanpa insert manual)
          await catatBayar({
            bookingId: booking.id,
            driverId: driver.id,
            totalBayar: rincian.totalBayar,
            komisi: rincian.komisi,
            bagianSupir: rincian.bagianSupir,
            keterangan: `Seed bayar booking #${booking.id} (${jumlahKursi} kursi)`,
            createdAt: paidTime,
          });

          if (isYesterday) {
            const finishTime = new Date(
              spec.waktuBerangkat.getTime() + 90 * 60 * 1000
            );
            await catatSelesai({
              bookingId: booking.id,
              driverId: driver.id,
              komisi: rincian.komisi,
              bagianSupir: rincian.bagianSupir,
              keterangan: `Seed trip selesai booking #${booking.id}`,
              createdAt: finishTime,
            });
          }

          totalBookingsCreated++;
        }

        // Kasus khusus 2: tepat 1 booking KEDALUWARSA (tidak mengurangi kursiTersedia & tidak masuk ledger)
        if (!createdExpiredBooking && dayOffset === 1 && dIdx === 2 && spec.slot === 0) {
          createdExpiredBooking = true;
          const rincianExp = hitungRincianBayar(TARIF_BAKU, 1);
          const studentExp = mahasiswa[18];
          const expTime = new Date(Date.now() - 30 * 60 * 1000);

          const bookingExp = await prisma.booking.create({
            data: {
              tripId: trip.id,
              userId: studentExp.id,
              jumlahKursi: 1,
              titikJemputPenumpang: spec.spesifikList[0],
              hargaPerKursi: rincianExp.hargaPerKursi,
              totalBayar: rincianExp.totalBayar,
              komisi: rincianExp.komisi,
              bagianSupir: rincianExp.bagianSupir,
              status: BookingStatus.KEDALUWARSA,
              expiresAt: expTime,
              createdAt: new Date(
                expTime.getTime() - CONFIG.PAYMENT_HOLD_MINUTES * 60 * 1000
              ),
            },
          });

          await prisma.payment.create({
            data: {
              bookingId: bookingExp.id,
              kodeQris: buatKodeQris(
                bookingExp.id,
                rincianExp.totalBayar,
                expTime
              ),
              nominal: rincianExp.totalBayar,
              status: PaymentStatus.KEDALUWARSA,
            },
          });

          totalBookingsCreated++;
        }

        // Kasus khusus 3: tepat 1 booking DIBATALKAN yang direfund (catatBayar lalu catatRefund)
        if (!createdRefundedBooking && dayOffset === 1 && dIdx === 0 && spec.slot === 1) {
          createdRefundedBooking = true;
          const rincianRef = hitungRincianBayar(TARIF_BAKU, 1);
          const studentRef = mahasiswa[19];
          const paidAtRef = new Date(Date.now() - 2 * 60 * 60 * 1000);
          const refundedAtRef = new Date(Date.now() - 60 * 60 * 1000);

          const bookingRef = await prisma.booking.create({
            data: {
              tripId: trip.id,
              userId: studentRef.id,
              jumlahKursi: 1,
              titikJemputPenumpang: spec.spesifikList[1],
              hargaPerKursi: rincianRef.hargaPerKursi,
              totalBayar: rincianRef.totalBayar,
              komisi: rincianRef.komisi,
              bagianSupir: rincianRef.bagianSupir,
              status: BookingStatus.DIBATALKAN,
              expiresAt: new Date(
                paidAtRef.getTime() + CONFIG.PAYMENT_HOLD_MINUTES * 60 * 1000
              ),
              createdAt: paidAtRef,
            },
          });

          await prisma.payment.create({
            data: {
              bookingId: bookingRef.id,
              kodeQris: buatKodeQris(
                bookingRef.id,
                rincianRef.totalBayar,
                paidAtRef
              ),
              nominal: rincianRef.totalBayar,
              status: PaymentStatus.DIREFUND,
              paidAt: paidAtRef,
              refundedAt: refundedAtRef,
            },
          });

          await catatBayar({
            bookingId: bookingRef.id,
            driverId: driver.id,
            totalBayar: rincianRef.totalBayar,
            komisi: rincianRef.komisi,
            bagianSupir: rincianRef.bagianSupir,
            keterangan: `Seed bayar sebelum refund booking #${bookingRef.id}`,
            createdAt: paidAtRef,
          });

          await catatRefund({
            bookingId: bookingRef.id,
            driverId: driver.id,
            totalBayar: rincianRef.totalBayar,
            komisi: rincianRef.komisi,
            bagianSupir: rincianRef.bagianSupir,
            keterangan: `Seed refund pembatalan booking #${bookingRef.id}`,
            createdAt: refundedAtRef,
          });

          totalBookingsCreated++;
        }
      }
    }
  }

  // 5. Penarikan untuk supir@demo.id: 1 DISETUJUI (lewat catatPenarikan) dan 1 DIAJUKAN
  const saldoAwalSupirDemo = await hitungSaldoSupir(supirDemo.id, prisma);
  const nominalDisetujui = Math.min(
    50000,
    Math.floor(saldoAwalSupirDemo.saldoTersedia / 2)
  );

  const penarikanDisetujui = await prisma.withdrawal.create({
    data: {
      driverId: supirDemo.id,
      jumlah: nominalDisetujui,
      status: WithdrawalStatus.DISETUJUI,
      requestedAt: new Date(Date.now() - 4 * 60 * 60 * 1000),
      processedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      processedById: admin.id,
    },
  });

  await catatPenarikan({
    withdrawalId: penarikanDisetujui.id,
    driverId: supirDemo.id,
    jumlah: penarikanDisetujui.jumlah,
    keterangan: `Seed pencairan penarikan #${penarikanDisetujui.id} supir@demo.id`,
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
  });

  await prisma.withdrawal.create({
    data: {
      driverId: supirDemo.id,
      jumlah: 30000,
      status: WithdrawalStatus.DIAJUKAN,
      requestedAt: new Date(Date.now() - 30 * 60 * 1000),
    },
  });

  // 6. Notifikasi awal
  await prisma.notification.createMany({
    data: [
      {
        userId: supirDemo.id,
        pesan:
          "Akun supir Anda telah diverifikasi dan DISETUJUI oleh Admin. Anda kini dapat memposting perjalanan.",
        sudahDibaca: true,
      },
      {
        userId: supirDemo.id,
        pesan: `Penarikan saldo sebesar Rp${nominalDisetujui.toLocaleString(
          "id-ID"
        )} telah DISETUJUI oleh Admin.`,
        sudahDibaca: false,
      },
      {
        userId: supirDitolak.id,
        pesan:
          "Pengajuan verifikasi akun supir Anda DITOLAK oleh Admin karena dokumen kendaraan belum lengkap.",
        sudahDibaca: false,
      },
      {
        userId: mahasiswaDemo.id,
        pesan:
          "Pembayaran selesai untuk perjalanan kemarin dan hari ini. Anda juga memiliki 1 booking MENUNGGU_BAYAR.",
        sudahDibaca: false,
      },
      ...(createdPendingPaymentTripId
        ? [
            {
              userId: supirDisetujui[1].id,
              pesan: `Booking baru menunggu pembayaran dari ${mahasiswaDemo.nama} pada trip #${createdPendingPaymentTripId}.`,
              sudahDibaca: false,
            },
          ]
        : []),
    ],
  });

  // 7. Wajib panggil cekInvarian() & ambil ringkasan platform
  const hasilInvarian = await cekInvarian(prisma);
  const saldoSupirDemo = await hitungSaldoSupir(supirDemo.id, prisma);
  const okupansiPersen = Number(
    ((totalKursiTerisiAktif / totalKapasitasSemuaTrip) * 100).toFixed(2)
  );

  return {
    adminEmail: admin.email,
    totalSupir: supirDisetujui.length + 2,
    totalSupirDisetujui: supirDisetujui.length,
    totalMahasiswa: mahasiswa.length,
    totalTrip: totalTripsCreated,
    totalBooking: totalBookingsCreated,
    okupansiPersen,
    ringkasan: hasilInvarian.ringkasan,
    saldoSupirDemo,
  };
}
