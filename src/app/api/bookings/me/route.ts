import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireRole(Role.MAHASISWA);

    const bookings = await prisma.booking.findMany({
      where: {
        userId: user.id,
      },
      orderBy: {
        createdAt: "desc",
      },
      include: {
        trip: {
          include: {
            driver: {
              select: {
                id: true,
                nama: true,
                noHp: true,
                statusVerifikasi: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({ bookings }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
