import { Role, StatusVerifikasi } from "@prisma/client";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { prisma } from "@/lib/prisma";

export const AUTH_COOKIE_NAME = "auth_token";
export const AUTH_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 hari

export type SafeUser = {
  id: number;
  nama: string;
  email: string;
  noHp: string;
  role: Role;
  nim: string | null;
  fotoKpm: string | null;
  fotoKtp: string | null;
  spesifikasiMobil: string | null;
  statusVerifikasi: StatusVerifikasi | null;
  createdAt: Date;
};

export type AuthTokenPayload = {
  userId: number;
  role: Role;
  email: string;
};

export const safeUserSelect = {
  id: true,
  nama: true,
  email: true,
  noHp: true,
  role: true,
  nim: true,
  fotoKpm: true,
  fotoKtp: true,
  spesifikasiMobil: true,
  statusVerifikasi: true,
  createdAt: true,
} as const;

export function toSafeUser(user: SafeUser): SafeUser {
  return {
    id: user.id,
    nama: user.nama,
    email: user.email,
    noHp: user.noHp,
    role: user.role,
    nim: user.nim,
    fotoKpm: user.fotoKpm,
    fotoKtp: user.fotoKtp,
    spesifikasiMobil: user.spesifikasiMobil,
    statusVerifikasi: user.statusVerifikasi,
    createdAt: user.createdAt,
  };
}

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

function getJwtSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim().length === 0) {
    throw new Error("Variabel environment JWT_SECRET belum dikonfigurasi");
  }
  return new TextEncoder().encode(secret);
}

export async function signAuthToken(payload: AuthTokenPayload): Promise<string> {
  return new SignJWT({
    userId: payload.userId,
    role: payload.role,
    email: payload.email,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(payload.userId))
    .setIssuedAt()
    .setExpirationTime(`${AUTH_MAX_AGE_SECONDS}s`)
    .sign(getJwtSecretKey());
}

export async function verifyAuthToken(
  token: string
): Promise<AuthTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey(), {
      algorithms: ["HS256"],
    });

    if (
      typeof payload.userId !== "number" ||
      typeof payload.role !== "string" ||
      typeof payload.email !== "string"
    ) {
      return null;
    }

    return {
      userId: payload.userId,
      role: payload.role as Role,
      email: payload.email,
    };
  } catch {
    return null;
  }
}

export function setAuthCookie(response: NextResponse, token: string): void {
  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: AUTH_MAX_AGE_SECONDS,
  });
}

export function clearAuthCookie(response: NextResponse): void {
  response.cookies.set(AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });
}

export async function getCurrentUser(): Promise<SafeUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  const payload = await verifyAuthToken(token);
  if (!payload) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: safeUserSelect,
  });

  return user;
}

/**
 * Mengecek sesi login dari JWT httpOnly cookie serta memvalidasi role user.
 * - Jika belum login / token tidak valid -> melempar ApiError 401.
 * - Jika daftar roles diberikan dan role user tidak cocok -> melempar ApiError 403.
 * - Jika lolos -> mengembalikan objek SafeUser terkini dari database.
 */
export async function requireRole(...roles: Role[]): Promise<SafeUser> {
  const user = await getCurrentUser();

  if (!user) {
    throw new ApiError(401, "Anda belum login atau sesi telah berakhir.");
  }

  if (roles.length > 0 && !roles.includes(user.role)) {
    throw new ApiError(
      403,
      "Akses ditolak. Role Anda tidak memiliki izin untuk mengakses endpoint ini."
    );
  }

  return user;
}

export async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, "Format body JSON tidak valid.");
  }
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json(
      {
        error: error.message,
        ...(error.details !== undefined ? { details: error.details } : {}),
      },
      { status: error.status }
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Validasi input gagal.",
        details: error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  console.error("Unhandled API Error:", error);
  return NextResponse.json(
    { error: "Terjadi kesalahan internal pada server." },
    { status: 500 }
  );
}
