import { LedgerAccount, Prisma, PrismaClient } from "@prisma/client";
import { CONFIG } from "@/lib/config";
import { prisma as defaultPrisma } from "@/lib/prisma";

export type DbClient = PrismaClient | Prisma.TransactionClient;

export type RincianBayar = {
  hargaPerKursi: number;
  jumlahKursi: number;
  totalBayar: number;
  komisi: number;
  bagianSupir: number;
};

export type SaldoSupir = {
  driverId: number;
  saldoTertahan: number;
  saldoTersedia: number;
  totalSaldo: number;
};

export type RingkasanPlatform = {
  platformKas: number;
  supirTertahan: number;
  supirTersedia: number;
  kewajibanKeSupir: number;
  komisiTertahan: number;
  pendapatanKomisi: number;
  gmvKotor: number;
  totalRefund: number;
  totalGmv: number;
  totalPenarikanDisetujui: number;
};

export type HasilCekInvarian = {
  valid: true;
  ringkasan: RingkasanPlatform;
  sisiKanan: number;
  selisih: number;
  jumlahSupirDiperiksa: number;
};

/**
 * Menghitung rincian pembayaran menggunakan COMMISSION_RATE terpusat dari CONFIG.
 */
export function hitungRincianBayar(
  hargaPerKursi: number,
  jumlahKursi: number
): RincianBayar {
  if (!Number.isInteger(hargaPerKursi) || hargaPerKursi <= 0) {
    throw new Error("hargaPerKursi harus berupa bilangan bulat positif.");
  }
  if (!Number.isInteger(jumlahKursi) || jumlahKursi <= 0) {
    throw new Error("jumlahKursi harus berupa bilangan bulat positif.");
  }

  const totalBayar = hargaPerKursi * jumlahKursi;
  const komisi = Math.round(totalBayar * CONFIG.COMMISSION_RATE);
  const bagianSupir = totalBayar - komisi;

  return {
    hargaPerKursi,
    jumlahKursi,
    totalBayar,
    komisi,
    bagianSupir,
  };
}

