import { z } from "zod";

export const createWithdrawalSchema = z.object({
  jumlah: z.coerce
    .number({
      required_error: "Jumlah penarikan wajib diisi",
      invalid_type_error: "Jumlah penarikan harus berupa angka",
    })
    .int("Jumlah penarikan harus bilangan bulat")
    .positive("Jumlah penarikan minimal Rp1"),
});

export const withdrawalIdParamSchema = z.coerce
  .number({ invalid_type_error: "ID penarikan harus berupa angka" })
  .int("ID penarikan harus bilangan bulat")
  .positive("ID penarikan tidak valid");

export const processWithdrawalSchema = z.object({
  status: z.enum(["DISETUJUI", "DITOLAK"], {
    errorMap: () => ({
      message: "Status pemrosesan harus DISETUJUI atau DITOLAK",
    }),
  }),
});

export const adminWithdrawalsQuerySchema = z.object({
  status: z.enum(["DIAJUKAN", "DISETUJUI", "DITOLAK"]).optional(),
});

export const adminKeuanganQuerySchema = z.object({
  tanggal: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
    .optional(),
  driverId: z.coerce
    .number({ invalid_type_error: "ID supir harus berupa angka" })
    .int("ID supir harus bilangan bulat")
    .positive("ID supir tidak valid")
    .optional(),
  status: z
    .enum([
      "MENUNGGU_BAYAR",
      "LUNAS",
      "SELESAI",
      "DIBATALKAN",
      "KEDALUWARSA",
    ])
    .optional(),
});
