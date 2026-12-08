import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth";
import { ambilRingkasanSaldoSupir } from "@/lib/services/keuangan";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireRole(Role.SUPIR);
    const result = await ambilRingkasanSaldoSupir(user.id);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
