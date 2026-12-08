import { BookingStatus, PaymentStatus, Role, TripStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  parseJsonBody,
  requireRole,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { expireStaleBookings } from "@/lib/services/booking";
import { catatRefund } from "@/lib/services/ledger";
import { tripIdParamSchema, updateTripSchema } from "@/lib/validations/trip";

type LockedTripRow = {
  id: number;
  driverId: number;
  titikJemput: string;
  titikTujuan: string;
  totalKursi: number;
  kursiTersedia: number;
  status: TripStatus;
};

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(Role.MAHASISWA, Role.SUPIR, Role.ADMIN);
    await expireStaleBookings();
    const resolvedParams = await params;
    const tripId = tripIdParamSchema.parse(resolvedParams.id);

    const trip = await prisma.trip.findUnique({
      where: { id: tripId },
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
    });

    if (!trip) {
      throw new ApiError(404, "Perjalanan tidak ditemukan.");
    }

    const myActiveBooking =
      user.role === Role.MAHASISWA
        ? await prisma.booking.findFirst({
            where: {
              tripId,
              userId: user.id,
              status: {
                in: [BookingStatus.MENUNGGU_BAYAR, BookingStatus.LUNAS],
              },
            },
          })
        : null;

    return NextResponse.json({ trip, myActiveBooking }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(Role.SUPIR);
    const resolvedParams = await params;
    const tripId = tripIdParamSchema.parse(resolvedParams.id);

    const rawBody = await parseJsonBody(request);
    const input = updateTripSchema.parse(rawBody);

    const result = await prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<LockedTripRow[]>`
        SELECT id, driverId, titikJemput, titikTujuan, totalKursi, kursiTersedia, status
        FROM Trip
        WHERE id = ${tripId}
        FOR UPDATE
      `;

      const trip = lockedRows[0];

      if (!trip) {
        throw new ApiError(404, "Perjalanan tidak ditemukan.");
      }

      if (trip.driverId !== user.id) {
        throw new ApiError(
          403,
          "Anda hanya dapat mengubah atau membatalkan perjalanan milik sendiri."
        );
      }

      if (
        trip.status === TripStatus.SELESAI ||
        trip.status === TripStatus.DIBATALKAN
      ) {
        throw new ApiError(
          400,
          `Perjalanan yang sudah berstatus ${trip.status} tidak dapat diubah lagi.`
        );
      }

      const activeBookings = await tx.booking.findMany({
        where: {
          tripId,
          status: {
            in: [BookingStatus.MENUNGGU_BAYAR, BookingStatus.LUNAS],
          },
        },
        select: {
          id: true,
          userId: true,
          jumlahKursi: true,
          totalBayar: true,
          komisi: true,
          bagianSupir: true,
          status: true,
        },
      });

      // Cabang 1: Pembatalan perjalanan oleh supir
      if (input.status === "DIBATALKAN") {
        if (activeBookings.length > 0) {
          for (const booking of activeBookings) {
            if (booking.status === BookingStatus.LUNAS) {
              await catatRefund(
                {
                  bookingId: booking.id,
                  driverId: trip.driverId,
                  totalBayar: booking.totalBayar,
                  komisi: booking.komisi,
                  bagianSupir: booking.bagianSupir,
                  keterangan: `Refund pembatalan trip #${tripId} oleh supir`,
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
                  refundedAt: new Date(),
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
          }

          await tx.booking.updateMany({
            where: {
              tripId,
              status: {
                in: [BookingStatus.MENUNGGU_BAYAR, BookingStatus.LUNAS],
              },
            },
            data: {
              status: BookingStatus.DIBATALKAN,
            },
          });

          await tx.notification.createMany({
            data: activeBookings.map((booking) => ({
              userId: booking.userId,
              pesan: `Perjalanan ${trip.titikJemput} - ${trip.titikTujuan} telah DIBATALKAN oleh supir, sehingga booking ${booking.jumlahKursi} kursi Anda otomatis dibatalkan.`,
              sudahDibaca: false,
            })),
          });
        }

        const cancelledTrip = await tx.trip.update({
          where: { id: tripId },
          data: {
            status: TripStatus.DIBATALKAN,
            kursiTersedia: trip.totalKursi,
          },
        });

        return {
          action: "cancelled" as const,
          trip: cancelledTrip,
        };
      }

      // Cabang 2: Ubah detail perjalanan
      const kursiTerisiAktif = activeBookings.reduce(
        (acc, b) => acc + b.jumlahKursi,
        0
      );

      const nextTotalKursi = input.totalKursi ?? trip.totalKursi;

      if (nextTotalKursi < kursiTerisiAktif) {
        throw new ApiError(
          400,
          `Total kursi tidak boleh lebih kecil dari kursi yang sudah dipesan (${kursiTerisiAktif} kursi).`
        );
      }

      const nextKursiTersedia = nextTotalKursi - kursiTerisiAktif;

      let nextStatus: TripStatus = trip.status;
      if (nextKursiTersedia === 0) {
        nextStatus = TripStatus.PENUH;
      } else if (trip.status === TripStatus.PENUH && nextKursiTersedia > 0) {
        nextStatus = TripStatus.TERSEDIA;
      }

      const updatedTrip = await tx.trip.update({
        where: { id: tripId },
        data: {
          ...(input.titikJemput !== undefined
            ? { titikJemput: input.titikJemput }
            : {}),
          ...(input.titikTujuan !== undefined
            ? { titikTujuan: input.titikTujuan }
            : {}),
          ...(input.waktuBerangkat !== undefined
            ? { waktuBerangkat: input.waktuBerangkat }
            : {}),
          ...(input.tarif !== undefined ? { tarif: input.tarif } : {}),
          totalKursi: nextTotalKursi,
          kursiTersedia: nextKursiTersedia,
          status: nextStatus,
        },
      });

      return {
        action: "updated" as const,
        trip: updatedTrip,
      };
    });

    return NextResponse.json(
      {
        message:
          result.action === "cancelled"
            ? "Perjalanan berhasil dibatalkan."
            : "Perjalanan berhasil diperbarui.",
        trip: result.trip,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
