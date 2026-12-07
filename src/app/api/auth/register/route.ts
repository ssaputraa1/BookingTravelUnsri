import { Prisma, Role, StatusVerifikasi } from "@prisma/client";
import bcrypt from "bcrypt";
import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  parseJsonBody,
  safeUserSelect,
  setAuthCookie,
  signAuthToken,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { registerSchema } from "@/lib/validations/auth";

export async function POST(request: Request) {
  try {
    const rawBody = await parseJsonBody(request);
    const input = registerSchema.parse(rawBody);

    const existingUser = await prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true },
    });

    if (existingUser) {
      throw new ApiError(409, "Email sudah terdaftar.");
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const statusVerifikasi =
      input.role === Role.SUPIR ? StatusVerifikasi.PENDING : null;

    let user;
    try {
      user = await prisma.user.create({
        data: {
          nama: input.nama,
          email: input.email,
          passwordHash,
          noHp: input.noHp,
          role: input.role,
          nim: input.nim,
          fotoKpm: input.fotoKpm,
          fotoKtp: input.fotoKtp,
          spesifikasiMobil: input.spesifikasiMobil,
          statusVerifikasi,
        },
        select: safeUserSelect,
      });
    } catch (dbError) {
      if (
        dbError instanceof Prisma.PrismaClientKnownRequestError &&
        dbError.code === "P2002"
      ) {
        throw new ApiError(409, "Email sudah terdaftar.");
      }
      throw dbError;
    }

    const token = await signAuthToken({
      userId: user.id,
      role: user.role,
      email: user.email,
    });

    const response = NextResponse.json(
      {
        message: "Registrasi berhasil.",
        user,
      },
      { status: 201 }
    );

    setAuthCookie(response, token);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
