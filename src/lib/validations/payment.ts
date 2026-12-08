import { z } from "zod";

export const bookingIdParamSchema = z.object({
  bookingId: z.coerce
    .number({ invalid_type_error: "ID booking harus berupa angka" })
    .int("ID booking harus bilangan bulat")
    .positive("ID booking tidak valid"),
});

export const paymentIdParamSchema = z.object({
  id: z.coerce
    .number({ invalid_type_error: "ID pembayaran harus berupa angka" })
    .int("ID pembayaran harus bilangan bulat")
    .positive("ID pembayaran tidak valid"),
});
