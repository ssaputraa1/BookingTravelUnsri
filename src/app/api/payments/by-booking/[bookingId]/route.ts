import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth";
import { ambilPembayaranByBooking } from "@/lib/services/payment";
import { bookingIdParamSchema } from "@/lib/validations/payment";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ bookingId: string }> }
) {
  try {
    const user = await requireRole(Role.MAHASISWA);
    const resolvedParams = await context.params;
    const { bookingId } = bookingIdParamSchema.parse(resolvedParams);

    const result = await ambilPembayaranByBooking({
      bookingId,
      userId: user.id,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
