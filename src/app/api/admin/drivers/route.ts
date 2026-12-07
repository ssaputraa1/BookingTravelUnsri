import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError, requireRole, safeUserSelect } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { driverListQuerySchema } from "@/lib/validations/admin";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireRole(Role.ADMIN);

    const { searchParams } = new URL(request.url);
    const rawStatus = searchParams.get("status");

    const query = driverListQuerySchema.parse({
      status: rawStatus && rawStatus.trim() !== "" ? rawStatus.trim() : undefined,
    });

    const drivers = await prisma.user.findMany({
      where: {
        role: Role.SUPIR,
        ...(query.status ? { statusVerifikasi: query.status } : {}),
      },
      select: safeUserSelect,
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json({ drivers }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
