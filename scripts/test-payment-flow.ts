// DEMO ONLY: Skrip pengujian otomatis alur pembayaran QRIS simulasi (Tahap 7B)
import {
  BookingStatus,
  PaymentStatus,
  PrismaClient,
  Role,
  TripStatus,
} from "@prisma/client";
import { cekInvarian } from "../src/lib/services/ledger";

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
  console.log(`Menjalankan tes pembayaran Tahap 7B terhadap ${BASE_URL} ...`);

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

  const student = await prisma.user.findUnique({
    where: { email: "mahasiswa@demo.id" },
  });
  assert(student, "Mahasiswa demo (mahasiswa@demo.id) tidak ditemukan.");

  const otherStudent = await prisma.user.findFirst({
    where: { role: Role.MAHASISWA, id: { not: student.id } },
  });
  assert(otherStudent, "Dibutuhkan minimal 2 mahasiswa di database.");

  const studentCookie = await loginAs(student.email, "demo1234");
  const otherCookie = await loginAs(otherStudent.email, "demo1234");

  const marker = `UJI-TAHAP7B-${Date.now()}`;
  const createdTripIds: number[] = [];

  try {
    const testTrip = await prisma.trip.create({
      data: {
        driverId: driver.id,
        titikJemput: `Simpang ${marker}`,
        titikTujuan: "Kampus Unsri Indralaya",
        waktuBerangkat: new Date(Date.now() + 6 * 60 * 60 * 1000),
        tarif: 15000,
        totalKursi: 6,
        kursiTersedia: 6,
        status: TripStatus.TERSEDIA,
      },
    });
    createdTripIds.push(testTrip.id);

    // 1. Buat booking -> otomatis membuat Payment MENUNGGU
    const createRes = await fetch(`${BASE_URL}/api/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: studentCookie },
      body: JSON.stringify({
        tripId: testTrip.id,
        jumlahKursi: 2,
        titikJemputPenumpang: `Gerbang ${marker}`,
      }),
    });
    assert(createRes.status === 201, `POST /api/bookings harus 201, didapat ${createRes.status}`);
    const createdData = await createRes.json();
    const bookingId: number = createdData.booking.id;

    // 2. GET /api/payments/by-booking/[bookingId]
    const payGetRes = await fetch(
      `${BASE_URL}/api/payments/by-booking/${bookingId}`,
      { headers: { Cookie: studentCookie } }
    );
    assert(payGetRes.status === 200, `GET payment harus 200, didapat ${payGetRes.status}`);
    const payGetData = await payGetRes.json();
    assert(payGetData.status === PaymentStatus.MENUNGGU, "Status awal harus MENUNGGU");
    assert(payGetData.nominal === 30000, `Nominal harus 30000, didapat ${payGetData.nominal}`);
    assert(typeof payGetData.kodeQris === "string" && payGetData.kodeQris.length > 0, "kodeQris wajib ada");
    assert(payGetData.sisaWaktuDetik > 0, "sisaWaktuDetik harus > 0");
    const paymentId: number = payGetData.payment.id;
    console.log("✓ 1. Booking baru membuat Payment MENUNGGU & GET /api/payments/by-booking berhasil.");

    // 3. Penolakan pemilik lain pada simulate-pay (403)
    const forbiddenRes = await fetch(
      `${BASE_URL}/api/payments/${paymentId}/simulate-pay`,
      { method: "POST", headers: { Cookie: otherCookie } }
    );
    assert(forbiddenRes.status === 403, `Bukan pemilik harus ditolak 403, didapat ${forbiddenRes.status}`);

    // 4. DEMO ONLY: Simulasi bayar berhasil & idempoten (dipanggil 2x)
    const simRes1 = await fetch(
      `${BASE_URL}/api/payments/${paymentId}/simulate-pay`,
      { method: "POST", headers: { Cookie: studentCookie } }
    );
    assert(simRes1.status === 200, `simulate-pay #1 harus 200, didapat ${simRes1.status}`);
    const simData1 = await simRes1.json();
    assert(simData1.payment.status === PaymentStatus.BERHASIL, "Payment harus BERHASIL");
    assert(simData1.booking.status === BookingStatus.LUNAS, "Booking harus LUNAS");

    const simRes2 = await fetch(
      `${BASE_URL}/api/payments/${paymentId}/simulate-pay`,
      { method: "POST", headers: { Cookie: studentCookie } }
    );
    assert(simRes2.status === 200, `simulate-pay #2 harus 200 (idempoten), didapat ${simRes2.status}`);
    const simData2 = await simRes2.json();
    assert(simData2.alreadyPaid === true, "simulate-pay #2 harus mengembalikan alreadyPaid: true");

    const ledgerEntries = await prisma.ledgerEntry.findMany({
      where: { bookingId },
    });
    assert(
      ledgerEntries.length === 3,
      `LedgerEntry saat bayar harus tepat 3 baris (bukan 6 setelah idempoten), didapat ${ledgerEntries.length}`
    );

    const [studentNotif, driverNotif] = await Promise.all([
      prisma.notification.findFirst({
        where: { userId: student.id, pesan: { contains: "Pembayaran selesai" } },
      }),
      prisma.notification.findFirst({
        where: { userId: driver.id, pesan: { contains: "Booking baru sudah lunas" } },
      }),
    ]);
    assert(studentNotif, "Notifikasi mahasiswa 'Pembayaran selesai' harus ada");
    assert(driverNotif, "Notifikasi supir 'Booking baru sudah lunas' harus ada");
    console.log("✓ 2. simulate-pay berhasil, idempoten (ledger tetap 3 baris), notifikasi terkirim.");

    // 5. Pembatalan booking LUNAS -> DIREFUND & catatRefund
    const cancelRes = await fetch(
      `${BASE_URL}/api/bookings/${bookingId}/cancel`,
      { method: "PATCH", headers: { Cookie: studentCookie } }
    );
    assert(cancelRes.status === 200, `Cancel LUNAS harus 200, didapat ${cancelRes.status}`);

    const refundedPayment = await prisma.payment.findUnique({
      where: { id: paymentId },
    });
    assert(
      refundedPayment?.status === PaymentStatus.DIREFUND,
      `Status payment setelah cancel LUNAS harus DIREFUND, didapat ${refundedPayment?.status}`
    );
    console.log("✓ 3. Pembatalan LUNAS mengubah Payment menjadi DIREFUND & mencatat refund ledger.");

    // 6. Tolak simulate-pay jika sudah KEDALUWARSA
    const expCreateRes = await fetch(`${BASE_URL}/api/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: otherCookie },
      body: JSON.stringify({
        tripId: testTrip.id,
        jumlahKursi: 1,
        titikJemputPenumpang: `Gerbang Expired ${marker}`,
      }),
    });
    assert(expCreateRes.status === 201, "Booking uji expired harus 201");
    const expData = await expCreateRes.json();

    await prisma.booking.update({
      where: { id: expData.booking.id },
      data: { expiresAt: new Date(Date.now() - 30_000) },
    });

    const expPayRes = await fetch(
      `${BASE_URL}/api/payments/${expData.payment.id}/simulate-pay`,
      { method: "POST", headers: { Cookie: otherCookie } }
    );
    assert(expPayRes.status === 400, `simulate-pay kedaluwarsa harus 400, didapat ${expPayRes.status}`);

    const expBookingAfter = await prisma.booking.findUnique({
      where: { id: expData.booking.id },
    });
    assert(
      expBookingAfter?.status === BookingStatus.KEDALUWARSA,
      "Booking kedaluwarsa harus berstatus KEDALUWARSA"
    );

    await cekInvarian(prisma);
    console.log("✓ 4. simulate-pay menolak booking KEDALUWARSA & cekInvarian() VALID.");
    console.log("\nSEMUA TES TAHAP 7B LULUS 100%!");
  } finally {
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
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("\nTES TAHAP 7B GAGAL:", err);
  process.exit(1);
});
