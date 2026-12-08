// DEMO ONLY: Skrip pengujian otomatis alur bayar -> selesai -> tarik & invarian ledger (Tahap 9)
import {
  BookingStatus,
  LedgerAccount,
  PaymentStatus,
  PrismaClient,
  TripStatus,
  WithdrawalStatus,
} from "@prisma/client";
import { cekInvarian, hitungSaldoSupir } from "../src/lib/services/ledger";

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
  console.log(
    `Menjalankan tes alur bayar -> selesai -> tarik terhadap ${BASE_URL} ...`
  );

  try {
    const health = await fetch(`${BASE_URL}/api/health`);
    assert(health.ok, `Health check gagal (HTTP ${health.status})`);
  } catch {
    throw new Error(
      `Server tidak dapat dihubungi di ${BASE_URL}. Jalankan 'npm run dev' terlebih dahulu.`
    );
  }

  const [driver, student, admin] = await Promise.all([
    prisma.user.findUnique({ where: { email: "supir@demo.id" } }),
    prisma.user.findUnique({ where: { email: "mahasiswa@demo.id" } }),
    prisma.user.findUnique({ where: { email: "admin@demo.id" } }),
  ]);
  assert(driver, "Supir demo (supir@demo.id) tidak ditemukan.");
  assert(student, "Mahasiswa demo (mahasiswa@demo.id) tidak ditemukan.");
  assert(admin, "Admin demo (admin@demo.id) tidak ditemukan.");

  const [driverCookie, studentCookie, adminCookie] = await Promise.all([
    loginAs(driver.email, "demo1234"),
    loginAs(student.email, "demo1234"),
    loginAs(admin.email, "demo1234"),
  ]);

  const marker = `UJI-TAHAP9-${Date.now()}`;
  const createdTripIds: number[] = [];
  const createdWithdrawalIds: number[] = [];

  try {
    const saldoAwal = await hitungSaldoSupir(driver.id, prisma);

    // 1. Buat trip uji (tarif 15000, 6 kursi)
    const testTrip = await prisma.trip.create({
      data: {
        driverId: driver.id,
        titikJemput: `Km 5 ${marker}`,
        titikTujuan: "Kampus Unsri Indralaya",
        waktuBerangkat: new Date(Date.now() + 4 * 60 * 60 * 1000),
        tarif: 15000,
        totalKursi: 6,
        kursiTersedia: 6,
        status: TripStatus.TERSEDIA,
      },
    });
    createdTripIds.push(testTrip.id);

    // 2. Mahasiswa booking 2 kursi (total Rp30.000, komisi Rp2.400, bagianSupir Rp27.600)
    const bookRes = await fetch(`${BASE_URL}/api/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: studentCookie },
      body: JSON.stringify({
        tripId: testTrip.id,
        jumlahKursi: 2,
        titikJemputPenumpang: `Halte ${marker}`,
      }),
    });
    assert(bookRes.status === 201, `POST /api/bookings harus 201, didapat ${bookRes.status}`);
    const bookData = await bookRes.json();
    const bookingId: number = bookData.booking.id;
    const paymentId: number = bookData.payment.id;

    // 3. DEMO ONLY: Bayar lewat simulate-pay
    const payRes = await fetch(
      `${BASE_URL}/api/payments/${paymentId}/simulate-pay`,
      { method: "POST", headers: { Cookie: studentCookie } }
    );
    assert(payRes.status === 200, `simulate-pay harus 200, didapat ${payRes.status}`);
    const payData = await payRes.json();
    assert(payData.payment.status === PaymentStatus.BERHASIL, "Payment harus BERHASIL");
    assert(payData.booking.status === BookingStatus.LUNAS, "Booking harus LUNAS");

    const saldoSetelahBayarRes = await fetch(`${BASE_URL}/api/driver/saldo`, {
      headers: { Cookie: driverCookie },
    });
    assert(saldoSetelahBayarRes.status === 200, "GET /api/driver/saldo harus 200");
    const saldoSetelahBayar = await saldoSetelahBayarRes.json();
    assert(
      saldoSetelahBayar.saldoTertahan === saldoAwal.saldoTertahan + 27600,
      `saldoTertahan harus bertambah 27600 (${saldoAwal.saldoTertahan + 27600}), didapat ${saldoSetelahBayar.saldoTertahan}`
    );
    console.log("✓ 1. Bayar berhasil: saldoTertahan supir bertambah Rp27.600.");

    // 4. Supir menandai trip SELESAI (2x untuk menguji idempotensi)
    const selesaiRes1 = await fetch(
      `${BASE_URL}/api/trips/${testTrip.id}/status`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: driverCookie },
        body: JSON.stringify({ status: "SELESAI" }),
      }
    );
    assert(selesaiRes1.status === 200, `PATCH status SELESAI #1 harus 200, didapat ${selesaiRes1.status}`);

    const selesaiRes2 = await fetch(
      `${BASE_URL}/api/trips/${testTrip.id}/status`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: driverCookie },
        body: JSON.stringify({ status: "SELESAI" }),
      }
    );
    assert(selesaiRes2.status === 200, `PATCH status SELESAI #2 (idempoten) harus 200, didapat ${selesaiRes2.status}`);
    const selesaiData2 = await selesaiRes2.json();
    assert(selesaiData2.alreadyUpdated === true, "Pemanggilan SELESAI ke-2 harus alreadyUpdated=true");

    const bookingSettled = await prisma.booking.findUnique({
      where: { id: bookingId },
    });
    assert(bookingSettled?.status === BookingStatus.SELESAI, "Booking harus berstatus SELESAI");

    const ledgerBookingCount = await prisma.ledgerEntry.count({
      where: { bookingId },
    });
    assert(
      ledgerBookingCount === 7,
      `LedgerEntry per booking (3 bayar + 4 selesai) harus tepat 7 baris, didapat ${ledgerBookingCount}`
    );

    const saldoSetelahSelesai = await hitungSaldoSupir(driver.id, prisma);
    assert(
      saldoSetelahSelesai.saldoTertahan === saldoAwal.saldoTertahan,
      "saldoTertahan harus kembali ke nilai awal setelah trip SELESAI"
    );
    assert(
      saldoSetelahSelesai.saldoTersedia === saldoAwal.saldoTersedia + 27600,
      `saldoTersedia harus bertambah 27600 (${saldoAwal.saldoTersedia + 27600}), didapat ${saldoSetelahSelesai.saldoTersedia}`
    );
    console.log("✓ 2. Trip SELESAI berhasil & idempoten: saldo pindah ke SUPIR_TERSEDIA.");

    // 5. Penarikan saldo supir + penjagaan batas saldo tersedia dikurangi DIAJUKAN
    const saldoViewSebelumTarikRes = await fetch(`${BASE_URL}/api/driver/saldo`, {
      headers: { Cookie: driverCookie },
    });
    const saldoViewSebelumTarik = await saldoViewSebelumTarikRes.json();
    const batasTarik: number = saldoViewSebelumTarik.batasBisaDitarik;
    assert(batasTarik >= 27600, `batasBisaDitarik minimal 27600, didapat ${batasTarik}`);

    // Tolak jika melebihi batas
    const overWdRes = await fetch(`${BASE_URL}/api/driver/withdrawals`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: driverCookie },
      body: JSON.stringify({ jumlah: batasTarik + 5000 }),
    });
    assert(overWdRes.status === 400, `Penarikan melebihi batas harus ditolak 400, didapat ${overWdRes.status}`);

    // Ajukan penarikan valid Rp27.600
    const wdRes = await fetch(`${BASE_URL}/api/driver/withdrawals`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: driverCookie },
      body: JSON.stringify({ jumlah: 27600 }),
    });
    assert(wdRes.status === 201, `POST /api/driver/withdrawals harus 201, didapat ${wdRes.status}`);
    const wdData = await wdRes.json();
    const withdrawalId: number = wdData.withdrawal.id;
    createdWithdrawalIds.push(withdrawalId);
    assert(wdData.withdrawal.status === WithdrawalStatus.DIAJUKAN, "Status awal penarikan harus DIAJUKAN");

    // Tolak pengajuan ke-2 yang melampaui (saldoTersedia - penarikan DIAJUKAN)
    const doubleOverWdRes = await fetch(`${BASE_URL}/api/driver/withdrawals`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: driverCookie },
      body: JSON.stringify({ jumlah: batasTarik }),
    });
    assert(
      doubleOverWdRes.status === 400,
      `Pengajuan ke-2 melebihi sisa batas harus ditolak 400, didapat ${doubleOverWdRes.status}`
    );

    // 6. Admin menyetujui penarikan -> catatPenarikan + Notification ke supir
    const approveRes = await fetch(
      `${BASE_URL}/api/admin/withdrawals/${withdrawalId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({ status: "DISETUJUI" }),
      }
    );
    assert(approveRes.status === 200, `PATCH admin withdrawal harus 200, didapat ${approveRes.status}`);
    const approveData = await approveRes.json();
    assert(approveData.withdrawal.status === WithdrawalStatus.DISETUJUI, "Status withdrawal harus DISETUJUI");

    const wdNotif = await prisma.notification.findFirst({
      where: {
        userId: driver.id,
        pesan: { contains: `Penarikan saldo #${withdrawalId}` },
      },
    });
    assert(wdNotif, "Notification persetujuan penarikan untuk supir harus tercipta");

    const saldoAkhirSupir = await hitungSaldoSupir(driver.id, prisma);
    assert(
      saldoAkhirSupir.saldoTersedia === saldoAwal.saldoTersedia &&
        saldoAkhirSupir.saldoTersedia >= 0 &&
        saldoAkhirSupir.saldoTertahan >= 0,
      "Saldo akhir supir tidak boleh negatif dan kembali sesuai pencairan"
    );
    console.log("✓ 3. Penarikan Rp27.600 diajukan & disetujui admin: ledger & notifikasi akurat, saldo >= 0.");

    // 7. Cek GET /api/admin/keuangan dan cekInvarian()
    const keuRes = await fetch(`${BASE_URL}/api/admin/keuangan`, {
      headers: { Cookie: adminCookie },
    });
    assert(keuRes.status === 200, `GET /api/admin/keuangan harus 200, didapat ${keuRes.status}`);
    const keuData = await keuRes.json();
    assert(
      keuData.invarian.valid === true && keuData.invarian.selisih === 0,
      `Invarian keuangan admin harus valid dengan selisih 0, didapat ${JSON.stringify(keuData.invarian)}`
    );

    const hasilInvarian = await cekInvarian(prisma);
    assert(hasilInvarian.valid && hasilInvarian.selisih === 0, "cekInvarian() harus selisih 0");

    // Pastikan tidak ada baris saldo supir negatif di seluruh platform
    const perSupirSaldo = await prisma.ledgerEntry.groupBy({
      by: ["driverId", "akun"],
      where: {
        driverId: { not: null },
        akun: { in: [LedgerAccount.SUPIR_TERTAHAN, LedgerAccount.SUPIR_TERSEDIA] },
      },
      _sum: { jumlah: true },
    });
    for (const row of perSupirSaldo) {
      assert((row._sum.jumlah ?? 0) >= 0, `Saldo supir negatif terdeteksi pada driverId=${row.driverId}`);
    }

    console.log("✓ 4. GET /api/admin/keuangan & cekInvarian(): selisih 0 dan semua saldo supir >= 0.");
    console.log("\nSEMUA TES TAHAP 9 (PENGGANTI) LULUS 100%!");
  } finally {
    if (createdWithdrawalIds.length > 0) {
      await prisma.ledgerEntry.deleteMany({
        where: { withdrawalId: { in: createdWithdrawalIds } },
      });
      await prisma.withdrawal.deleteMany({
        where: { id: { in: createdWithdrawalIds } },
      });
      for (const wdId of createdWithdrawalIds) {
        await prisma.notification.deleteMany({
          where: { pesan: { contains: `Penarikan saldo #${wdId}` } },
        });
      }
    }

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
  console.error("\nTES TAHAP 9 GAGAL:", err);
  process.exit(1);
});
