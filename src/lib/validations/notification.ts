import { z } from "zod";

export const notificationIdParamSchema = z.coerce
  .number({ invalid_type_error: "ID notifikasi harus berupa angka" })
  .int("ID notifikasi harus bilangan bulat")
  .positive("ID notifikasi tidak valid");
