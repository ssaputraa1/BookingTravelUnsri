import { Role, StatusVerifikasi } from "@prisma/client";
import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  parseJsonBody,
  requireRole,
  safeUserSelect,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  driverIdParamSchema,
  verifyDriverBodySchema,
} from "@/lib/validations/admin";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole(Role.ADMIN);

    const resolvedParams = await params;
    const driverId = driverIdParamSchema.parse(resolvedParams.id);

    const rawBody = await parseJsonBody(request);
    const { statusVerifikasi } = verifyDriverBodySchema.parse(rawBody);

    const existingUser = await prisma.user.findUnique({
      where: { id: driverId },
      select: {
        id: true,
        nama: true,
        role: true,
      },
    });

    if (!existingUser) {
      throw new ApiError(404, "Akun supir tidak ditemukan.");
    }

    if (existingUser.role !== Role.SUPIR) {
      throw new ApiError(400, "User yang dipilih bukan akun SUPIR.");
    }

    const pesanNotifikasi =
      statusVerifikasi === StatusVerifikasi.DISETUJUI
        ? "Selamat! Akun supir Anda telah diverifikasi dan DISETUJUI oleh Admin. Anda kini dapat memposting perjalanan."
        : "Pengajuan verifikasi akun supir Anda DITOLAK oleh Admin. Silakan periksa kembali kelengkapan data Anda.";

    const [updatedDriver, notification] = await prisma.$transaction([
      prisma.user.update({
        where: { id: driverId },
        data: { statusVerifikasi },
        select: safeUserSelect,
      }),
      prisma.notification.create({
        data: {
          userId: driverId,
          pesan: pesanNotifikasi,
          sudahDibaca: false,
        },
      }),
    ]);

    return NextResponse.json(
      {
        message: `Status verifikasi supir ${updatedDriver.nama} berhasil diubah menjadi ${statusVerifikasi}.`,
        driver: updatedDriver,
        notification,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
