import { PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/lib/prisma";
import { runDatabaseSeed, type SeedSummary } from "@/lib/seed-runner";

export type { SeedSummary };

/**
 * Service terpusat untuk mengosongkan data lama dan menjalankan ulang seed lengkap
 * (pengguna, trip, booking, payment, withdrawal, notifikasi, serta seluruh entri ledger).
 * Dipakai bersama oleh CLI `prisma db seed` dan endpoint demo `POST /api/demo/reset`.
 */
export async function jalankanSeedLengkap(
  client: PrismaClient = defaultPrisma
): Promise<SeedSummary> {
  return runDatabaseSeed(client);
}
