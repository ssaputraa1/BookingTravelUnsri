import { BookingStatus, PrismaClient, Role, TripStatus } from "@prisma/client";

const prisma = new PrismaClient();
const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`GAGAL ASSERTION: ${message}`);
  }
}

function extractAuthCookie(response: Response): string {
  const setCookie = response.headers.get("set-cookie") || "";
  const match = setCookie.match(/auth_token=([^;]*)/);
  return match ? `auth_token=${match[1]}` : "";
}

async function loginAs(email: string, password: string): Promise<string> {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert(res.status === 200, `Login gagal untuk ${email} (HTTP ${res.status})`);
  const cookie = extractAuthCookie(res);
  assert(cookie.length > 0, `Cookie auth_token tidak ditemukan untuk ${email}`);
  return cookie;
}

async function main() {
  console.log(`Menjalankan tes konkurensi booking terhadap ${BASE_URL} ...`);

  // 0. Cek apakah server berjalan
  try {
    const health = await fetch(`${BASE_URL}/api/health`);
    assert(health.ok, `Health check gagal (HTTP ${health.status})`);
  } catch {
    throw new Error(
      `Server tidak dapat dihubungi di ${BASE_URL}. Jalankan 'npm run dev' terlebih dahulu sebelum menjalankan tes ini.`
    );
  }

  // Ambil 1 supir DISETUJUI dan 5 mahasiswa dari database seed
  const driver = await prisma.user.findUnique({
    where: { email: "supir@demo.id" },
  });
  assert(driver, "Supir demo (supir@demo.id) tidak ditemukan. Jalankan 'npx prisma db seed'.");

  const students = await prisma.user.findMany({
    where: { role: Role.MAHASISWA },
    orderBy: { id: "asc" },
    take: 5,
  });
  assert(
    students.length === 5,
    `Dibutuhkan minimal 5 mahasiswa di database (ditemukan ${students.length}). Jalankan 'npx prisma db seed'.`
  );

  // Login ke-5 mahasiswa untuk mendapatkan 5 cookie sesi berbeda
  const studentSessions = await Promise.all(
    students.map(async (student) => ({
      student,
      cookie: await loginAs(student.email, "demo1234"),
    }))
  );

  const marker = `UJI-KONKURENSI-${Date.now()}`;
  const createdTripIds: number[] = [];

  try {
    // 1. Buat trip uji dengan TEPAT 1 kursi tersisa (berangkat 5 jam lagi)
    const testTrip = await prisma.trip.create({
      data: {
        driverId: driver.id,
        titikJemput: `Titik ${marker}`,
        titikTujuan: "Kampus Unsri Indralaya",
        waktuBerangkat: new Date(Date.now() + 5 * 60 * 60 * 1000),
        tarif: 25000,
        totalKursi: 5,
        kursiTersedia: 1,
        status: TripStatus.TERSEDIA,
      },
    });
    createdTripIds.push(testTrip.id);

    console.log(
      `Trip uji #${testTrip.id} dibuat dengan kursiTersedia = 1. Mengirim 5 permintaan POST /api/bookings bersamaan...`
    );

    // 2. Simulasikan 5 permintaan booking bersamaan pada 1 kursi terakhir
    const responses = await Promise.all(
      studentSessions.map(async ({ student, cookie }, idx) => {
        const res = await fetch(`${BASE_URL}/api/bookings`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: cookie,
          },
          body: JSON.stringify({
            tripId: testTrip.id,
            jumlahKursi: 1,
            titikJemputPenumpang: `Gerbang Uji #${idx + 1}`,
          }),
        });
        const body = await res.json();
        return {
          student,
          cookie,
          status: res.status,
          body,
        };
      })
    );

    const winners = responses.filter((r) => r.status === 201);
    const rejected = responses.filter((r) => r.status === 409);

    console.log(
      `Hasil 5 request bersamaan -> Berhasil (201): ${winners.length}, Ditolak (409): ${rejected.length}`
    );

    assert(
      winners.length === 1,
      `Seharusnya TEPAT 1 request yang berhasil (201), tetapi didapat ${winners.length}`
    );
    assert(
      rejected.length === 4,
      `Seharusnya TEPAT 4 request yang ditolak (409), tetapi didapat ${rejected.length}`
    );

    const winner = winners[0];
    const winningBookingId: number = winner.body.booking.id;

    // Verifikasi konsistensi database setelah race condition
    const tripAfterBook = await prisma.trip.findUnique({
      where: { id: testTrip.id },
    });
    assert(tripAfterBook, "Trip uji tidak ditemukan");
    assert(
      tripAfterBook.kursiTersedia === 0,
      `kursiTersedia seharusnya 0, tetapi didapat ${tripAfterBook.kursiTersedia}`
    );
    assert(
      tripAfterBook.status === TripStatus.PENUH,
      `Status trip seharusnya PENUH, tetapi didapat ${tripAfterBook.status}`
    );

    const activeBookingsCount = await prisma.booking.count({
      where: { tripId: testTrip.id, status: BookingStatus.AKTIF },
    });
    assert(
      activeBookingsCount === 1,
      `Jumlah booking AKTIF seharusnya 1, tetapi didapat ${activeBookingsCount}`
    );

    // Verifikasi notifikasi booking dibuat untuk mahasiswa pemenang & supir
    const bookingNotifications = await prisma.notification.findMany({
      where: {
        pesan: { contains: marker },
      },
    });
    assert(
      bookingNotifications.some((n) => n.userId === winner.student.id),
      "Notifikasi booking untuk mahasiswa tidak ditemukan"
    );
    assert(
      bookingNotifications.some((n) => n.userId === driver.id),
      "Notifikasi booking untuk supir tidak ditemukan"
    );
    console.log("✓ 1. Konkurensi 5 booking bersamaan pada 1 kursi: TEPAT 1 berhasil, 4 ditolak (409), kursi=0, status=PENUH, notifikasi terkirim.");

    // 3. Verifikasi pembatalan (> 2 jam sebelum berangkat) mengembalikan kursi & status TERSEDIA + notifikasi
    const cancelRes = await fetch(
      `${BASE_URL}/api/bookings/${winningBookingId}/cancel`,
      {
        method: "PATCH",
        headers: { Cookie: winner.cookie },
      }
    );
    const cancelBody = await cancelRes.json();
    assert(
      cancelRes.status === 200,
      `Pembatalan > 2 jam seharusnya 200, tetapi didapat ${cancelRes.status}: ${JSON.stringify(cancelBody)}`
    );

    const tripAfterCancel = await prisma.trip.findUnique({
      where: { id: testTrip.id },
    });
    assert(
      tripAfterCancel?.kursiTersedia === 1 &&
        tripAfterCancel?.status === TripStatus.TERSEDIA,
      `Setelah batal, kursiTersedia harus kembali 1 & status TERSEDIA (didapat kursi=${tripAfterCancel?.kursiTersedia}, status=${tripAfterCancel?.status})`
    );

    const totalNotificationsAfterCancel = await prisma.notification.count({
      where: { pesan: { contains: marker } },
    });
    assert(
      totalNotificationsAfterCancel === 4,
      `Seharusnya ada 4 notifikasi (2 booking + 2 batal), didapat ${totalNotificationsAfterCancel}`
    );
    console.log("✓ 2. Pembatalan > 2 jam berhasil: kursiTersedia kembali 1, status kembali TERSEDIA, notifikasi batal (mahasiswa + supir) terkirim.");

    // 4. Verifikasi aturan H-2 jam: trip berangkat 1 jam lagi TIDAK boleh dibatalkan
    const nearTrip = await prisma.trip.create({
      data: {
        driverId: driver.id,
        titikJemput: `Dekat ${marker}`,
        titikTujuan: "Kampus Unsri Indralaya",
        waktuBerangkat: new Date(Date.now() + 60 * 60 * 1000), // 1 jam lagi (< 2 jam)
        tarif: 25000,
        totalKursi: 5,
        kursiTersedia: 4,
        status: TripStatus.TERSEDIA,
      },
    });
    createdTripIds.push(nearTrip.id);

    const nearBooking = await prisma.booking.create({
      data: {
        tripId: nearTrip.id,
        userId: winner.student.id,
        jumlahKursi: 1,
        titikJemputPenumpang: "Halte Uji Dekat",
        status: BookingStatus.AKTIF,
      },
    });

    const lateCancelRes = await fetch(
      `${BASE_URL}/api/bookings/${nearBooking.id}/cancel`,
      {
        method: "PATCH",
        headers: { Cookie: winner.cookie },
      }
    );
    assert(
      lateCancelRes.status === 400,
      `Pembatalan <= 2 jam seharusnya ditolak 400, tetapi didapat ${lateCancelRes.status}`
    );
    console.log("✓ 3. Pembatalan <= 2 jam sebelum keberangkatan ditolak (400) sesuai aturan bisnis.");

    console.log("\nSEMUA TES KONKURENSI & ATURAN BOOKING LULUS 100%!");
  } finally {
    // Bersihkan seluruh data uji agar database tetap bersih
    await prisma.notification.deleteMany({
      where: { pesan: { contains: marker } },
    });
    if (createdTripIds.length > 0) {
      await prisma.trip.deleteMany({
        where: { id: { in: createdTripIds } },
      });
    }
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("\nTES GAGAL:", err);
  process.exit(1);
});
