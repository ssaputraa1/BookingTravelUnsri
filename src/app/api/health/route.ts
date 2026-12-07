import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;

    return NextResponse.json(
      {
        status: "ok",
        database: "connected",
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal terhubung ke database";

    return NextResponse.json(
      {
        status: "error",
        database: "disconnected",
        message,
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
