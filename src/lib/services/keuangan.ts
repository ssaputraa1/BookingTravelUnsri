import {
  BookingStatus,
  LedgerAccount,
  PaymentStatus,
  Prisma,
  Role,
  TripStatus,
  WithdrawalStatus,
} from "@prisma/client";
import { ApiError } from "@/lib/auth";
import { CONFIG } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import { expireStaleBookings } from "@/lib/services/booking";
import {
  catatPenarikan,
  catatSelesai,
  cekInvarian,
  hitungSaldoSupir,
  ringkasanPlatform,
} from "@/lib/services/ledger";

type LockedTripStatusRow = {
  id: number;
  driverId: number;
  titikJemput: string;
  titikTujuan: string;
  waktuBerangkat: Date;
  tarif: number;
  totalKursi: number;
  kursiTersedia: number;
  status: TripStatus;
};

type LockedBookingForSettlementRow = {
  id: number;
  userId: number;
  jumlahKursi: number;
  totalBayar: number;
  komisi: number;
  bagianSupir: number;
  status: BookingStatus;
};

type LockedWithdrawalRow = {
  id: number;
  driverId: number;
  jumlah: number;
  status: WithdrawalStatus;
};

function formatRpText(nominal: number): string {
  const bulat = Math.round(nominal);
  return `Rp${Math.abs(bulat).toLocaleString("id-ID")}`;
}

/**
 * Mengubah status trip oleh supir (PENUH atau SELESAI) dalam SATU transaksi.
 * - Jika SELESAI: seluruh booking LUNAS diubah ke SELESAI dan memanggil catatSelesai().
 * - Idempoten: pemanggilan SELESAI ulang pada trip yang sudah SELESAI tidak mencatat ledger ganda.
 * - Saat DEMO_MODE=false, SELESAI hanya diizinkan setelah melewati waktuBerangkat.
 */