async function withTransaction<T>(
  tx: Prisma.TransactionClient | undefined,
  fn: (client: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  if (tx) {
    return fn(tx);
  }
  return defaultPrisma.$transaction((newTx) => fn(newTx), {
    maxWait: 10000,
    timeout: 15000,
  });
}

function assertRincianValid(
  totalBayar: number,
  komisi: number,
  bagianSupir: number
): void {
  if (!Number.isInteger(totalBayar) || totalBayar <= 0) {
    throw new Error("totalBayar harus berupa bilangan bulat positif.");
  }
  if (!Number.isInteger(komisi) || komisi < 0) {
    throw new Error("komisi tidak boleh negatif.");
  }
  if (!Number.isInteger(bagianSupir) || bagianSupir < 0) {
    throw new Error("bagianSupir tidak boleh negatif.");
  }
  if (bagianSupir + komisi !== totalBayar) {
    throw new Error(
      `Ketidakcocokan nominal: bagianSupir (${bagianSupir}) + komisi (${komisi}) != totalBayar (${totalBayar}).`
    );
  }
}

/**
 * Mencatat pembayaran berhasil dalam SATU transaksi database:
 * PLATFORM_KAS +totalBayar; SUPIR_TERTAHAN(driver) +bagianSupir; KOMISI_TERTAHAN +komisi.
 */
export async function catatBayar(
  params: {
    bookingId: number;
    driverId: number;
    totalBayar: number;
    komisi: number;
    bagianSupir: number;
    keterangan?: string;
    createdAt?: Date;
  },
  tx?: Prisma.TransactionClient
): Promise<void> {
  assertRincianValid(params.totalBayar, params.komisi, params.bagianSupir);

  await withTransaction(tx, async (client) => {
    const ket =
      params.keterangan ?? `Pembayaran lunas booking #${params.bookingId}`;
    const timestamp = params.createdAt ? { createdAt: params.createdAt } : {};

    await client.ledgerEntry.createMany({
      data: [
        {
          akun: LedgerAccount.PLATFORM_KAS,
          bookingId: params.bookingId,
          jumlah: params.totalBayar,
          keterangan: ket,
          ...timestamp,
        },
        {
          akun: LedgerAccount.SUPIR_TERTAHAN,
          driverId: params.driverId,
          bookingId: params.bookingId,
          jumlah: params.bagianSupir,
          keterangan: ket,
          ...timestamp,
        },
        {
          akun: LedgerAccount.KOMISI_TERTAHAN,
          bookingId: params.bookingId,
          jumlah: params.komisi,
          keterangan: ket,
          ...timestamp,
        },
      ],
    });
  });
}

/**
 * Mencatat pelepasan dana saat trip SELESAI (per booking LUNAS) dalam SATU transaksi:
 * SUPIR_TERTAHAN -bagianSupir; SUPIR_TERSEDIA +bagianSupir;
 * KOMISI_TERTAHAN -komisi; KOMISI_PLATFORM +komisi.
 */
export async function catatSelesai(
  params: {
    bookingId: number;
    driverId: number;
    komisi: number;
    bagianSupir: number;
    keterangan?: string;
    createdAt?: Date;
  },
  tx?: Prisma.TransactionClient
): Promise<void> {
  if (!Number.isInteger(params.komisi) || params.komisi < 0) {
    throw new Error("komisi tidak boleh negatif.");
  }
  if (!Number.isInteger(params.bagianSupir) || params.bagianSupir < 0) {
    throw new Error("bagianSupir tidak boleh negatif.");
  }

  await withTransaction(tx, async (client) => {
    await client.$queryRaw`
      SELECT id FROM User WHERE id = ${params.driverId} FOR UPDATE
    `;

    const saldo = await hitungSaldoSupir(params.driverId, client);
    if (saldo.saldoTertahan < params.bagianSupir) {
      throw new Error(
        `Saldo SUPIR_TERTAHAN supir #${params.driverId} (${saldo.saldoTertahan}) lebih kecil dari bagianSupir (${params.bagianSupir}).`
      );
    }

    const ket =
      params.keterangan ??
      `Penyelesaian trip untuk booking #${params.bookingId}`;
    const timestamp = params.createdAt ? { createdAt: params.createdAt } : {};

    await client.ledgerEntry.createMany({
      data: [
        {
          akun: LedgerAccount.SUPIR_TERTAHAN,
          driverId: params.driverId,
          bookingId: params.bookingId,
          jumlah: -params.bagianSupir,
          keterangan: ket,
          ...timestamp,
        },
        {
          akun: LedgerAccount.SUPIR_TERSEDIA,
          driverId: params.driverId,
          bookingId: params.bookingId,
          jumlah: params.bagianSupir,
          keterangan: ket,
          ...timestamp,
        },
        {
          akun: LedgerAccount.KOMISI_TERTAHAN,
          bookingId: params.bookingId,
          jumlah: -params.komisi,
          keterangan: ket,
          ...timestamp,
        },
        {
          akun: LedgerAccount.KOMISI_PLATFORM,
          bookingId: params.bookingId,
          jumlah: params.komisi,
          keterangan: ket,
          ...timestamp,
        },
      ],
    });
  });
}

/**
 * Mencatat refund penuh untuk booking LUNAS yang dibatalkan dalam SATU transaksi:
 * PLATFORM_KAS -totalBayar; SUPIR_TERTAHAN -bagianSupir; KOMISI_TERTAHAN -komisi.
 */
export async function catatRefund(
  params: {
    bookingId: number;
    driverId: number;
    totalBayar: number;
    komisi: number;
    bagianSupir: number;
    keterangan?: string;
    createdAt?: Date;
  },
  tx?: Prisma.TransactionClient
): Promise<void> {
  assertRincianValid(params.totalBayar, params.komisi, params.bagianSupir);

  await withTransaction(tx, async (client) => {
    await client.$queryRaw`
      SELECT id FROM User WHERE id = ${params.driverId} FOR UPDATE
    `;

    const saldo = await hitungSaldoSupir(params.driverId, client);
    if (saldo.saldoTertahan < params.bagianSupir) {
      throw new Error(
        `Saldo SUPIR_TERTAHAN supir #${params.driverId} (${saldo.saldoTertahan}) tidak mencukupi untuk refund (${params.bagianSupir}).`
      );
    }

    const ket =
      params.keterangan ??
      `Refund penuh pembatalan booking #${params.bookingId}`;
    const timestamp = params.createdAt ? { createdAt: params.createdAt } : {};

    await client.ledgerEntry.createMany({
      data: [
        {
          akun: LedgerAccount.PLATFORM_KAS,
          bookingId: params.bookingId,
          jumlah: -params.totalBayar,
          keterangan: ket,
          ...timestamp,
        },
        {
          akun: LedgerAccount.SUPIR_TERTAHAN,
          driverId: params.driverId,
          bookingId: params.bookingId,
          jumlah: -params.bagianSupir,
          keterangan: ket,
          ...timestamp,
        },
        {
          akun: LedgerAccount.KOMISI_TERTAHAN,
          bookingId: params.bookingId,
          jumlah: -params.komisi,
          keterangan: ket,
          ...timestamp,
        },
      ],
    });
  });
}

/**
 * Mencatat pencairan penarikan DISETUJUI dalam SATU transaksi dengan row lock supir:
 * SUPIR_TERSEDIA -jumlah; PLATFORM_KAS -jumlah.
 */
export async function catatPenarikan(
  params: {
    withdrawalId: number;
    driverId: number;
    jumlah: number;
    keterangan?: string;
    createdAt?: Date;
  },
  tx?: Prisma.TransactionClient
): Promise<void> {
  if (!Number.isInteger(params.jumlah) || params.jumlah <= 0) {
    throw new Error("Jumlah penarikan harus berupa bilangan bulat positif.");
  }

  await withTransaction(tx, async (client) => {
    // Kunci baris supir agar dua persetujuan penarikan bersamaan tidak membuat saldo negatif
    await client.$queryRaw`
      SELECT id FROM User WHERE id = ${params.driverId} FOR UPDATE
    `;

    const saldo = await hitungSaldoSupir(params.driverId, client);
    if (saldo.saldoTersedia < params.jumlah) {
      throw new Error(
        `Saldo tersedia supir #${params.driverId} (${saldo.saldoTersedia}) tidak mencukupi untuk penarikan (${params.jumlah}).`
      );
    }

    const ket =
      params.keterangan ??
      `Pencairan penarikan #${params.withdrawalId} untuk supir #${params.driverId}`;
    const timestamp = params.createdAt ? { createdAt: params.createdAt } : {};

    await client.ledgerEntry.createMany({
      data: [
        {
          akun: LedgerAccount.SUPIR_TERSEDIA,
          driverId: params.driverId,
          withdrawalId: params.withdrawalId,
          jumlah: -params.jumlah,
          keterangan: ket,
          ...timestamp,
        },
        {
          akun: LedgerAccount.PLATFORM_KAS,
          withdrawalId: params.withdrawalId,
          jumlah: -params.jumlah,
          keterangan: ket,
          ...timestamp,
        },
      ],
    });
  });
}

/**
 * Menghitung saldo supir murni dari SUM(LedgerEntry.jumlah) per akun.
 */
export async function hitungSaldoSupir(
  driverId: number,
  client: DbClient = defaultPrisma
): Promise<SaldoSupir> {
  const grouped = await client.ledgerEntry.groupBy({
    by: ["akun"],
    where: {
      driverId,
      akun: {
        in: [LedgerAccount.SUPIR_TERTAHAN, LedgerAccount.SUPIR_TERSEDIA],
      },
    },
    _sum: {
      jumlah: true,
    },
  });

  let saldoTertahan = 0;
  let saldoTersedia = 0;

  for (const row of grouped) {
    const sum = row._sum.jumlah ?? 0;
    if (row.akun === LedgerAccount.SUPIR_TERTAHAN) {
      saldoTertahan = sum;
    } else if (row.akun === LedgerAccount.SUPIR_TERSEDIA) {
      saldoTersedia = sum;
    }
  }

  return {
    driverId,
    saldoTertahan,
    saldoTersedia,
    totalSaldo: saldoTertahan + saldoTersedia,
  };
}

/**
 * Menghitung ringkasan kas, komisi, kewajiban ke supir, dan GMV platform dari LedgerEntry.
 */
export async function ringkasanPlatform(
  client: DbClient = defaultPrisma
): Promise<RingkasanPlatform> {
  const [accountSums, gmvMasuk, refundKeluar, penarikanKeluar] =
    await Promise.all([
      client.ledgerEntry.groupBy({
        by: ["akun"],
        _sum: { jumlah: true },
      }),
      client.ledgerEntry.aggregate({
        where: {
          akun: LedgerAccount.PLATFORM_KAS,
          bookingId: { not: null },
          jumlah: { gt: 0 },
        },
        _sum: { jumlah: true },
      }),
      client.ledgerEntry.aggregate({
        where: {
          akun: LedgerAccount.PLATFORM_KAS,
          bookingId: { not: null },
          jumlah: { lt: 0 },
        },
        _sum: { jumlah: true },
      }),
      client.ledgerEntry.aggregate({
        where: {
          akun: LedgerAccount.PLATFORM_KAS,
          withdrawalId: { not: null },
          jumlah: { lt: 0 },
        },
        _sum: { jumlah: true },
      }),
    ]);

  const mapSaldo: Record<LedgerAccount, number> = {
    PLATFORM_KAS: 0,
    SUPIR_TERTAHAN: 0,
    SUPIR_TERSEDIA: 0,
    KOMISI_TERTAHAN: 0,
    KOMISI_PLATFORM: 0,
  };

  for (const row of accountSums) {
    mapSaldo[row.akun] = row._sum.jumlah ?? 0;
  }

  const gmvKotor = gmvMasuk._sum.jumlah ?? 0;
  const totalRefund = Math.abs(refundKeluar._sum.jumlah ?? 0);
  const totalPenarikanDisetujui = Math.abs(penarikanKeluar._sum.jumlah ?? 0);

  return {
    platformKas: mapSaldo.PLATFORM_KAS,
    supirTertahan: mapSaldo.SUPIR_TERTAHAN,
    supirTersedia: mapSaldo.SUPIR_TERSEDIA,
    kewajibanKeSupir: mapSaldo.SUPIR_TERTAHAN + mapSaldo.SUPIR_TERSEDIA,
    komisiTertahan: mapSaldo.KOMISI_TERTAHAN,
    pendapatanKomisi: mapSaldo.KOMISI_PLATFORM,
    gmvKotor,
    totalRefund,
    totalGmv: gmvKotor - totalRefund,
    totalPenarikanDisetujui,
  };
}

/**
 * Memeriksa invarian akuntansi platform:
 * 1. SUM(PLATFORM_KAS) = SUM(SUPIR_TERTAHAN) + SUM(SUPIR_TERSEDIA) + SUM(KOMISI_TERTAHAN) + SUM(KOMISI_PLATFORM)
 * 2. Tidak ada akun global atau saldo supir yang negatif.
 */
export async function cekInvarian(
  client: DbClient = defaultPrisma
): Promise<HasilCekInvarian> {
  const ringkasan = await ringkasanPlatform(client);

  const sisiKanan =
    ringkasan.supirTertahan +
    ringkasan.supirTersedia +
    ringkasan.komisiTertahan +
    ringkasan.pendapatanKomisi;

  const selisih = ringkasan.platformKas - sisiKanan;

  if (selisih !== 0) {
    throw new Error(
      `INVARIAN LEDGER GAGAL: PLATFORM_KAS (${ringkasan.platformKas}) != total akun kewajiban & komisi (${sisiKanan}), selisih=${selisih}.`
    );
  }

  if (
    ringkasan.platformKas < 0 ||
    ringkasan.supirTertahan < 0 ||
    ringkasan.supirTersedia < 0 ||
    ringkasan.komisiTertahan < 0 ||
    ringkasan.pendapatanKomisi < 0
  ) {
    throw new Error(
      `INVARIAN SALDO NEGATIF: ditemukan akun platform bernilai negatif (${JSON.stringify(
        ringkasan
      )}).`
    );
  }

  const perSupir = await client.ledgerEntry.groupBy({
    by: ["driverId", "akun"],
    where: {
      driverId: { not: null },
      akun: {
        in: [LedgerAccount.SUPIR_TERTAHAN, LedgerAccount.SUPIR_TERSEDIA],
      },
    },
    _sum: { jumlah: true },
  });

  const driverIds = new Set<number>();
  for (const row of perSupir) {
    if (row.driverId !== null) {
      driverIds.add(row.driverId);
    }
    const saldo = row._sum.jumlah ?? 0;
    if (saldo < 0) {
      throw new Error(
        `INVARIAN SALDO SUPIR NEGATIF: driverId=${row.driverId} akun=${row.akun} saldo=${saldo}.`
      );
    }
  }

  return {
    valid: true,
    ringkasan,
    sisiKanan,
    selisih,
    jumlahSupirDiperiksa: driverIds.size,
  };
}
