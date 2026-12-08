// DEMO ONLY: Endpoint terproteksi untuk menjalankan ulang seed database (termasuk ledger) saat DEMO_MODE=true
import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import {
  ApiError,
  clearAuthCookie,
  handleApiError,
  requireRole,
  safeUserSelect,
  setAuthCookie,
  signAuthToken,
} from "@/lib/auth";
import { isDemoModeEnabled } from "@/lib/demo";
import { prisma } from "@/lib/prisma";
import { jalankanSeedLengkap } from "@/lib/services/seed";

export const dynamic = "force-dynamic";

// DEMO ONLY: Penjaga agar klik ganda tombol Reset data demo tidak menjalankan dua seed bersamaan
let resetInProgress = false;

// DEMO ONLY: POST /api/demo/reset — hanya aktif saat DEMO_MODE=true dan user sudah login
export async function POST() {
  if (resetInProgress) {
    return NextResponse.json(
      { error: "Proses reset data demo sedang berjalan. Tunggu beberapa detik." },
      { status: 409 }
    );
  }

  resetInProgress = true;
  try {
    // DEMO ONLY: Tolak jika DEMO_MODE bukan true
    if (!isDemoModeEnabled()) {
      throw new ApiError(
        403,
        "Fitur reset data demo dinonaktifkan karena DEMO_MODE tidak aktif."
      );
    }

    // DEMO ONLY: Wajib login dan memiliki role valid di sisi server
    const currentUser = await requireRole(
      Role.MAHASISWA,
      Role.SUPIR,
      Role.ADMIN
    );

    const summary = await jalankanSeedLengkap(prisma);

    // DEMO ONLY: Perbarui token JWT dengan ID user baru hasil seed agar sesi tetap aktif
    const reseededUser = await prisma.user.findUnique({
      where: { email: currentUser.email },
      select: safeUserSelect,
    });

    const response = NextResponse.json(
      {
        message:
          "Data demo (termasuk pembayaran, penarikan, dan ledger) berhasil direset ke kondisi awal.",
        summary,
        sessionPreserved: Boolean(reseededUser),
      },
      { status: 200 }
    );

    if (reseededUser) {
      const freshToken = await signAuthToken({
        userId: reseededUser.id,
        role: reseededUser.role,
        email: reseededUser.email,
      });
      setAuthCookie(response, freshToken);
    } else {
      clearAuthCookie(response);
    }

    return response;
  } catch (error) {
    return handleApiError(error);
  } finally {
    resetInProgress = false;
  }
}