export async function ubahStatusTripSupir(params: {
  tripId: number;
  driverId: number;
  status: "PENUH" | "SELESAI";
  now?: Date;
}) {
  const now = params.now ?? new Date();

  return prisma.$transaction(
    async (tx) => {
      const lockedTrips = await tx.$queryRaw<LockedTripStatusRow[]>`
        SELECT id, driverId, titikJemput, titikTujuan, waktuBerangkat, tarif, totalKursi, kursiTersedia, status
        FROM Trip
        WHERE id = ${params.tripId}
        FOR UPDATE
      `;

      const trip = lockedTrips[0];
      if (!trip) {
        throw new ApiError(404, "Perjalanan tidak ditemukan.");
      }

      if (trip.driverId !== params.driverId) {
        throw new ApiError(
          403,
          "Anda hanya dapat mengubah status perjalanan milik sendiri."
        );
      }

      if (trip.status === TripStatus.DIBATALKAN) {
        throw new ApiError(
          400,
          "Status perjalanan yang sudah DIBATALKAN tidak dapat diubah lagi."
        );
      }

      if (params.status === "PENUH") {
        if (trip.status === TripStatus.SELESAI) {
          throw new ApiError(
            400,
            "Status perjalanan yang sudah SELESAI tidak dapat diubah menjadi PENUH."
          );
        }

        if (trip.status === TripStatus.PENUH) {
          const existingTrip = await tx.trip.findUniqueOrThrow({
            where: { id: trip.id },
          });
          return {
            alreadyUpdated: true,
            settledBookingsCount: 0,
            trip: existingTrip,
          };
        }

        const updatedTrip = await tx.trip.update({
          where: { id: trip.id },
          data: { status: TripStatus.PENUH },
        });

        return {
          alreadyUpdated: false,
          settledBookingsCount: 0,
          trip: updatedTrip,
        };
      }

      // Cabang SELESAI: kunci semua booking pada trip ini
      const lockedBookings = await tx.$queryRaw<LockedBookingForSettlementRow[]>`
        SELECT id, userId, jumlahKursi, totalBayar, komisi, bagianSupir, status
        FROM Booking
        WHERE tripId = ${trip.id}
        FOR UPDATE
      `;

      const lunasBookings = lockedBookings.filter(
        (b) => b.status === BookingStatus.LUNAS
      );

      // Idempoten: trip sudah SELESAI dan tidak ada lagi booking LUNAS tersisa
      if (trip.status === TripStatus.SELESAI && lunasBookings.length === 0) {
        const existingTrip = await tx.trip.findUniqueOrThrow({
          where: { id: trip.id },
        });
        return {
          alreadyUpdated: true,
          settledBookingsCount: 0,
          trip: existingTrip,
        };
      }

      // DEMO ONLY: Saat DEMO_MODE=true, supir boleh menandai SELESAI sebelum waktuBerangkat untuk demo
      if (
        !CONFIG.DEMO_MODE &&
        now.getTime() < new Date(trip.waktuBerangkat).getTime()
      ) {
        throw new ApiError(
          400,
          "Perjalanan hanya dapat ditandai SELESAI setelah melewati waktu keberangkatan."
        );
      }

      // Kedaluwarsakan booking MENUNGGU_BAYAR yang belum lunas saat perjalanan selesai
      const pendingBookings = lockedBookings.filter(
        (b) => b.status === BookingStatus.MENUNGGU_BAYAR
      );
      let restoredSeats = 0;

      if (pendingBookings.length > 0) {
        const pendingIds = pendingBookings.map((b) => b.id);
        restoredSeats = pendingBookings.reduce(
          (sum, b) => sum + Number(b.jumlahKursi),
          0
        );

        await tx.booking.updateMany({
          where: {
            id: { in: pendingIds },
            status: BookingStatus.MENUNGGU_BAYAR,
          },
          data: { status: BookingStatus.KEDALUWARSA },
        });

        await tx.payment.updateMany({
          where: {
            bookingId: { in: pendingIds },
            status: PaymentStatus.MENUNGGU,
          },
          data: { status: PaymentStatus.KEDALUWARSA },
        });
      }

      for (const booking of lunasBookings) {
        await tx.booking.update({
          where: { id: booking.id },
          data: { status: BookingStatus.SELESAI },
        });

        await catatSelesai(
          {
            bookingId: booking.id,
            driverId: trip.driverId,
            komisi: booking.komisi,
            bagianSupir: booking.bagianSupir,
            keterangan: `Penyelesaian trip #${trip.id} booking #${booking.id}`,
            createdAt: now,
          },
          tx
        );
      }

      const nextKursiTersedia = Math.min(
        trip.totalKursi,
        trip.kursiTersedia + restoredSeats
      );

      const updatedTrip = await tx.trip.update({
        where: { id: trip.id },
        data: {
          status: TripStatus.SELESAI,
          kursiTersedia: nextKursiTersedia,
        },
      });

      return {
        alreadyUpdated: false,
        settledBookingsCount: lunasBookings.length,
        trip: updatedTrip,
      };
    },
    {
      maxWait: 10000,
      timeout: 15000,
    }
  );
}

/**
 * Mengambil ringkasan saldo supir (tertahan, tersedia, total pendapatan)
 * beserta riwayat pendapatan per perjalanan.
 */
