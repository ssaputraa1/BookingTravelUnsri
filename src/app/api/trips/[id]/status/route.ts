import { Role, TripStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  parseJsonBody,
  requireRole,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  tripIdParamSchema,
  updateTripStatusSchema,
} from "@/lib/validations/trip";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(Role.SUPIR);
    const resolvedParams = await params;
    const tripId = tripIdParamSchema.parse(resolvedParams.id);

    const rawBody = await parseJsonBody(request);
    const { status } = updateTripStatusSchema.parse(rawBody);

    const existingTrip = await prisma.trip.findUnique({
      where: { id: tripId },
      select: {
        id: true,
        driverId: true,
        status: true,
      },
    });

    if (!existingTrip) {
      throw new ApiError(404, "Perjalanan tidak ditemukan.");
    }

    if (existingTrip.driverId !== user.id) {
      throw new ApiError(
        403,
        "Anda hanya dapat mengubah status perjalanan milik sendiri."
      );
    }

    if (
      existingTrip.status === TripStatus.DIBATALKAN ||
      existingTrip.status === TripStatus.SELESAI
    ) {
      throw new ApiError(
        400,
        `Status perjalanan yang sudah ${existingTrip.status} tidak dapat diubah lagi.`
      );
    }

    const updatedTrip = await prisma.trip.update({
      where: { id: tripId },
      data: {
        status,
      },
    });

    return NextResponse.json(
      {
        message: `Status perjalanan berhasil diubah menjadi ${status}.`,
        trip: updatedTrip,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
