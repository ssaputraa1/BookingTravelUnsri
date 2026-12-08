import { BookingStatus, PaymentStatus, TripStatus } from "@prisma/client";
import { ApiError } from "@/lib/auth";
import { CONFIG } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import { buatKodeQris, expireStaleBookings } from "@/lib/services/booking";
import { catatBayar } from "@/lib/services/ledger";

type LockedBookingForPaymentRow = {
  id: number;
  tripId: number;
  userId: number;
  jumlahKursi: number;
  hargaPerKursi: number;
  totalBayar: number;
  komisi: number;
  bagianSupir: number;
  status: BookingStatus;
  expiresAt: Date;
};

type LockedPaymentRow = {
  id: number;
  bookingId: number;
  kodeQris: string;
  nominal: number;
  status: PaymentStatus;
  paidAt: Date | null;
  refundedAt: Date | null;
};

function tentukanStatusPaymentFallback(status: BookingStatus): PaymentStatus {
  if (status === BookingStatus.LUNAS || status === BookingStatus.SELESAI) {
    return PaymentStatus.BERHASIL;
  }
  if (
    status === BookingStatus.KEDALUWARSA ||
    status === BookingStatus.DIBATALKAN
  ) {
    return PaymentStatus.KEDALUWARSA;
  }
  return PaymentStatus.MENUNGGU;
}

/**
 * Mengambil status pembayaran, kode QRIS, nominal, dan sisa waktu pembayaran
 * berdasarkan ID booking (milik mahasiswa yang sedang login).
 * Memanggil expireStaleBookings() terlebih dahulu untuk lazy expiration.
 */
export async function ambilPembayaranByBooking(params: {
  bookingId: number;
  userId: number;
}) {
  await expireStaleBookings();

  const booking = await prisma.booking.findUnique({
    where: { id: params.bookingId },
    include: {
      payment: true,
      trip: {
        include: {
          driver: {
            select: {
              id: true,
              nama: true,
              noHp: true,
              statusVerifikasi: true,
            },
          },
        },
      },
    },
  });

  if (!booking) {
    throw new ApiError(404, "Data booking tidak ditemukan.");
  }

  if (booking.userId !== params.userId) {
    throw new ApiError(
      403,
      "Anda hanya dapat melihat pembayaran booking milik sendiri."
    );
  }

  let payment = booking.payment;
  if (!payment) {
    const fallbackStatus = tentukanStatusPaymentFallback(booking.status);
    payment = await prisma.payment.upsert({
      where: { bookingId: booking.id },
      update: {},
      create: {
        bookingId: booking.id,
        kodeQris: buatKodeQris(booking.id, booking.totalBayar, booking.createdAt),
        nominal: booking.totalBayar,
        status: fallbackStatus,
        paidAt: fallbackStatus === PaymentStatus.BERHASIL ? booking.createdAt : null,
      },
    });
  }

  const sisaWaktuDetik =
    booking.status === BookingStatus.MENUNGGU_BAYAR &&
    payment.status === PaymentStatus.MENUNGGU
      ? Math.max(0, Math.floor((booking.expiresAt.getTime() - Date.now()) / 1000))
      : 0;

  return {
    status: payment.status,
    nominal: payment.nominal,
    kodeQris: payment.kodeQris,
    sisaWaktuDetik,
    expiresAt: booking.expiresAt,
    payment,
    booking: {
      ...booking,
      payment,
    },
    // DEMO ONLY: memberi tahu UI apakah tombol simulasi pembayaran aktif
    demoMode: CONFIG.DEMO_MODE,
  };
}

/**
 * DEMO ONLY: Menyimulasikan pembayaran QRIS berhasil dalam SATU transaksi database.
 * - Aktif hanya saat CONFIG.DEMO_MODE=true dan dipanggil oleh pemilik booking.
 * - Idempoten: jika sudah BERHASIL / LUNAS, mengembalikan sukses tanpa mencatat ledger ganda.
 * - Menolak jika booking sudah KEDALUWARSA atau melewati expiresAt.
 */