export async function ambilRingkasanSaldoSupir(driverId: number) {
  await expireStaleBookings();

  const [
    saldo,
    pendapatanSelesaiAgg,
    penarikanDisetujuiAgg,
    penarikanDiajukanAgg,
    trips,
  ] = await Promise.all([
    hitungSaldoSupir(driverId),
    prisma.ledgerEntry.aggregate({
      where: {
        driverId,
        akun: LedgerAccount.SUPIR_TERSEDIA,
        jumlah: { gt: 0 },
      },
      _sum: { jumlah: true },
    }),
    prisma.ledgerEntry.aggregate({
      where: {
        driverId,
        akun: LedgerAccount.SUPIR_TERSEDIA,
        jumlah: { lt: 0 },
      },
      _sum: { jumlah: true },
    }),
    prisma.withdrawal.aggregate({
      where: {
        driverId,
        status: WithdrawalStatus.DIAJUKAN,
      },
      _sum: { jumlah: true },
    }),
    prisma.trip.findMany({
      where: { driverId },
      orderBy: { waktuBerangkat: "desc" },
      include: {
        bookings: {
          where: {
            status: {
              in: [BookingStatus.LUNAS, BookingStatus.SELESAI],
            },
          },
          select: {
            id: true,
            jumlahKursi: true,
            totalBayar: true,
            komisi: true,
            bagianSupir: true,
            status: true,
          },
        },
      },
    }),
  ]);

  const pendapatanSelesai = pendapatanSelesaiAgg._sum.jumlah ?? 0;
  const totalPenarikanDisetujui = Math.abs(
    penarikanDisetujuiAgg._sum.jumlah ?? 0
  );
  const totalPendapatan = saldo.saldoTertahan + pendapatanSelesai;
  const penarikanDiajukan = penarikanDiajukanAgg._sum.jumlah ?? 0;
  const batasBisaDitarik = Math.max(0, saldo.saldoTersedia - penarikanDiajukan);

  const riwayatPerjalanan = trips
    .filter((t) => t.bookings.length > 0 || t.status === TripStatus.SELESAI)
    .map((trip) => {
      const kursiTerjual = trip.bookings.reduce(
        (sum, b) => sum + b.jumlahKursi,
        0
      );
      const totalBayarPenumpang = trip.bookings.reduce(
        (sum, b) => sum + b.totalBayar,
        0
      );
      const totalKomisi = trip.bookings.reduce((sum, b) => sum + b.komisi, 0);
      const pendapatanSupir = trip.bookings.reduce(
        (sum, b) => sum + b.bagianSupir,
        0
      );

      return {
        tripId: trip.id,
        titikJemput: trip.titikJemput,
        titikTujuan: trip.titikTujuan,
        waktuBerangkat: trip.waktuBerangkat,
        status: trip.status,
        jumlahBooking: trip.bookings.length,
        kursiTerjual,
        totalBayarPenumpang,
        totalKomisi,
        pendapatanSupir,
        statusDana:
          trip.status === TripStatus.SELESAI ? "TERSEDIA" : "TERTAHAN",
      };
    });

  return {
    saldoTertahan: saldo.saldoTertahan,
    saldoTersedia: saldo.saldoTersedia,
    totalPendapatan,
    pendapatanSelesai,
    totalPenarikanDisetujui,
    penarikanDiajukan,
    batasBisaDitarik,
    riwayatPerjalanan,
  };
}

/**
 * Mengambil riwayat pengajuan penarikan milik supir beserta sisa batas tarik.
 */
export async function ambilDaftarPenarikanSupir(driverId: number) {
  const [withdrawals, saldo, pendingAgg] = await Promise.all([
    prisma.withdrawal.findMany({
      where: { driverId },
      orderBy: { requestedAt: "desc" },
      include: {
        processedBy: {
          select: { id: true, nama: true },
        },
      },
    }),
    hitungSaldoSupir(driverId),
    prisma.withdrawal.aggregate({
      where: {
        driverId,
        status: WithdrawalStatus.DIAJUKAN,
      },
      _sum: { jumlah: true },
    }),
  ]);

  const penarikanDiajukan = pendingAgg._sum.jumlah ?? 0;
  const batasBisaDitarik = Math.max(0, saldo.saldoTersedia - penarikanDiajukan);

  return {
    withdrawals,
    saldoTersedia: saldo.saldoTersedia,
    penarikanDiajukan,
    batasBisaDitarik,
  };
}

/**
 * Mengajukan penarikan saldo supir.
 * Wajib: jumlah <= saldo tersedia dikurangi total penarikan berstatus DIAJUKAN.
 */
