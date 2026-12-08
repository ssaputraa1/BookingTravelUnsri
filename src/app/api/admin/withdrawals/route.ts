import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth";
import { ambilDaftarPenarikanAdmin } from "@/lib/services/keuangan";
import { adminWithdrawalsQuerySchema } from "@/lib/validations/keuangan";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireRole(Role.ADMIN);
    const { searchParams } = new URL(request.url);
    const rawStatus = searchParams.get("status");
    const query = adminWithdrawalsQuerySchema.parse({
      status: rawStatus && rawStatus.trim() !== "" ? rawStatus : undefined,
    });

    const result = await ambilDaftarPenarikanAdmin(query);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
