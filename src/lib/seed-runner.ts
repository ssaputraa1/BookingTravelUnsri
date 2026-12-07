import {
  BookingStatus,
  PrismaClient,
  Role,
  StatusVerifikasi,
  TripStatus,
} from "@prisma/client";
import bcrypt from "bcrypt";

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
  totalMahasiswa: number;
  totalTrip: number;
  totalBooking: number;
};

export async function runDatabaseSeed(
  prisma: PrismaClient
): Promise<SeedSummary> {
  await prisma.notification.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.trip.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("demo1234", 10);

  // 1. Buat 1 Admin
  const admin = await prisma.user.create({
    data: {
      nama: "Admin Transportasi Unsri",
      email: "admin@demo.id",
      passwordHash,
      noHp: "08117100001",
      role: Role.ADMIN,
    },
  });

  // 2. Buat 4 Supir (2 DISETUJUI, 1 PENDING, 1 DITOLAK)
  const supirDemo = await prisma.user.create({
    data: {
      nama: "Pak Hendra Wijaya",
      email: "supir@demo.id",
      passwordHash,
      noHp: "08127100101",
      role: Role.SUPIR,
      fotoKtp: buatSampleSvgCard(
        "KARTU TANDA PENDUDUK (KTP)",
        "Pak Hendra Wijaya",
        "NIK 1671010101800001",
        "#173F2E"
      ),
      spesifikasiMobil: "Toyota Avanza Putih • BG 1420 UV • 7 Kursi • AC",
      statusVerifikasi: StatusVerifikasi.DISETUJUI,
    },
  });

  const supirDisetujui2 = await prisma.user.create({
    data: {
      nama: "Bang Rizal Saputra",
      email: "rizal.supir@unsri-travel.id",
      passwordHash,
      noHp: "08127100102",
      role: Role.SUPIR,
      fotoKtp: buatSampleSvgCard(
        "KARTU TANDA PENDUDUK (KTP)",
        "Bang Rizal Saputra",
        "NIK 1671020505850002",
        "#1E3A5F"
      ),
      spesifikasiMobil: "Daihatsu Xenia Silver • BG 1882 KL • 7 Kursi • AC",
      statusVerifikasi: StatusVerifikasi.DISETUJUI,
    },
  });

  await prisma.user.create({
    data: {
      nama: "Pak Budi Santoso",
      email: "budi.pending@unsri-travel.id",
      passwordHash,
      noHp: "08127100103",
      role: Role.SUPIR,
      fotoKtp: buatSampleSvgCard(
        "KARTU TANDA PENDUDUK (KTP)",
        "Pak Budi Santoso",
        "NIK 1671031208820003",
        "#78350F"
      ),
      spesifikasiMobil: "Suzuki Ertiga Hitam • BG 1954 MN • 7 Kursi • AC",
      statusVerifikasi: StatusVerifikasi.PENDING,
    },
  });

  const supirDitolak = await prisma.user.create({
    data: {
      nama: "Agus Pratama",
      email: "agus.ditolak@unsri-travel.id",
      passwordHash,
      noHp: "08127100104",
      role: Role.SUPIR,
      fotoKtp: buatSampleSvgCard(
        "KARTU TANDA PENDUDUK (KTP)",
        "Agus Pratama",
        "NIK 1671042009900004",
        "#7F1D1D"
      ),
      spesifikasiMobil: "Honda Mobilio Abu-abu • BG 1109 XY • 6 Kursi",
      statusVerifikasi: StatusVerifikasi.DITOLAK,
    },
  });

  // 3. Buat 12 Mahasiswa (termasuk mahasiswa@demo.id)
  const daftarDataMahasiswa = [
    {
      nama: "Raka Pratama",
      email: "mahasiswa@demo.id",
      noHp: "08137100201",
      nim: "09031282328001",
    },
    {
      nama: "Siti Aisyah Putri",
      email: "siti.aisyah@student.unsri.ac.id",
      noHp: "08137100202",
      nim: "09031282328002",
    },
    {
      nama: "Fajar Nugraha",
      email: "fajar.nugraha@student.unsri.ac.id",
      noHp: "08137100203",
      nim: "09031282328003",
    },
    {
      nama: "Nadia Permata Sari",
      email: "nadia.permata@student.unsri.ac.id",
      noHp: "08137100204",
      nim: "09031282328004",
    },
    {
      nama: "Dimas Aditya",
      email: "dimas.aditya@student.unsri.ac.id",
      noHp: "08137100205",
      nim: "09031282328005",
    },
    {
      nama: "Putri Amelia",
      email: "putri.amelia@student.unsri.ac.id",
      noHp: "08137100206",
      nim: "09031282328006",
    },
    {
      nama: "Bagas Setiawan",
      email: "bagas.setiawan@student.unsri.ac.id",
      noHp: "08137100207",
      nim: "09031282328007",
    },
    {
      nama: "Intan Maharani",
      email: "intan.maharani@student.unsri.ac.id",
      noHp: "08137100208",
      nim: "09031282328008",
    },
    {
      nama: "Rizky Ramadhan",
      email: "rizky.ramadhan@student.unsri.ac.id",
      noHp: "08137100209",
      nim: "09031282328009",
    },
    {
      nama: "Alya Zahra",
      email: "alya.zahra@student.unsri.ac.id",
      noHp: "08137100210",
      nim: "09031282328010",
    },
    {
      nama: "Farhan Akbar",
      email: "farhan.akbar@student.unsri.ac.id",
      noHp: "08137100211",
      nim: "09031282328011",
    },
    {
      nama: "Dewi Lestari",
      email: "dewi.lestari@student.unsri.ac.id",
      noHp: "08137100212",
      nim: "09031282328012",
    },
  ];

  const mahasiswa = await Promise.all(
    daftarDataMahasiswa.map((m) =>
      prisma.user.create({
        data: {
          ...m,
          fotoKpm: buatSampleSvgCard(
            "KARTU PENGENAL MAHASISWA (KPM) UNSRI",
            m.nama,
            `NIM ${m.nim}`,
            "#173F2E"
          ),
          passwordHash,
          role: Role.MAHASISWA,
        },
      })
    )
  );

  // 4. Definisi 8 Trip Palembang <-> Kampus Indralaya beserta booking-nya
  const rencanaTrip: Array<{
    driverId: number;
    titikJemput: string;
    titikTujuan: string;
    waktuBerangkat: Date;
    tarif: number;
    totalKursi: number;
    bookings: Array<{
      userId: number;
      jumlahKursi: number;
      titikJemputPenumpang: string;
      status: BookingStatus;
    }>;
  }> = [
    {
      driverId: supirDemo.id,
      titikJemput: "Kampus Bukit",
      titikTujuan: "Kampus Unsri Indralaya",
      waktuBerangkat: buatWaktuKeberangkatan(1, 6, 30),
      tarif: 25000,
      totalKursi: 7,
      bookings: [
        {
          userId: mahasiswa[0].id,
          jumlahKursi: 2,
          titikJemputPenumpang: "Gerbang Utama Kampus Bukit Besar",
          status: BookingStatus.AKTIF,
        },
        {
          userId: mahasiswa[1].id,
          jumlahKursi: 2,
          titikJemputPenumpang: "Halte Unsri Bukit Besar",
          status: BookingStatus.AKTIF,
        },
        {
          userId: mahasiswa[2].id,
          jumlahKursi: 2,
          titikJemputPenumpang: "Indomaret Jl. Srijaya Negara",
          status: BookingStatus.AKTIF,
        },
      ],
    },
    {
      driverId: supirDemo.id,
      titikJemput: "Simpang Charitas",
      titikTujuan: "Kampus Unsri Indralaya",
      waktuBerangkat: buatWaktuKeberangkatan(1, 7, 30),
      tarif: 28000,
      totalKursi: 6,
      bookings: [
        {
          userId: mahasiswa[3].id,
          jumlahKursi: 2,
          titikJemputPenumpang: "Depan RS RK Charitas",
          status: BookingStatus.AKTIF,
        },
        {
          userId: mahasiswa[4].id,
          jumlahKursi: 3,
          titikJemputPenumpang: "Halte Sudirman Simpang Charitas",
          status: BookingStatus.AKTIF,
        },
        {
          userId: mahasiswa[5].id,
          jumlahKursi: 1,
          titikJemputPenumpang: "Seberang KFC Charitas",
          status: BookingStatus.DIBATALKAN,
        },
      ],
    },
    {
      driverId: supirDisetujui2.id,
      titikJemput: "Km 5",
      titikTujuan: "Kampus Unsri Indralaya",
      waktuBerangkat: buatWaktuKeberangkatan(1, 9, 0),
      tarif: 30000,
      totalKursi: 7,
      bookings: [
        {
          userId: mahasiswa[6].id,
          jumlahKursi: 3,
          titikJemputPenumpang: "Simpang Polda Km 5",
          status: BookingStatus.AKTIF,
        },
        {
          userId: mahasiswa[7].id,
          jumlahKursi: 3,
          titikJemputPenumpang: "Depan Gramedia World Km 7",
          status: BookingStatus.AKTIF,
        },
      ],
    },
    {
      driverId: supirDisetujui2.id,
      titikJemput: "Ampera / Masjid Agung",
      titikTujuan: "Kampus Unsri Indralaya",
      waktuBerangkat: buatWaktuKeberangkatan(1, 11, 0),
      tarif: 27000,
      totalKursi: 6,
      bookings: [
        {
          userId: mahasiswa[8].id,
          jumlahKursi: 3,
          titikJemputPenumpang: "Bundaran Air Mancur Masjid Agung",
          status: BookingStatus.AKTIF,
        },
        {
          userId: mahasiswa[9].id,
          jumlahKursi: 3,
          titikJemputPenumpang: "Pelataran Monpera",
          status: BookingStatus.AKTIF,
        },
      ],
    },
    {
      driverId: supirDemo.id,
      titikJemput: "Plaju / Jakabaring",
      titikTujuan: "Kampus Unsri Indralaya",
      waktuBerangkat: buatWaktuKeberangkatan(1, 13, 30),
      tarif: 25000,
      totalKursi: 7,
      bookings: [
        {
          userId: mahasiswa[10].id,
          jumlahKursi: 2,
          titikJemputPenumpang: "Lobby Utama OPI Mall Jakabaring",
          status: BookingStatus.AKTIF,
        },
      ],
    },
    {
      driverId: supirDemo.id,
      titikJemput: "Kampus Unsri Indralaya",
      titikTujuan: "Kampus Bukit",
      waktuBerangkat: buatWaktuKeberangkatan(1, 16, 0),
      tarif: 25000,
      totalKursi: 7,
      bookings: [
        {
          userId: mahasiswa[0].id,
          jumlahKursi: 1,
          titikJemputPenumpang: "Gedung Fasilkom Unsri Indralaya",
          status: BookingStatus.AKTIF,
        },
        {
          userId: mahasiswa[11].id,
          jumlahKursi: 3,
          titikJemputPenumpang: "Gerbang Lama Unsri Indralaya",
          status: BookingStatus.AKTIF,
        },
        {
          userId: mahasiswa[1].id,
          jumlahKursi: 2,
          titikJemputPenumpang: "Masjid Al-Ghazali Unsri Indralaya",
          status: BookingStatus.AKTIF,
        },
      ],
    },
    {
      driverId: supirDisetujui2.id,
      titikJemput: "Kampus Unsri Indralaya",
      titikTujuan: "Simpang Charitas",
      waktuBerangkat: buatWaktuKeberangkatan(1, 17, 15),
      tarif: 28000,
      totalKursi: 6,
      bookings: [
        {
          userId: mahasiswa[2].id,
          jumlahKursi: 2,
          titikJemputPenumpang: "Perpustakaan Pusat Unsri Indralaya",
          status: BookingStatus.AKTIF,
        },
      ],
    },
    {
      driverId: supirDisetujui2.id,
      titikJemput: "Km 5",
      titikTujuan: "Kampus Unsri Indralaya",
      waktuBerangkat: buatWaktuKeberangkatan(2, 7, 0),
      tarif: 30000,
      totalKursi: 7,
      bookings: [],
    },
  ];

  let totalBookingDibuat = 0;

  for (const item of rencanaTrip) {
    const kursiTerisiAktif = item.bookings
      .filter((b) => b.status === BookingStatus.AKTIF)
      .reduce((acc, b) => acc + b.jumlahKursi, 0);

    const kursiTersedia = item.totalKursi - kursiTerisiAktif;

    if (kursiTersedia < 0 || kursiTersedia > item.totalKursi) {
      throw new Error(
        `Invarian kursiTersedia tidak valid pada trip ${item.titikJemput} -> ${item.titikTujuan}`
      );
    }

    const statusTrip =
      kursiTersedia === 0 ? TripStatus.PENUH : TripStatus.TERSEDIA;

    await prisma.trip.create({
      data: {
        driverId: item.driverId,
        titikJemput: item.titikJemput,
        titikTujuan: item.titikTujuan,
        waktuBerangkat: item.waktuBerangkat,
        tarif: item.tarif,
        totalKursi: item.totalKursi,
        kursiTersedia,
        status: statusTrip,
        bookings: {
          create: item.bookings,
        },
      },
    });

    totalBookingDibuat += item.bookings.length;
  }

  // 5. Notifikasi awal
  await prisma.notification.createMany({
    data: [
      {
        userId: supirDemo.id,
        pesan:
          "Akun supir Anda telah diverifikasi dan DISETUJUI oleh Admin. Anda kini dapat memposting perjalanan.",
        sudahDibaca: true,
      },
      {
        userId: supirDitolak.id,
        pesan:
          "Pengajuan verifikasi akun supir Anda DITOLAK oleh Admin karena dokumen kendaraan belum lengkap.",
        sudahDibaca: false,
      },
      {
        userId: mahasiswa[0].id,
        pesan:
          "Booking 2 kursi untuk rute Kampus Bukit - Kampus Unsri Indralaya berhasil dikonfirmasi.",
        sudahDibaca: false,
      },
      {
        userId: supirDemo.id,
        pesan:
          "Raka Pratama memesan 2 kursi pada perjalanan Kampus Bukit - Kampus Unsri Indralaya.",
        sudahDibaca: false,
      },
      {
        userId: mahasiswa[5].id,
        pesan:
          "Booking 1 kursi Anda untuk rute Simpang Charitas - Kampus Unsri Indralaya telah DIBATALKAN.",
        sudahDibaca: true,
      },
      {
        userId: supirDemo.id,
        pesan:
          "Putri Amelia membatalkan booking 1 kursi pada perjalanan Simpang Charitas - Kampus Unsri Indralaya.",
        sudahDibaca: false,
      },
    ],
  });

  return {
    adminEmail: admin.email,
    totalSupir: 4,
    totalMahasiswa: mahasiswa.length,
    totalTrip: rencanaTrip.length,
    totalBooking: totalBookingDibuat,
  };
}
