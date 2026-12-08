import { Prisma, Role, StatusVerifikasi, TripStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  parseJsonBody,
  requireRole,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { expireStaleBookings } from "@/lib/services/booking";
import {
  createTripSchema,
  parseHhMmToMinutes,
  tripSearchQuerySchema,
} from "@/lib/validations/trip";

export const dynamic = "force-dynamic";

function nonEmptyParam(value: string | null): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function getWibMinutesOfDay(date: Date): number {
  return (date.getUTCHours() * 60 + date.getUTCMinutes() + 7 * 60) % 1440;
}

export async function GET(request: Request) {
  try {
    await requireRole(Role.MAHASISWA, Role.SUPIR, Role.ADMIN);
    await expireStaleBookings();

    const { searchParams } = new URL(request.url);
    const query = tripSearchQuerySchema.parse({
      titikJemput: nonEmptyParam(searchParams.get("titikJemput")),
      titikTujuan: nonEmptyParam(searchParams.get("titikTujuan")),
      tanggal: nonEmptyParam(searchParams.get("tanggal")),
      jamMulai: nonEmptyParam(searchParams.get("jamMulai")),
      jamSelesai: nonEmptyParam(searchParams.get("jamSelesai")),
      page: nonEmptyParam(searchParams.get("page")) ?? 1,
      limit: nonEmptyParam(searchParams.get("limit")) ?? 5,
    });

    const now = new Date();

    const waktuFilter: Prisma.DateTimeFilter = {
      gt: now,
    };

    if (query.tanggal) {
      const startHm = query.jamMulai ?? "00:00";
      const endHm = query.jamSelesai ?? "23:59";
      waktuFilter.gte = new Date(`${query.tanggal}T${startHm}:00.000+07:00`);
      waktuFilter.lte = new Date(`${query.tanggal}T${endHm}:59.999+07:00`);
    }

    const where: Prisma.TripWhereInput = {
      status: TripStatus.TERSEDIA,
      kursiTersedia: { gt: 0 },
      waktuBerangkat: waktuFilter,
      ...(query.titikJemput
        ? { titikJemput: { contains: query.titikJemput } }
        : {}),
      ...(query.titikTujuan
        ? { titikTujuan: { contains: query.titikTujuan } }
        : {}),
    };

    const driverInclude = {
      driver: {
        select: {
          id: true,
          nama: true,
          noHp: true,
          statusVerifikasi: true,
        },
      },
    } as const;

    const filterTimeAcrossAllDates =
      !query.tanggal && (Boolean(query.jamMulai) || Boolean(query.jamSelesai));

    let trips;
    let total: number;

    if (filterTimeAcrossAllDates) {
      const minMinutes = query.jamMulai
        ? parseHhMmToMinutes(query.jamMulai)
        : 0;
      const maxMinutes = query.jamSelesai
        ? parseHhMmToMinutes(query.jamSelesai)
        : 23 * 60 + 59;

      const allUpcomingCandidates = await prisma.trip.findMany({
        where,
        orderBy: { waktuBerangkat: "asc" },
        include: driverInclude,
      });

      const filtered = allUpcomingCandidates.filter((t) => {
        const wibMinutes = getWibMinutesOfDay(t.waktuBerangkat);
        return wibMinutes >= minMinutes && wibMinutes <= maxMinutes;
      });

      total = filtered.length;
      const startIdx = (query.page - 1) * query.limit;
      trips = filtered.slice(startIdx, startIdx + query.limit);
    } else {
      const [rows, count] = await Promise.all([
        prisma.trip.findMany({
          where,
          orderBy: { waktuBerangkat: "asc" },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          include: driverInclude,
        }),
        prisma.trip.count({ where }),
      ]);

      trips = rows;
      total = count;
    }

    const totalPages = Math.max(1, Math.ceil(total / query.limit));

    return NextResponse.json(
      {
        trips,
        pagination: {
          page: query.page,
          limit: query.limit,
          total,
          totalPages,
          hasNextPage: query.page < totalPages,
          hasPrevPage: query.page > 1,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(Role.SUPIR);

    if (user.statusVerifikasi !== StatusVerifikasi.DISETUJUI) {
      throw new ApiError(
        403,
        "Hanya supir dengan status verifikasi DISETUJUI yang boleh memposting perjalanan."
      );
    }

    const rawBody = await parseJsonBody(request);
    const input = createTripSchema.parse(rawBody);

    const trip = await prisma.trip.create({
      data: {
        driverId: user.id,
        titikJemput: input.titikJemput,
        titikTujuan: input.titikTujuan,
        waktuBerangkat: input.waktuBerangkat,
        tarif: input.tarif,
        totalKursi: input.totalKursi,
        kursiTersedia: input.totalKursi,
        status: TripStatus.TERSEDIA,
      },
    });

    return NextResponse.json(
      {
        message: "Perjalanan berhasil diposting.",
        trip,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
