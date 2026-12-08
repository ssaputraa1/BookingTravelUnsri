import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth";
import { batalkanBooking } from "@/lib/services/booking";
import { bookingIdParamSchema } from "@/lib/validations/booking";

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(Role.MAHASISWA);
    const resolvedParams = await params;
    const bookingId = bookingIdParamSchema.parse(resolvedParams.id);

    const result = await batalkanBooking({
      bookingId,
      userId: user.id,
      userNama: user.nama,
    });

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