export async function simulasiBayarBerhasil(params: {
  paymentId: number;
  userId: number;
}) {
  // DEMO ONLY: Pastikan simulasi hanya berjalan saat DEMO_MODE aktif
  if (!CONFIG.DEMO_MODE) {
    throw new ApiError(
      403,
      "Simulasi pembayaran tidak diaktifkan pada lingkungan ini."
    );
  }

  // Jalankan lazy expiration di luar transaksi agar booking kedaluwarsa & kursi tetap tersimpan
  await expireStaleBookings();

  const paymentRef = await prisma.payment.findUnique({
    where: { id: params.paymentId },
    select: {
      id: true,
      bookingId: true,
    },
  });

  if (!paymentRef) {
    throw new ApiError(404, "Data pembayaran tidak ditemukan.");
  }

  return prisma.$transaction(
    async (tx) => {
      const lockedBookings = await tx.$queryRaw<LockedBookingForPaymentRow[]>`
        SELECT id, tripId, userId, jumlahKursi, hargaPerKursi, totalBayar, komisi, bagianSupir, status, expiresAt
        FROM Booking
        WHERE id = ${paymentRef.bookingId}
        FOR UPDATE
      `;

      const lockedPayments = await tx.$queryRaw<LockedPaymentRow[]>`
        SELECT id, bookingId, kodeQris, nominal, status, paidAt, refundedAt
        FROM Payment
        WHERE id = ${params.paymentId}
        FOR UPDATE
      `;

      const booking = lockedBookings[0];
      const payment = lockedPayments[0];

      if (!booking || !payment) {
        throw new ApiError(404, "Data booking atau pembayaran tidak ditemukan.");
      }

      if (booking.userId !== params.userId) {
        throw new ApiError(
          403,
          "Anda hanya dapat menyimulasikan pembayaran untuk booking milik sendiri."
        );
      }

      // Idempoten: pemanggilan ulang tidak boleh mencatat ledger atau notifikasi ganda
      if (
        payment.status === PaymentStatus.BERHASIL ||
        booking.status === BookingStatus.LUNAS ||
        booking.status === BookingStatus.SELESAI
      ) {
        const [existingPayment, existingBooking] = await Promise.all([
          tx.payment.findUniqueOrThrow({ where: { id: payment.id } }),
          tx.booking.findUniqueOrThrow({ where: { id: booking.id } }),
        ]);

        return {
          alreadyPaid: true,
          payment: existingPayment,
          booking: existingBooking,
        };
      }

      const now = new Date();

      if (
        booking.status === BookingStatus.KEDALUWARSA ||
        payment.status === PaymentStatus.KEDALUWARSA ||
        new Date(booking.expiresAt).getTime() <= now.getTime()
      ) {
        throw new ApiError(
          400,
          "Pembayaran ditolak karena booking sudah KEDALUWARSA."
        );
      }

      if (
        booking.status !== BookingStatus.MENUNGGU_BAYAR ||
        payment.status !== PaymentStatus.MENUNGGU
      ) {
        throw new ApiError(
          400,
          `Pembayaran tidak dapat diproses untuk booking berstatus ${booking.status}.`
        );
      }

      const trip = await tx.trip.findUnique({
        where: { id: booking.tripId },
        select: {
          id: true,
          driverId: true,
          titikJemput: true,
          titikTujuan: true,
          status: true,
        },
      });

      if (!trip) {
        throw new ApiError(404, "Data perjalanan tidak ditemukan.");
      }

      if (
        trip.status === TripStatus.DIBATALKAN ||
        trip.status === TripStatus.SELESAI
      ) {
        throw new ApiError(
          400,
          `Pembayaran tidak dapat diproses karena perjalanan berstatus ${trip.status}.`
        );
      }

      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.BERHASIL,
          paidAt: now,
        },
      });

      const updatedBooking = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: BookingStatus.LUNAS,
        },
      });

      await catatBayar(
        {
          bookingId: booking.id,
          driverId: trip.driverId,
          totalBayar: booking.totalBayar,
          komisi: booking.komisi,
          bagianSupir: booking.bagianSupir,
          keterangan: `Pembayaran QRIS booking #${booking.id}`,
          createdAt: now,
        },
        tx
      );

      await tx.notification.createMany({
        data: [
          {
            userId: booking.userId,
            pesan: `Pembayaran selesai untuk booking #${booking.id} (${booking.jumlahKursi} kursi rute ${trip.titikJemput} - ${trip.titikTujuan}).`,
            sudahDibaca: false,
          },
          {
            userId: trip.driverId,
            pesan: `Booking baru sudah lunas: ${booking.jumlahKursi} kursi pada perjalanan ${trip.titikJemput} - ${trip.titikTujuan} (booking #${booking.id}).`,
            sudahDibaca: false,
          },
        ],
      });

      return {
        alreadyPaid: false,
        payment: updatedPayment,
        booking: updatedBooking,
      };
    },
    {
      maxWait: 10000,
      timeout: 15000,
    }
  );
}
