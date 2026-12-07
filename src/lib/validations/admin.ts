import { z } from "zod";

export const driverListQuerySchema = z.object({
  status: z
    .enum(["PENDING", "DISETUJUI", "DITOLAK"], {
      errorMap: () => ({
        message: "Parameter status harus PENDING, DISETUJUI, atau DITOLAK",
      }),
    })
    .optional(),
});

const verifyDecisionEnum = z.enum(["DISETUJUI", "DITOLAK"], {
  errorMap: () => ({
    message: "Status verifikasi harus DISETUJUI atau DITOLAK",
  }),
});

export const driverIdParamSchema = z.coerce
  .number({ invalid_type_error: "ID supir harus berupa angka" })
  .int("ID supir harus bilangan bulat")
  .positive("ID supir tidak valid");

export const verifyDriverBodySchema = z
  .object({
    statusVerifikasi: verifyDecisionEnum.optional(),
    status: verifyDecisionEnum.optional(),
  })
  .refine(
    (data) => data.statusVerifikasi !== undefined || data.status !== undefined,
    {
      message: "Status verifikasi wajib diisi (DISETUJUI atau DITOLAK)",
      path: ["statusVerifikasi"],
    }
  )
  .transform((data) => ({
    statusVerifikasi: (data.statusVerifikasi ?? data.status)!,
  }));
