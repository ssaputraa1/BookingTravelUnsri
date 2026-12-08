import { BookingStatus, Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError, requireRole, safeUserSelect } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireRole(Role.ADMIN);

    const { searchParams } = new URL(request.url);
    const rawSearch = searchParams.get("search")?.trim();

    const students = await prisma.user.findMany({
      where: {
        role: Role.MAHASISWA,
        ...(rawSearch
          ? {
              OR: [
                { nama: { contains: rawSearch } },
                { email: { contains: rawSearch } },
                { nim: { contains: rawSearch } },
              ],
            }
          : {}),
      },
      select: {
        ...safeUserSelect,
        bookings: {
          select: {
            id: true,
            status: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const formatted = students.map(({ bookings, ...student }) => ({
      ...student,
      totalBookings: bookings.length,
      activeBookings: bookings.filter(
        (b) =>
          b.status === BookingStatus.MENUNGGU_BAYAR ||
          b.status === BookingStatus.LUNAS
      ).length,
    }));

    return NextResponse.json({ students: formatted }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
