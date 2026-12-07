import bcrypt from "bcrypt";
import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  parseJsonBody,
  setAuthCookie,
  signAuthToken,
  toSafeUser,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validations/auth";

export async function POST(request: Request) {
  try {
    const rawBody = await parseJsonBody(request);
    const input = loginSchema.parse(rawBody);

    const user = await prisma.user.findUnique({
      where: { email: input.email },
    });

    if (!user) {
      throw new ApiError(401, "Email atau password salah.");
    }

    const passwordMatch = await bcrypt.compare(
      input.password,
      user.passwordHash
    );

    if (!passwordMatch) {
      throw new ApiError(401, "Email atau password salah.");
    }

    const token = await signAuthToken({
      userId: user.id,
      role: user.role,
      email: user.email,
    });

    const response = NextResponse.json(
      {
        message: "Login berhasil.",
        user: toSafeUser(user),
      },
      { status: 200 }
    );

    setAuthCookie(response, token);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
