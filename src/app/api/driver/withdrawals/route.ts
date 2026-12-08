import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError, parseJsonBody, requireRole } from "@/lib/auth";
import {
  ajukanPenarikanSupir,
  ambilDaftarPenarikanSupir,
} from "@/lib/services/keuangan";
import { createWithdrawalSchema } from "@/lib/validations/keuangan";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireRole(Role.SUPIR);
    const result = await ambilDaftarPenarikanSupir(user.id);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(Role.SUPIR);
    const rawBody = await parseJsonBody(request);
    const input = createWithdrawalSchema.parse(rawBody);

    const result = await ajukanPenarikanSupir({
      driverId: user.id,
      jumlah: input.jumlah,
    });

    return NextResponse.json(
      {
        message: "Pengajuan penarikan saldo berhasil dikirim.",
        withdrawal: result.withdrawal,
        batasBisaDitarikBaru: result.batasBisaDitarikBaru,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