export async function ajukanPenarikanSupir(params: {
  driverId: number;
  jumlah: number;
}) {
  if (!Number.isInteger(params.jumlah) || params.jumlah <= 0) {
    throw new ApiError(400, "Jumlah penarikan harus berupa bilangan bulat positif.");
  }

  return prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM User WHERE id = ${params.driverId} FOR UPDATE
      `;

      const saldo = await hitungSaldoSupir(params.driverId, tx);
      const pendingAgg = await tx.withdrawal.aggregate({
        where: {
          driverId: params.driverId,
          status: WithdrawalStatus.DIAJUKAN,
        },
        _sum: { jumlah: true },
      });

      const penarikanDiajukan = pendingAgg._sum.jumlah ?? 0;
      const batasBisaDitarik = Math.max(
        0,
        saldo.saldoTersedia - penarikanDiajukan
      );

      if (params.jumlah > batasBisaDitarik) {
        throw new ApiError(
          400,
          `Jumlah penarikan melebihi saldo tersedia dikurangi pengajuan aktif (maksimal ${formatRpText(
            batasBisaDitarik
          )}).`
        );
      }

      const withdrawal = await tx.withdrawal.create({
        data: {
          driverId: params.driverId,
          jumlah: params.jumlah,
          status: WithdrawalStatus.DIAJUKAN,
        },
      });

      return {
        withdrawal,
        batasBisaDitarikBaru: batasBisaDitarik - params.jumlah,
      };
    },
    {
      maxWait: 10000,
      timeout: 15000,
    }
  );
}

/**
 * Mengambil antrean & riwayat penarikan saldo seluruh supir untuk panel admin.
 */
export async function ambilDaftarPenarikanAdmin(filter?: {
  status?: WithdrawalStatus;
}) {
  const [withdrawals, saldoGrouped] = await Promise.all([
    prisma.withdrawal.findMany({
      where: filter?.status ? { status: filter.status } : undefined,
      orderBy: [{ requestedAt: "desc" }],
      include: {
        driver: {
          select: {
            id: true,
            nama: true,
            email: true,
            noHp: true,
          },
        },
        processedBy: {
          select: {
            id: true,
            nama: true,
            email: true,
          },
        },
      },
    }),
    prisma.ledgerEntry.groupBy({
      by: ["driverId"],
      where: {
        akun: LedgerAccount.SUPIR_TERSEDIA,
        driverId: { not: null },
      },
      _sum: { jumlah: true },
    }),
  ]);

  const saldoTersediaMap = new Map<number, number>();
  for (const row of saldoGrouped) {
    if (row.driverId !== null) {
      saldoTersediaMap.set(row.driverId, row._sum.jumlah ?? 0);
    }
  }

  return {
    withdrawals: withdrawals.map((w) => ({
      ...w,
      saldoTersediaSupir: saldoTersediaMap.get(w.driverId) ?? 0,
    })),
  };
}

/**
 * Memproses pengajuan penarikan oleh admin (DISETUJUI atau DITOLAK) dalam SATU transaksi.
 * - DISETUJUI memanggil catatPenarikan().
 * - Membuat Notification untuk supir.
 */
export async function prosesPenarikanOlehAdmin(params: {
  withdrawalId: number;
  adminId: number;
  status: "DISETUJUI" | "DITOLAK";
}) {
  const now = new Date();

  return prisma.$transaction(
    async (tx) => {
      const lockedWithdrawals = await tx.$queryRaw<LockedWithdrawalRow[]>`
        SELECT id, driverId, jumlah, status
        FROM Withdrawal
        WHERE id = ${params.withdrawalId}
        FOR UPDATE
      `;

      const withdrawal = lockedWithdrawals[0];
      if (!withdrawal) {
        throw new ApiError(404, "Pengajuan penarikan tidak ditemukan.");
      }

      if (withdrawal.status !== WithdrawalStatus.DIAJUKAN) {
        throw new ApiError(
          400,
          `Pengajuan penarikan #${withdrawal.id} sudah berstatus ${withdrawal.status}.`
        );
      }

      await tx.$queryRaw`
        SELECT id FROM User WHERE id = ${withdrawal.driverId} FOR UPDATE
      `;

      if (params.status === "DISETUJUI") {
        const saldo = await hitungSaldoSupir(withdrawal.driverId, tx);
        if (saldo.saldoTersedia < withdrawal.jumlah) {
          throw new ApiError(
            400,
            `Saldo tersedia supir tidak mencukupi (tersedia ${formatRpText(
              saldo.saldoTersedia
            )}, diminta ${formatRpText(withdrawal.jumlah)}).`
          );
        }

        await catatPenarikan(
          {
            withdrawalId: withdrawal.id,
            driverId: withdrawal.driverId,
            jumlah: withdrawal.jumlah,
            keterangan: `Pencairan penarikan saldo #${withdrawal.id}`,
            createdAt: now,
          },
          tx
        );
      }

      const updatedWithdrawal = await tx.withdrawal.update({
        where: { id: withdrawal.id },
        data: {
          status:
            params.status === "DISETUJUI"
              ? WithdrawalStatus.DISETUJUI
              : WithdrawalStatus.DITOLAK,
          processedAt: now,
          processedById: params.adminId,
        },
        include: {
          driver: {
            select: {
              id: true,
              nama: true,
              email: true,
              noHp: true,
            },
          },
          processedBy: {
            select: {
              id: true,
              nama: true,
              email: true,
            },
          },
        },
      });

      const jumlahText = formatRpText(withdrawal.jumlah);
      await tx.notification.create({
        data: {
          userId: withdrawal.driverId,
          pesan:
            params.status === "DISETUJUI"
              ? `Penarikan saldo #${withdrawal.id} sebesar ${jumlahText} telah DISETUJUI oleh admin.`
              : `Penarikan saldo #${withdrawal.id} sebesar ${jumlahText} DITOLAK oleh admin.`,
          sudahDibaca: false,
        },
      });

      return {
        withdrawal: updatedWithdrawal,
      };
    },
    {
      maxWait: 10000,
      timeout: 15000,
    }
  );
}

