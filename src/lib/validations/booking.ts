import { z } from "zod";
import { CONFIG } from "@/lib/config";

export const createBookingSchema = z.object({
  tripId: z.coerce
    .number({
      required_error: "ID perjalanan wajib diisi",
      invalid_type_error: "ID perjalanan harus berupa angka",
    })
    .int("ID perjalanan harus bilangan bulat")
    .positive("ID perjalanan tidak valid"),
  jumlahKursi: z.coerce
    .number({
      required_error: "Jumlah kursi wajib diisi",
      invalid_type_error: "Jumlah kursi harus berupa angka",
    })
    .int("Jumlah kursi harus bilangan bulat")
    .min(1, "Minimal memesan 1 kursi")
    .refine((val) => val <= CONFIG.MAX_SEATS_PER_BOOKING, {
      message: `Maksimal memesan ${CONFIG.MAX_SEATS_PER_BOOKING} kursi per booking`,
    }),
  titikJemputPenumpang: z
    .string({ required_error: "Titik jemput penumpang wajib diisi" })
    .trim()
    .min(3, "Titik jemput penumpang minimal 3 karakter")
    .max(200, "Titik jemput penumpang maksimal 200 karakter"),
});

export const bookingIdParamSchema = z.coerce
  .number({ invalid_type_error: "ID booking harus berupa angka" })
  .int("ID booking harus bilangan bulat")
  .positive("ID booking tidak valid");

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
