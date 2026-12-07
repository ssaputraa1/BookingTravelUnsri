import { z } from "zod";

export const tripIdParamSchema = z.coerce
  .number({ invalid_type_error: "ID perjalanan harus berupa angka" })
  .int("ID perjalanan harus bilangan bulat")
  .positive("ID perjalanan tidak valid");

export const createTripSchema = z.object({
  titikJemput: z
    .string({ required_error: "Titik jemput wajib diisi" })
    .trim()
    .min(2, "Titik jemput minimal 2 karakter")
    .max(150, "Titik jemput maksimal 150 karakter"),
  titikTujuan: z
    .string({ required_error: "Titik tujuan wajib diisi" })
    .trim()
    .min(2, "Titik tujuan minimal 2 karakter")
    .max(150, "Titik tujuan maksimal 150 karakter"),
  waktuBerangkat: z.coerce
    .date({
      required_error: "Waktu berangkat wajib diisi",
      invalid_type_error: "Format waktu berangkat tidak valid",
    })
    .refine((date) => date.getTime() > Date.now(), {
      message: "Waktu berangkat harus berada di masa depan",
    }),
  tarif: z.coerce
    .number({
      required_error: "Tarif wajib diisi",
      invalid_type_error: "Tarif harus berupa angka",
    })
    .int("Tarif harus bilangan bulat")
    .min(1000, "Tarif minimal Rp1.000")
    .max(1000000, "Tarif maksimal Rp1.000.000"),
  totalKursi: z.coerce
    .number({
      required_error: "Total kursi wajib diisi",
      invalid_type_error: "Total kursi harus berupa angka",
    })
    .int("Total kursi harus bilangan bulat")
    .min(1, "Total kursi minimal 1")
    .max(20, "Total kursi maksimal 20"),
});

export const updateTripSchema = z
  .object({
    titikJemput: z
      .string()
      .trim()
      .min(2, "Titik jemput minimal 2 karakter")
      .max(150, "Titik jemput maksimal 150 karakter")
      .optional(),
    titikTujuan: z
      .string()
      .trim()
      .min(2, "Titik tujuan minimal 2 karakter")
      .max(150, "Titik tujuan maksimal 150 karakter")
      .optional(),
    waktuBerangkat: z.coerce
      .date({ invalid_type_error: "Format waktu berangkat tidak valid" })
      .refine((date) => date.getTime() > Date.now(), {
        message: "Waktu berangkat harus berada di masa depan",
      })
      .optional(),
    tarif: z.coerce
      .number({ invalid_type_error: "Tarif harus berupa angka" })
      .int("Tarif harus bilangan bulat")
      .min(1000, "Tarif minimal Rp1.000")
      .max(1000000, "Tarif maksimal Rp1.000.000")
      .optional(),
    totalKursi: z.coerce
      .number({ invalid_type_error: "Total kursi harus berupa angka" })
      .int("Total kursi harus bilangan bulat")
      .min(1, "Total kursi minimal 1")
      .max(20, "Total kursi maksimal 20")
      .optional(),
    status: z
      .literal("DIBATALKAN", {
        errorMap: () => ({
          message:
            "Pada endpoint ini field status hanya dapat diisi DIBATALKAN untuk membatalkan perjalanan",
        }),
      })
      .optional(),
  })
  .refine(
    (data) =>
      data.titikJemput !== undefined ||
      data.titikTujuan !== undefined ||
      data.waktuBerangkat !== undefined ||
      data.tarif !== undefined ||
      data.totalKursi !== undefined ||
      data.status !== undefined,
    {
      message: "Minimal satu perubahan data perjalanan harus dikirimkan",
    }
  );

export const updateTripStatusSchema = z.object({
  status: z.enum(["PENUH", "SELESAI"], {
    errorMap: () => ({
      message: "Status perjalanan hanya dapat diubah ke PENUH atau SELESAI",
    }),
  }),
});

const hhMmRegex = /^([01]?\d|2[0-3]):([0-5]\d)$/;

export function parseHhMmToMinutes(value: string): number {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}

export function normalizeHhMm(value: string): string {
  const [h, m] = value.split(":");
  return `${h.padStart(2, "0")}:${m.padStart(2, "0")}`;
}

export const tripSearchQuerySchema = z
  .object({
    titikJemput: z.string().trim().max(150).optional(),
    titikTujuan: z.string().trim().max(150).optional(),
    tanggal: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
      .optional(),
    jamMulai: z
      .string()
      .trim()
      .regex(hhMmRegex, "Format jamMulai harus HH:mm (00:00 - 23:59)")
      .transform(normalizeHhMm)
      .optional(),
    jamSelesai: z
      .string()
      .trim()
      .regex(hhMmRegex, "Format jamSelesai harus HH:mm (00:00 - 23:59)")
      .transform(normalizeHhMm)
      .optional(),
    page: z.coerce
      .number({ invalid_type_error: "Parameter page harus berupa angka" })
      .int("Parameter page harus bilangan bulat")
      .min(1, "Parameter page minimal 1")
      .default(1),
    limit: z.coerce
      .number({ invalid_type_error: "Parameter limit harus berupa angka" })
      .int("Parameter limit harus bilangan bulat")
      .min(1, "Parameter limit minimal 1")
      .max(50, "Parameter limit maksimal 50")
      .default(5),
  })
  .refine(
    (data) => {
      if (data.jamMulai && data.jamSelesai) {
        return (
          parseHhMmToMinutes(data.jamMulai) <=
          parseHhMmToMinutes(data.jamSelesai)
        );
      }
      return true;
    },
    {
      message: "jamMulai tidak boleh lebih besar dari jamSelesai",
      path: ["jamMulai"],
    }
  );
