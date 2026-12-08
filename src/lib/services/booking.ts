import {
  BookingStatus,
  PaymentStatus,
  Prisma,
  TripStatus,
} from "@prisma/client";
import { ApiError } from "@/lib/auth";
import { CONFIG } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import { catatRefund, hitungRincianBayar } from "@/lib/services/ledger";

type LockedTripForBookingRow = {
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

type LockedTripExpireRow = {
  id: number;
  totalKursi: number;
  kursiTersedia: number;
  status: TripStatus;
};

type LockedExpiredBookingRow = {
  id: number;
  jumlahKursi: number;
};

type LockedBookingForCancelRow = {
  id: number;
  tripId: number;
  userId: number;
  jumlahKursi: number;
  titikJemputPenumpang: string;
  totalBayar: number;
  komisi: number;
  bagianSupir: number;
  status: BookingStatus;
};

/**
 * Membentuk kode QRIS simulasi deterministik per booking.
 */
export function buatKodeQris(
  bookingId: number,
  nominal: number,
  timestamp: Date = new Date()
): string {
  return `QRIS-UNSRI-${String(bookingId).padStart(5, "0")}-${nominal}-${timestamp.getTime().toString(36).toUpperCase()}`;
}

/**
 * Mengkedaluwarsakan seluruh booking MENUNGGU_BAYAR pada satu trip yang sudah dikunci
 * (FOR UPDATE) apabila sudah melewati `now`.
 */
async function expireTripStaleBookingsInTx(
  tx: Prisma.TransactionClient,
  trip: LockedTripExpireRow,
  now: Date
): Promise<{
  expiredCount: number;
  seatsRestored: number;
  kursiTersedia: number;
  status: TripStatus;
}> {
  const staleRows = await tx.$queryRaw<LockedExpiredBookingRow[]>`
    SELECT id, jumlahKursi
    FROM Booking
    WHERE tripId = ${trip.id}
      AND status = ${BookingStatus.MENUNGGU_BAYAR}
      AND expiresAt <= ${now}
    FOR UPDATE
  `;

  if (staleRows.length === 0) {
    return {
      expiredCount: 0,
      seatsRestored: 0,
      kursiTersedia: trip.kursiTersedia,
      status: trip.status,
    };
  }

  const bookingIds = staleRows.map((row) => row.id);
  const seatsRestored = staleRows.reduce(
    (sum, row) => sum + Number(row.jumlahKursi),
    0
  );

  await tx.booking.updateMany({
    where: {
      id: { in: bookingIds },
      status: BookingStatus.MENUNGGU_BAYAR,
    },
    data: {
      status: BookingStatus.KEDALUWARSA,
    },
  });

  await tx.payment.updateMany({
    where: {
      bookingId: { in: bookingIds },
      status: PaymentStatus.MENUNGGU,
    },
    data: {
      status: PaymentStatus.KEDALUWARSA,
    },
  });

  const nextKursiTersedia = Math.min(
    trip.totalKursi,
    trip.kursiTersedia + seatsRestored
  );
  const nextStatus =
    trip.status === TripStatus.PENUH && nextKursiTersedia > 0
      ? TripStatus.TERSEDIA
      : trip.status;

  await tx.trip.update({
    where: { id: trip.id },
    data: {
      kursiTersedia: nextKursiTersedia,
      status: nextStatus,
    },
  });

  return {
    expiredCount: bookingIds.length,
    seatsRestored,
    kursiTersedia: nextKursiTersedia,
    status: nextStatus,
  };
}

/**
 * Lazy expiration: memeriksa booking MENUNGGU_BAYAR yang melewati expiresAt,
 * mengubah statusnya menjadi KEDALUWARSA, dan mengembalikan kursi ke Trip.
 */
export async function expireStaleBookings(
  now: Date = new Date()
): Promise<{ expiredCount: number; seatsRestored: number }> {
  const candidates = await prisma.booking.findMany({
    where: {
      status: BookingStatus.MENUNGGU_BAYAR,
      expiresAt: { lte: now },
    },
    select: {
      id: true,
      tripId: true,
    },
  });

  if (candidates.length === 0) {
    return { expiredCount: 0, seatsRestored: 0 };
  }

  const tripIds = Array.from(new Set(candidates.map((c) => c.tripId))).sort(
    (a, b) => a - b
  );

  return prisma.$transaction(
    async (tx) => {
      let totalExpired = 0;
      let totalSeatsRestored = 0;

      for (const tripId of tripIds) {
        const lockedTrips = await tx.$queryRaw<LockedTripExpireRow[]>`
          SELECT id, totalKursi, kursiTersedia, status
          FROM Trip
          WHERE id = ${tripId}
          FOR UPDATE
        `;

        const trip = lockedTrips[0];
        if (!trip) continue;

        const res = await expireTripStaleBookingsInTx(tx, trip, now);
        totalExpired += res.expiredCount;
        totalSeatsRestored += res.seatsRestored;
      }

      return {
        expiredCount: totalExpired,
        seatsRestored: totalSeatsRestored,
      };
    },
    {
      maxWait: 10000,
      timeout: 15000,
    }
  );
}

/**
 * Membuat booking baru berstatus MENUNGGU_BAYAR dengan penguncian baris Trip (FOR UPDATE),
 * menghitung hargaPerKursi, totalBayar, komisi, bagianSupir, dan menahan kursi hingga expiresAt.
 */
export async function buatBooking(params: {
  userId: number;
  userNama: string;
  tripId: number;
  jumlahKursi: number;
  titikJemputPenumpang: string;
}) {
  if (
    !Number.isInteger(params.jumlahKursi) ||
    params.jumlahKursi < 1 ||
    params.jumlahKursi > CONFIG.MAX_SEATS_PER_BOOKING
  ) {
    throw new ApiError(
      400,
      `Jumlah kursi harus antara 1 sampai ${CONFIG.MAX_SEATS_PER_BOOKING}.`
    );
  }

  const now = new Date();

  return prisma.$transaction(
    async (tx) => {
      const lockedTrips = await tx.$queryRaw<LockedTripForBookingRow[]>`
        SELECT id, driverId, titikJemput, titikTujuan, waktuBerangkat, tarif, totalKursi, kursiTersedia, status
        FROM Trip
        WHERE id = ${params.tripId}
        FOR UPDATE
      `;

      const trip = lockedTrips[0];

      if (!trip) {
        throw new ApiError(404, "Perjalanan tidak ditemukan.");
      }

      // Bersihkan dulu booking kedaluwarsa pada trip ini jika ada
      const expireResult = await expireTripStaleBookingsInTx(tx, trip, now);
      const currentKursiTersedia = expireResult.kursiTersedia;
      const currentTripStatus = expireResult.status;

      if (currentTripStatus !== TripStatus.TERSEDIA) {
        throw new ApiError(
          409,
          "Perjalanan tidak tersedia untuk dipesan (penuh, selesai, atau dibatalkan)."
        );
      }

      if (new Date(trip.waktuBerangkat).getTime() <= now.getTime()) {
        throw new ApiError(
          400,
          "Perjalanan ini sudah melewati waktu keberangkatan."
        );
      }

      // Satu mahasiswa hanya boleh memiliki satu booking aktif (MENUNGGU_BAYAR atau LUNAS) per trip
      const existingActiveBooking = await tx.booking.findFirst({
        where: {
          tripId: params.tripId,
          userId: params.userId,
          status: {
            in: [BookingStatus.MENUNGGU_BAYAR, BookingStatus.LUNAS],
          },
        },
        select: { id: true },
      });

      if (existingActiveBooking) {
        throw new ApiError(
          409,
          "Anda sudah memiliki booking aktif pada perjalanan ini."
        );
      }

      if (currentKursiTersedia < params.jumlahKursi) {
        throw new ApiError(
          409,
          `Kursi tidak mencukupi. Tersisa ${currentKursiTersedia} kursi.`
        );
      }

      const rincian = hitungRincianBayar(trip.tarif, params.jumlahKursi);
      const expiresAt = new Date(
        now.getTime() + CONFIG.PAYMENT_HOLD_MINUTES * 60 * 1000
      );

      const nextKursiTersedia = currentKursiTersedia - params.jumlahKursi;
      const nextTripStatus =
        nextKursiTersedia === 0 ? TripStatus.PENUH : TripStatus.TERSEDIA;

      const booking = await tx.booking.create({
        data: {
          tripId: params.tripId,
          userId: params.userId,
          jumlahKursi: params.jumlahKursi,
          titikJemputPenumpang: params.titikJemputPenumpang,
          hargaPerKursi: rincian.hargaPerKursi,
          totalBayar: rincian.totalBayar,
          komisi: rincian.komisi,
          bagianSupir: rincian.bagianSupir,
          status: BookingStatus.MENUNGGU_BAYAR,
          expiresAt,
        },
      });

      const payment = await tx.payment.create({
        data: {
          bookingId: booking.id,
          kodeQris: buatKodeQris(booking.id, rincian.totalBayar, now),
          nominal: rincian.totalBayar,
          status: PaymentStatus.MENUNGGU,
        },
      });

      const updatedTrip = await tx.trip.update({
        where: { id: params.tripId },
        data: {
          kursiTersedia: nextKursiTersedia,
          status: nextTripStatus,
        },
      });

      await tx.notification.create({
        data: {
          userId: params.userId,
          pesan: `Booking ${params.jumlahKursi} kursi untuk perjalanan ${trip.titikJemput} - ${trip.titikTujuan} berhasil dibuat. Selesaikan pembayaran dalam ${CONFIG.PAYMENT_HOLD_MINUTES} menit.`,
          sudahDibaca: false,
        },
      });

      return { booking, payment, trip: updatedTrip };
    },
    {
      maxWait: 10000,
      timeout: 15000,
    }
  );
}

/**
 * Membatalkan booking milik mahasiswa:
 * - MENUNGGU_BAYAR: dapat dibatalkan kapan saja tanpa entri ledger.
 * - LUNAS: hanya dapat dibatalkan bila keberangkatan > CANCEL_CUTOFF_HOURS, dengan refund penuh ke ledger.
 */
export async function batalkanBooking(params: {
  bookingId: number;
  userId: number;
  userNama: string;
}) {
  const now = new Date();

  return prisma.$transaction(
    async (tx) => {
      const bookingRef = await tx.booking.findUnique({
        where: { id: params.bookingId },
        select: {
          id: true,
          tripId: true,
          userId: true,
        },
      });

      if (!bookingRef) {
        throw new ApiError(404, "Booking tidak ditemukan.");
      }

      if (bookingRef.userId !== params.userId) {
        throw new ApiError(
          403,
          "Anda hanya dapat membatalkan booking milik sendiri."
        );
      }

      // Kunci Trip lebih dulu lalu Booking untuk menjaga urutan lock yang konsisten
      const lockedTrips = await tx.$queryRaw<LockedTripForBookingRow[]>`
        SELECT id, driverId, titikJemput, titikTujuan, waktuBerangkat, tarif, totalKursi, kursiTersedia, status
        FROM Trip
        WHERE id = ${bookingRef.tripId}
        FOR UPDATE
      `;

      const lockedBookings = await tx.$queryRaw<LockedBookingForCancelRow[]>`
        SELECT id, tripId, userId, jumlahKursi, titikJemputPenumpang, totalBayar, komisi, bagianSupir, status
        FROM Booking
        WHERE id = ${params.bookingId}
        FOR UPDATE
      `;

      const trip = lockedTrips[0];
      const booking = lockedBookings[0];

      if (!trip || !booking) {
        throw new ApiError(
          404,
          "Data perjalanan atau booking tidak ditemukan."
        );
      }

      if (
        booking.status !== BookingStatus.MENUNGGU_BAYAR &&
        booking.status !== BookingStatus.LUNAS
      ) {
        throw new ApiError(
          400,
          `Booking berstatus ${booking.status} tidak dapat dibatalkan.`
        );
      }

      if (
        trip.status === TripStatus.SELESAI ||
        trip.status === TripStatus.DIBATALKAN
      ) {
        throw new ApiError(
          400,
          `Booking tidak dapat dibatalkan karena perjalanan sudah berstatus ${trip.status}.`
        );
      }

      const isLunas = booking.status === BookingStatus.LUNAS;

      if (isLunas) {
        const cutoffMs = CONFIG.CANCEL_CUTOFF_HOURS * 60 * 60 * 1000;
        const msUntilDeparture =
          new Date(trip.waktuBerangkat).getTime() - now.getTime();

        if (msUntilDeparture <= cutoffMs) {
          throw new ApiError(
            400,
            `Booking lunas hanya dapat dibatalkan jika waktu keberangkatan masih lebih dari ${CONFIG.CANCEL_CUTOFF_HOURS} jam lagi.`
          );
        }

        await catatRefund(
          {
            bookingId: booking.id,
            driverId: trip.driverId,
            totalBayar: booking.totalBayar,
            komisi: booking.komisi,
            bagianSupir: booking.bagianSupir,
            keterangan: `Refund penuh pembatalan booking #${booking.id}`,
          },
          tx
        );

        await tx.payment.updateMany({
          where: {
            bookingId: booking.id,
            status: PaymentStatus.BERHASIL,
          },
          data: {
            status: PaymentStatus.DIREFUND,
            refundedAt: now,
          },
        });
      } else {
        await tx.payment.updateMany({
          where: {
            bookingId: booking.id,
            status: PaymentStatus.MENUNGGU,
          },
          data: {
            status: PaymentStatus.KEDALUWARSA,
          },
        });
      }

      const nextKursiTersedia = Math.min(
        trip.totalKursi,
        trip.kursiTersedia + booking.jumlahKursi
      );
      const nextTripStatus =
        trip.status === TripStatus.PENUH && nextKursiTersedia > 0
          ? TripStatus.TERSEDIA
          : trip.status;

      const cancelledBooking = await tx.booking.update({
        where: { id: params.bookingId },
        data: {
          status: BookingStatus.DIBATALKAN,
        },
      });

      const updatedTrip = await tx.trip.update({
        where: { id: trip.id },
        data: {
          kursiTersedia: nextKursiTersedia,
          status: nextTripStatus,
        },
      });

      await tx.notification.createMany({
        data: [
          {
            userId: params.userId,
            pesan: isLunas
              ? `Booking ${booking.jumlahKursi} kursi Anda untuk perjalanan ${trip.titikJemput} - ${trip.titikTujuan} telah DIBATALKAN dan dana direfund penuh.`
              : `Booking ${booking.jumlahKursi} kursi Anda untuk perjalanan ${trip.titikJemput} - ${trip.titikTujuan} telah DIBATALKAN.`,
            sudahDibaca: false,
          },
          {
            userId: trip.driverId,
            pesan: `${params.userNama} membatalkan booking ${booking.jumlahKursi} kursi pada perjalanan ${trip.titikJemput} - ${trip.titikTujuan}.`,
            sudahDibaca: false,
          },
        ],
      });

      return { booking: cancelledBooking, trip: updatedTrip };
    },
    {
      maxWait: 10000,
      timeout: 15000,
    }
  );
}
