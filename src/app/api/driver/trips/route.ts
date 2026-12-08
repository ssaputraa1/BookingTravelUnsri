import { BookingStatus, Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireRole(Role.SUPIR);

    const rawTrips = await prisma.trip.findMany({
      where: {
        driverId: user.id,
      },
      orderBy: {
        waktuBerangkat: "asc",
      },
      include: {
        bookings: {
          where: {
            status: {
              in: [
                BookingStatus.MENUNGGU_BAYAR,
                BookingStatus.LUNAS,
                BookingStatus.SELESAI,
              ],
            },
          },
          select: {
            id: true,
            jumlahKursi: true,
          },
        },
      },
    });

    const trips = rawTrips.map(({ bookings, ...trip }) => ({
      ...trip,
      jumlahBookingAktif: bookings.length,
      kursiTerisiAktif: bookings.reduce((sum, b) => sum + b.jumlahKursi, 0),
    }));

    return NextResponse.json(
      {
        driver: {
          id: user.id,
          nama: user.nama,
          email: user.email,
          statusVerifikasi: user.statusVerifikasi,
        },
        trips,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
