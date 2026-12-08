import { prisma } from "../src/lib/prisma";
import { jalankanSeedLengkap } from "../src/lib/services/seed";

function rp(nominal: number): string {
  return `Rp${nominal.toLocaleString("id-ID")}`;
}

async function main() {
  console.log("Mengosongkan data lama dan menjalankan seed database...");
  const summary = await jalankanSeedLengkap(prisma);

  console.log("\n=== SEED SELESAI ===");
  console.log(`- Admin     : 1 (${summary.adminEmail})`);
  console.log(
    `- Supir     : ${summary.totalSupir} (${summary.totalSupirDisetujui} DISETUJUI, 1 PENDING, 1 DITOLAK)`
  );
  console.log(
    `- Mahasiswa : ${summary.totalMahasiswa} (termasuk mahasiswa@demo.id)`
  );
  console.log(
    `- Trip      : ${summary.totalTrip} (okupansi ${summary.okupansiPersen}%)`
  );
  console.log(
    `- Booking   : ${summary.totalBooking} (termasuk SELESAI, LUNAS, 1 MENUNGGU_BAYAR, 1 KEDALUWARSA, 1 DIBATALKAN/DIREFUND)`
  );

  console.log("\n=== RINGKASAN PLATFORM (cekInvarian: VALID) ===");
  console.log(`- Total GMV          : ${rp(summary.ringkasan.totalGmv)}`);
  console.log(`- Komisi Tertahan    : ${rp(summary.ringkasan.komisiTertahan)}`);
  console.log(
    `- Pendapatan Komisi  : ${rp(summary.ringkasan.pendapatanKomisi)}`
  );
  console.log(
    `- Kewajiban ke Supir : ${rp(summary.ringkasan.kewajibanKeSupir)} (Tertahan ${rp(
      summary.ringkasan.supirTertahan
    )} + Tersedia ${rp(summary.ringkasan.supirTersedia)})`
  );
  console.log(
    `- Kas Platform       : ${rp(summary.ringkasan.platformKas)}`
  );
  console.log(
    `- Saldo supir@demo.id: Tertahan ${rp(
      summary.saldoSupirDemo.saldoTertahan
    )} | Tersedia ${rp(summary.saldoSupirDemo.saldoTersedia)}`
  );
}

main()
  .catch((error) => {
    console.error("Gagal menjalankan seed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
