import { Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireRole(Role.ADMIN);
    return NextResponse.json(
      {
        message: "Akses admin diizinkan.",
        user,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
