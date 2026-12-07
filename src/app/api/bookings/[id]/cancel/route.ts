import { BookingStatus, Role, TripStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { ApiError, handleApiError, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { bookingIdParamSchema } from "@/lib/validations/booking";

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

type LockedTripRow = {
  id: number;
  driverId: number;
  titikJemput: string;
  titikTujuan: string;
  waktuBerangkat: Date;
  totalKursi: number;
  kursiTersedia: number;
  status: TripStatus;
};

type LockedBookingRow = {
  id: number;
  tripId: number;
  userId: number;
  jumlahKursi: number;
  titikJemputPenumpang: string;
  status: BookingStatus;
};

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(Role.MAHASISWA);
    const resolvedParams = await params;
    const bookingId = bookingIdParamSchema.parse(resolvedParams.id);

    const result = await prisma.$transaction(
      async (tx) => {
        const bookingRef = await tx.booking.findUnique({
          where: { id: bookingId },
          select: {
            id: true,
            tripId: true,
            userId: true,
          },
        });

        if (!bookingRef) {
          throw new ApiError(404, "Booking tidak ditemukan.");
        }

        if (bookingRef.userId !== user.id) {
          throw new ApiError(
            403,
            "Anda hanya dapat membatalkan booking milik sendiri."
          );
        }

        // Kunci baris Trip terlebih dahulu lalu Booking (urutan konsisten mencegah deadlock)
        const lockedTrips = await tx.$queryRaw<LockedTripRow[]>`
          SELECT id, driverId, titikJemput, titikTujuan, waktuBerangkat, totalKursi, kursiTersedia, status
          FROM Trip
          WHERE id = ${bookingRef.tripId}
          FOR UPDATE
        `;

        const lockedBookings = await tx.$queryRaw<LockedBookingRow[]>`
          SELECT id, tripId, userId, jumlahKursi, titikJemputPenumpang, status
          FROM Booking
          WHERE id = ${bookingId}
          FOR UPDATE
        `;

        const trip = lockedTrips[0];
        const booking = lockedBookings[0];

        if (!trip || !booking) {
          throw new ApiError(404, "Data perjalanan atau booking tidak ditemukan.");
        }

        if (booking.status !== BookingStatus.AKTIF) {
          throw new ApiError(400, "Booking ini sudah dibatalkan sebelumnya.");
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

        // Aturan H-2 jam: hanya bisa dibatalkan jika keberangkatan masih > 2 jam lagi
        const msUntilDeparture =
          new Date(trip.waktuBerangkat).getTime() - Date.now();
        if (msUntilDeparture <= TWO_HOURS_MS) {
          throw new ApiError(
            400,
            "Booking hanya dapat dibatalkan jika waktu keberangkatan masih lebih dari 2 jam lagi."
          );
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
          where: { id: bookingId },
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

        // Buat notifikasi pembatalan untuk mahasiswa dan supir
        await tx.notification.createMany({
          data: [
            {
              userId: user.id,
              pesan: `Booking ${booking.jumlahKursi} kursi Anda untuk perjalanan ${trip.titikJemput} - ${trip.titikTujuan} telah DIBATALKAN.`,
              sudahDibaca: false,
            },
            {
              userId: trip.driverId,
              pesan: `${user.nama} membatalkan booking ${booking.jumlahKursi} kursi pada perjalanan ${trip.titikJemput} - ${trip.titikTujuan}.`,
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

    return NextResponse.json(
      {
        message: "Booking berhasil dibatalkan.",
        booking: result.booking,
        trip: result.trip,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
