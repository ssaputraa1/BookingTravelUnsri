import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth";
import { ambilDataKeuanganAdmin } from "@/lib/services/keuangan";
import { adminKeuanganQuerySchema } from "@/lib/validations/keuangan";

export const dynamic = "force-dynamic";

function nonEmpty(value: string | null): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export async function GET(request: Request) {
  try {
    await requireRole(Role.ADMIN);
    const { searchParams } = new URL(request.url);
    const query = adminKeuanganQuerySchema.parse({
      tanggal: nonEmpty(searchParams.get("tanggal")),
      driverId: nonEmpty(searchParams.get("driverId")),
      status: nonEmpty(searchParams.get("status")),
    });

    const result = await ambilDataKeuanganAdmin(query);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
