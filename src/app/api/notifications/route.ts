import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireRole(Role.MAHASISWA, Role.SUPIR, Role.ADMIN);

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
      }),
      prisma.notification.count({
        where: {
          userId: user.id,
          sudahDibaca: false,
        },
      }),
    ]);

    return NextResponse.json(
      {
        notifications,
        unreadCount,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
