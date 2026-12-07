import { PrismaClient } from "@prisma/client";
import { runDatabaseSeed } from "../src/lib/seed-runner";

const prisma = new PrismaClient();

async function main() {
  console.log("Mengosongkan data lama dan menjalankan seed database...");
  const summary = await runDatabaseSeed(prisma);
  console.log("Seed selesai:");
  console.log(`- Admin     : 1 (${summary.adminEmail})`);
  console.log(`- Supir     : ${summary.totalSupir} (2 DISETUJUI, 1 PENDING, 1 DITOLAK)`);
  console.log(`- Mahasiswa : ${summary.totalMahasiswa} (termasuk mahasiswa@demo.id)`);
  console.log(`- Trip      : ${summary.totalTrip}`);
  console.log(`- Booking   : ${summary.totalBooking} (termasuk 1 DIBATALKAN)`);
}

main()
  .catch((error) => {
    console.error("Gagal menjalankan seed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