/**
 * Mengambil ringkasan keuangan platform, status invarian ledger, dan daftar transaksi
 * dengan filter tanggal, supir, dan status booking untuk dashboard admin.
 */
export async function ambilDataKeuanganAdmin(filter?: {
  tanggal?: string;
  driverId?: number;
  status?: BookingStatus;
}) {
  await expireStaleBookings();

  const ringkasan = await ringkasanPlatform();
  const sisiKanan =
    ringkasan.supirTertahan +
    ringkasan.supirTersedia +
    ringkasan.komisiTertahan +
    ringkasan.pendapatanKomisi;
  const selisih = ringkasan.platformKas - sisiKanan;

  let invarianValid = true;
  let invarianError: string | null = null;
  try {
    await cekInvarian();
  } catch (error) {
    invarianValid = false;
    invarianError =
      error instanceof Error ? error.message : "Invarian ledger gagal.";
  }

  const tripWhere: Prisma.TripWhereInput = {};
  if (filter?.driverId) {
    tripWhere.driverId = filter.driverId;
  }
  if (filter?.tanggal) {
    tripWhere.waktuBerangkat = {
      gte: new Date(`${filter.tanggal}T00:00:00.000+07:00`),
      lte: new Date(`${filter.tanggal}T23:59:59.999+07:00`),
    };
  }

  const bookingWhere: Prisma.BookingWhereInput = {
    ...(filter?.status ? { status: filter.status } : {}),
    ...(Object.keys(tripWhere).length > 0 ? { trip: tripWhere } : {}),
  };

  const [supirSelesaiAgg, transaksi, drivers] = await Promise.all([
    prisma.ledgerEntry.aggregate({
      where: {
        akun: LedgerAccount.SUPIR_TERSEDIA,
        bookingId: { not: null },
        jumlah: { gt: 0 },
      },
      _sum: { jumlah: true },
    }),
    prisma.booking.findMany({
      where: bookingWhere,
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        payment: true,
        user: {
          select: {
            id: true,
            nama: true,
            email: true,
            nim: true,
          },
        },
        trip: {
          select: {
            id: true,
            titikJemput: true,
            titikTujuan: true,
            waktuBerangkat: true,
            status: true,
            driver: {
              select: {
                id: true,
                nama: true,
                email: true,
              },
            },
          },
        },
      },
    }),
    prisma.user.findMany({
      where: { role: Role.SUPIR },
      orderBy: { nama: "asc" },
      select: {
        id: true,
        nama: true,
        email: true,
        statusVerifikasi: true,
      },
    }),
  ]);

  const totalTransaksiSelesai =
    (supirSelesaiAgg._sum.jumlah ?? 0) + ringkasan.pendapatanKomisi;

  return {
    ringkasan: {
      totalTransaksiMasukBersih: ringkasan.totalGmv,
      totalTransaksiSelesai,
      commissionRatePercent: Math.round(CONFIG.COMMISSION_RATE * 100),
      gmvKotor: ringkasan.gmvKotor,
      totalRefund: ringkasan.totalRefund,
      danaDiPlatform: ringkasan.platformKas,
      komisiTertahan: ringkasan.komisiTertahan,
      pendapatanKomisi: ringkasan.pendapatanKomisi,
      kewajibanKeSupir: ringkasan.kewajibanKeSupir,
      supirTertahan: ringkasan.supirTertahan,
      supirTersedia: ringkasan.supirTersedia,
      totalPenarikanDisetujui: ringkasan.totalPenarikanDisetujui,
    },
    invarian: {
      valid: invarianValid && selisih === 0,
      selisih,
      platformKas: ringkasan.platformKas,
      sisiKanan,
      pesanError: invarianError,
    },
    transaksi,
    drivers,
  };
}
