// DEMO ONLY: Endpoint simulasi pembayaran QRIS untuk demonstrasi
import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth";
import { simulasiBayarBerhasil } from "@/lib/services/payment";
import { paymentIdParamSchema } from "@/lib/validations/payment";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(Role.MAHASISWA);
    const resolvedParams = await context.params;
    const { id } = paymentIdParamSchema.parse(resolvedParams);

    const result = await simulasiBayarBerhasil({
      paymentId: id,
      userId: user.id,
    });

    return NextResponse.json(
      {
        message: result.alreadyPaid
          ? "Pembayaran sudah tercatat lunas sebelumnya."
          : "Pembayaran selesai.",
        alreadyPaid: result.alreadyPaid,
        payment: result.payment,
        booking: result.booking,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
