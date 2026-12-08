import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError, parseJsonBody, requireRole } from "@/lib/auth";
import { ubahStatusTripSupir } from "@/lib/services/keuangan";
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

    const result = await ubahStatusTripSupir({
      tripId,
      driverId: user.id,
      status,
    });

    return NextResponse.json(
      {
        message: result.alreadyUpdated
          ? `Perjalanan sudah berstatus ${status}.`
          : status === "SELESAI"
          ? `Perjalanan selesai. ${result.settledBookingsCount} booking lunas telah dicairkan ke saldo tersedia.`
          : `Status perjalanan berhasil diubah menjadi ${status}.`,
        alreadyUpdated: result.alreadyUpdated,
        settledBookingsCount: result.settledBookingsCount,
        trip: result.trip,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
