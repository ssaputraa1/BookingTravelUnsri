import {
  BookingStatus,
  PaymentStatus,
  PrismaClient,
  Role,
  TripStatus,
} from "@prisma/client";
import { catatBayar, cekInvarian } from "../src/lib/services/ledger";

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
  console.log(`Menjalankan tes konkurensi & kedaluwarsa terhadap ${BASE_URL} ...`);

  try {
    const health = await fetch(`${BASE_URL}/api/health`);
    assert(health.ok, `Health check gagal (HTTP ${health.status})`);
  } catch {
    throw new Error(
      `Server tidak dapat dihubungi di ${BASE_URL}. Jalankan 'npm run dev' terlebih dahulu.`
    );
  }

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
    `Dibutuhkan minimal 5 mahasiswa di database (ditemukan ${students.length}).`
  );

  const studentSessions = await Promise.all(
    students.map(async (student) => ({
      student,
      cookie: await loginAs(student.email, "demo1234"),
    }))
  );

  const marker = `UJI-TAHAP7-${Date.now()}`;
  const createdTripIds: number[] = [];

  try {
    // =========================================================================
    // SKENARIO 1: 5 permintaan booking bersamaan pada trip dengan 1 kursi tersisa
    // =========================================================================
    const testTrip = await prisma.trip.create({
      data: {
        driverId: driver.id,
        titikJemput: `Titik ${marker}`,
        titikTujuan: "Kampus Unsri Indralaya",
        waktuBerangkat: new Date(Date.now() + 5 * 60 * 60 * 1000),
        tarif: 15000,
        totalKursi: 6,
        kursiTersedia: 1,
        status: TripStatus.TERSEDIA,
      },
    });
    createdTripIds.push(testTrip.id);

    console.log(
      `Trip uji #${testTrip.id} dibuat (tarif=15000, kursiTersedia=1). Mengirim 5 POST /api/bookings bersamaan...`
    );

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
        return { student, cookie, status: res.status, body };
      })
    );

    const winners = responses.filter((r) => r.status === 201);
    const rejected = responses.filter((r) => r.status === 409);

    console.log(
      `Hasil 5 request bersamaan -> Berhasil (201): ${winners.length}, Ditolak (409): ${rejected.length}`
    );

    assert(winners.length === 1, `Seharusnya TEPAT 1 berhasil (201), didapat ${winners.length}`);
    assert(rejected.length === 4, `Seharusnya TEPAT 4 ditolak (409), didapat ${rejected.length}`);

    const winner = winners[0];
    const winBooking = winner.body.booking;
    assert(
      winBooking.status === BookingStatus.MENUNGGU_BAYAR,
      `Status booking harus MENUNGGU_BAYAR, didapat ${winBooking.status}`
    );
    assert(winBooking.hargaPerKursi === 15000, "hargaPerKursi harus 15000");
    assert(winBooking.totalBayar === 15000, "totalBayar harus 15000");
    assert(winBooking.komisi === 1200, `komisi harus 1200, didapat ${winBooking.komisi}`);
    assert(
      winBooking.bagianSupir === 13800,
      `bagianSupir harus 13800, didapat ${winBooking.bagianSupir}`
    );

    const tripAfterBook = await prisma.trip.findUnique({
      where: { id: testTrip.id },
    });
    assert(tripAfterBook?.kursiTersedia === 0, "kursiTersedia harus 0");
    assert(tripAfterBook?.status === TripStatus.PENUH, "Status trip harus PENUH");

    console.log(
      "✓ 1. Konkurensi 5 booking bersamaan pada 1 kursi: TEPAT 1 berhasil (MENUNGGU_BAYAR, komisi 1200, supir 13800), 4 ditolak (409), kursi=0, status=PENUH."
    );

    // =========================================================================
    // SKENARIO 2: Lazy expiration — booking lewat expiresAt menjadi KEDALUWARSA & kursi kembali
    // =========================================================================
    await prisma.booking.update({
      where: { id: winBooking.id },
      data: {
        expiresAt: new Date(Date.now() - 60 * 1000), // mundurkan ke 1 menit lalu
      },
    });

    const getTripRes = await fetch(`${BASE_URL}/api/trips/${testTrip.id}`, {
      headers: { Cookie: winner.cookie },
    });
    assert(getTripRes.status === 200, "GET /api/trips/[id] harus 200");
    const getTripData = await getTripRes.json();

    const expiredBookingInDb = await prisma.booking.findUnique({
      where: { id: winBooking.id },
    });
    assert(
      expiredBookingInDb?.status === BookingStatus.KEDALUWARSA,
      `Booking yang lewat expiresAt harus KEDALUWARSA, didapat ${expiredBookingInDb?.status}`
    );
    assert(
      getTripData.trip.kursiTersedia === 1 &&
        getTripData.trip.status === TripStatus.TERSEDIA,
      `Kursi harus kembali menjadi 1 & status TERSEDIA (kursi=${getTripData.trip.kursiTersedia}, status=${getTripData.trip.status})`
    );
    console.log(
      "✓ 2. Lazy expiration via GET /api/trips/[id]: booking lewat expiresAt menjadi KEDALUWARSA & kursi kembali (1, TERSEDIA)."
    );

    // =========================================================================
    // SKENARIO 3: Pembatalan MENUNGGU_BAYAR kapan saja vs LUNAS (> CANCEL_CUTOFF_HOURS)
    // =========================================================================
    const nearTrip = await prisma.trip.create({
      data: {
        driverId: driver.id,
        titikJemput: `Dekat ${marker}`,
        titikTujuan: "Kampus Unsri Indralaya",
        waktuBerangkat: new Date(Date.now() + 60 * 60 * 1000), // 1 jam lagi
        tarif: 15000,
        totalKursi: 6,
        kursiTersedia: 4,
        status: TripStatus.TERSEDIA,
      },
    });
    createdTripIds.push(nearTrip.id);

    // 3a. MENUNGGU_BAYAR pada trip 1 jam lagi -> boleh dibatalkan kapan saja (200)
    const pendingBookRes = await fetch(`${BASE_URL}/api/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: winner.cookie },
      body: JSON.stringify({
        tripId: nearTrip.id,
        jumlahKursi: 1,
        titikJemputPenumpang: "Halte Uji Pending",
      }),
    });
    assert(pendingBookRes.status === 201, "Booking MENUNGGU_BAYAR harus berhasil");
    const pendingBookingId: number = (await pendingBookRes.json()).booking.id;

    const cancelPendingRes = await fetch(
      `${BASE_URL}/api/bookings/${pendingBookingId}/cancel`,
      { method: "PATCH", headers: { Cookie: winner.cookie } }
    );
    assert(
      cancelPendingRes.status === 200,
      `Pembatalan MENUNGGU_BAYAR harus 200 kapan saja, didapat ${cancelPendingRes.status}`
    );

    const ledgerPendingCount = await prisma.ledgerEntry.count({
      where: { bookingId: pendingBookingId },
    });
    assert(ledgerPendingCount === 0, "Pembatalan MENUNGGU_BAYAR tidak boleh menulis ledger");
    console.log("✓ 3a. Pembatalan MENUNGGU_BAYAR berhasil kapan saja tanpa menyentuh ledger.");

    // 3b. LUNAS pada trip 1 jam lagi (<= CANCEL_CUTOFF_HOURS) -> ditolak 400
    const lunasNearBooking = await prisma.booking.create({
      data: {
        tripId: nearTrip.id,
        userId: studentSessions[1].student.id,
        jumlahKursi: 1,
        titikJemputPenumpang: "Halte Uji Lunas Dekat",
        hargaPerKursi: 15000,
        totalBayar: 15000,
        komisi: 1200,
        bagianSupir: 13800,
        status: BookingStatus.LUNAS,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });
    await prisma.payment.create({
      data: {
        bookingId: lunasNearBooking.id,
        kodeQris: `QRIS-TEST-${lunasNearBooking.id}`,
        nominal: 15000,
        status: PaymentStatus.BERHASIL,
        paidAt: new Date(),
      },
    });
    await catatBayar({
      bookingId: lunasNearBooking.id,
      driverId: driver.id,
      totalBayar: 15000,
      komisi: 1200,
      bagianSupir: 13800,
      keterangan: `Test bayar ${marker}`,
    });

    const lateCancelRes = await fetch(
      `${BASE_URL}/api/bookings/${lunasNearBooking.id}/cancel`,
      { method: "PATCH", headers: { Cookie: studentSessions[1].cookie } }
    );
    assert(
      lateCancelRes.status === 400,
      `Pembatalan LUNAS <= 2 jam harus ditolak 400, didapat ${lateCancelRes.status}`
    );
    console.log("✓ 3b. Pembatalan LUNAS <= 2 jam ditolak (400).");

    // 3c. LUNAS pada trip 5 jam lagi (> CANCEL_CUTOFF_HOURS) -> berhasil 200 + refund penuh + invarian valid
    const lunasFarBooking = await prisma.booking.create({
      data: {
        tripId: testTrip.id,
        userId: studentSessions[2].student.id,
        jumlahKursi: 1,
        titikJemputPenumpang: "Halte Uji Lunas Jauh",
        hargaPerKursi: 15000,
        totalBayar: 15000,
        komisi: 1200,
        bagianSupir: 13800,
        status: BookingStatus.LUNAS,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });
    await prisma.trip.update({
      where: { id: testTrip.id },
      data: { kursiTersedia: 0, status: TripStatus.PENUH },
    });
    await prisma.payment.create({
      data: {
        bookingId: lunasFarBooking.id,
        kodeQris: `QRIS-TEST-${lunasFarBooking.id}`,
        nominal: 15000,
        status: PaymentStatus.BERHASIL,
        paidAt: new Date(),
      },
    });
    await catatBayar({
      bookingId: lunasFarBooking.id,
      driverId: driver.id,
      totalBayar: 15000,
      komisi: 1200,
      bagianSupir: 13800,
      keterangan: `Test bayar jauh ${marker}`,
    });

    const refundRes = await fetch(
      `${BASE_URL}/api/bookings/${lunasFarBooking.id}/cancel`,
      { method: "PATCH", headers: { Cookie: studentSessions[2].cookie } }
    );
    assert(
      refundRes.status === 200,
      `Pembatalan LUNAS > 2 jam harus 200, didapat ${refundRes.status}`
    );

    const tripAfterRefund = await prisma.trip.findUnique({
      where: { id: testTrip.id },
    });
    assert(
      tripAfterRefund?.kursiTersedia === 1 &&
        tripAfterRefund?.status === TripStatus.TERSEDIA,
      "Setelah refund, kursi kembali 1 dan status kembali TERSEDIA"
    );

    await cekInvarian(prisma);
    console.log("✓ 3c. Pembatalan LUNAS > 2 jam berhasil (refund penuh, kursi kembali, cekInvarian VALID).");

    console.log("\nSEMUA TES TAHAP 7 (PENGGANTI) LULUS 100%!");
  } finally {
    // Hapus ledger terkait booking uji sebelum menghapus booking/trip (onDelete: Restrict)
    if (createdTripIds.length > 0) {
      const testBookings = await prisma.booking.findMany({
        where: { tripId: { in: createdTripIds } },
        select: { id: true },
      });
      const testBookingIds = testBookings.map((b) => b.id);

      if (testBookingIds.length > 0) {
        await prisma.ledgerEntry.deleteMany({
          where: { bookingId: { in: testBookingIds } },
        });
      }

      await prisma.trip.deleteMany({
        where: { id: { in: createdTripIds } },
      });
    }

    await prisma.notification.deleteMany({
      where: { pesan: { contains: marker } },
    });
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("\nTES GAGAL:", err);
  process.exit(1);
});
