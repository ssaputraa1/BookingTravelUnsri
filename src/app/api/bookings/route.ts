import { BookingStatus, Role, TripStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  parseJsonBody,
  requireRole,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createBookingSchema } from "@/lib/validations/booking";

type LockedTripRow = {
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

export async function POST(request: Request) {
  try {
    const user = await requireRole(Role.MAHASISWA);
    const rawBody = await parseJsonBody(request);
    const input = createBookingSchema.parse(rawBody);

    const result = await prisma.$transaction(
      async (tx) => {
        // Kunci baris Trip dengan FOR UPDATE agar tidak terjadi overbooking saat concurrent request
        const lockedTrips = await tx.$queryRaw<LockedTripRow[]>`
          SELECT id, driverId, titikJemput, titikTujuan, waktuBerangkat, tarif, totalKursi, kursiTersedia, status
          FROM Trip
          WHERE id = ${input.tripId}
          FOR UPDATE
        `;

        const trip = lockedTrips[0];

        if (!trip) {
          throw new ApiError(404, "Perjalanan tidak ditemukan.");
        }

        if (trip.status !== TripStatus.TERSEDIA) {
          throw new ApiError(
            409,
            "Perjalanan tidak tersedia untuk dipesan (penuh, selesai, atau dibatalkan)."
          );
        }

        if (new Date(trip.waktuBerangkat).getTime() <= Date.now()) {
          throw new ApiError(
            400,
            "Perjalanan ini sudah melewati waktu keberangkatan."
          );
        }

        // Satu mahasiswa hanya boleh memiliki satu booking AKTIF per trip
        const existingActiveBooking = await tx.booking.findFirst({
          where: {
            tripId: input.tripId,
            userId: user.id,
            status: BookingStatus.AKTIF,
          },
          select: { id: true },
        });

        if (existingActiveBooking) {
          throw new ApiError(
            409,
            "Anda sudah memiliki booking aktif pada perjalanan ini."
          );
        }

        if (trip.kursiTersedia < input.jumlahKursi) {
          throw new ApiError(
            409,
            `Kursi tidak mencukupi. Tersisa ${trip.kursiTersedia} kursi.`
          );
        }

        const nextKursiTersedia = trip.kursiTersedia - input.jumlahKursi;
        const nextTripStatus =
          nextKursiTersedia === 0 ? TripStatus.PENUH : TripStatus.TERSEDIA;

        const booking = await tx.booking.create({
          data: {
            tripId: input.tripId,
            userId: user.id,
            jumlahKursi: input.jumlahKursi,
            titikJemputPenumpang: input.titikJemputPenumpang,
            status: BookingStatus.AKTIF,
          },
        });

        const updatedTrip = await tx.trip.update({
          where: { id: input.tripId },
          data: {
            kursiTersedia: nextKursiTersedia,
            status: nextTripStatus,
          },
        });

        // Buat notifikasi untuk mahasiswa dan supir
        await tx.notification.createMany({
          data: [
            {
              userId: user.id,
              pesan: `Booking ${input.jumlahKursi} kursi untuk perjalanan ${trip.titikJemput} - ${trip.titikTujuan} berhasil dibuat (titik jemput: ${input.titikJemputPenumpang}).`,
              sudahDibaca: false,
            },
            {
              userId: trip.driverId,
              pesan: `Booking baru: ${user.nama} memesan ${input.jumlahKursi} kursi pada perjalanan ${trip.titikJemput} - ${trip.titikTujuan} (jemput: ${input.titikJemputPenumpang}).`,
              sudahDibaca: false,
            },
          ],
        });

        return { booking, trip: updatedTrip };
      },
      {
        maxWait: 10000,
        timeout: 15000,
      }
    );

    return NextResponse.json(
      {
        message: "Booking kursi berhasil dibuat.",
        booking: result.booking,
        trip: result.trip,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
