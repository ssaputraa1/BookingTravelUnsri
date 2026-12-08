import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError, parseJsonBody, requireRole } from "@/lib/auth";
import { prosesPenarikanOlehAdmin } from "@/lib/services/keuangan";
import {
  processWithdrawalSchema,
  withdrawalIdParamSchema,
} from "@/lib/validations/keuangan";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole(Role.ADMIN);
    const resolvedParams = await params;
    const withdrawalId = withdrawalIdParamSchema.parse(resolvedParams.id);

    const rawBody = await parseJsonBody(request);
    const input = processWithdrawalSchema.parse(rawBody);

    const result = await prosesPenarikanOlehAdmin({
      withdrawalId,
      adminId: admin.id,
      status: input.status,
    });

    return NextResponse.json(
      {
        message:
          input.status === "DISETUJUI"
            ? "Penarikan saldo berhasil DISETUJUI dan dicatat ke ledger."
            : "Pengajuan penarikan saldo DITOLAK.",
        withdrawal: result.withdrawal,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
