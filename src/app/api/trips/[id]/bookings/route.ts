import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { ApiError, handleApiError, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { tripIdParamSchema } from "@/lib/validations/trip";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(Role.SUPIR);
    const resolvedParams = await params;
    const tripId = tripIdParamSchema.parse(resolvedParams.id);

    const trip = await prisma.trip.findUnique({
      where: { id: tripId },
    });

    if (!trip) {
      throw new ApiError(404, "Perjalanan tidak ditemukan.");
    }

    if (trip.driverId !== user.id) {
      throw new ApiError(
        403,
        "Anda hanya dapat melihat daftar penumpang pada perjalanan milik sendiri."
      );
    }

    const bookings = await prisma.booking.findMany({
      where: { tripId },
      orderBy: { createdAt: "asc" },
      include: {
        user: {
          select: {
            id: true,
            nama: true,
            email: true,
            noHp: true,
            nim: true,
          },
        },
      },
    });

    return NextResponse.json({ trip, bookings }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
