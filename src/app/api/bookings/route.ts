import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError, parseJsonBody, requireRole } from "@/lib/auth";
import { buatBooking } from "@/lib/services/booking";
import { createBookingSchema } from "@/lib/validations/booking";

export async function POST(request: Request) {
  try {
    const user = await requireRole(Role.MAHASISWA);
    const rawBody = await parseJsonBody(request);
    const input = createBookingSchema.parse(rawBody);

    const result = await buatBooking({
      userId: user.id,
      userNama: user.nama,
      tripId: input.tripId,
      jumlahKursi: input.jumlahKursi,
      titikJemputPenumpang: input.titikJemputPenumpang,
    });

    return NextResponse.json(
      {
        message: "Booking kursi berhasil dibuat.",
        booking: result.booking,
        payment: result.payment,
        trip: result.trip,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
