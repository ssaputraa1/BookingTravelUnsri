import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { ApiError, handleApiError, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notificationIdParamSchema } from "@/lib/validations/notification";

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(Role.MAHASISWA, Role.SUPIR, Role.ADMIN);
    const resolvedParams = await params;
    const notificationId = notificationIdParamSchema.parse(resolvedParams.id);

    const existing = await prisma.notification.findUnique({
      where: { id: notificationId },
      select: {
        id: true,
        userId: true,
        sudahDibaca: true,
      },
    });

    if (!existing) {
      throw new ApiError(404, "Notifikasi tidak ditemukan.");
    }

    if (existing.userId !== user.id) {
      throw new ApiError(
        403,
        "Anda hanya dapat menandai notifikasi milik sendiri."
      );
    }

    const notification = await prisma.notification.update({
      where: { id: notificationId },
      data: { sudahDibaca: true },
    });

    return NextResponse.json(
      {
        message: "Notifikasi ditandai sudah dibaca.",
        notification,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
