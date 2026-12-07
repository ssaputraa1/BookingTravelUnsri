import { z } from "zod";

const MAX_IMAGE_DATA_URL_LENGTH = 3_000_000; // ~2.2MB binary image

const imageDataUrlSchema = z
  .string()
  .trim()
  .max(MAX_IMAGE_DATA_URL_LENGTH, "Ukuran foto terlalu besar (maksimal 2MB)")
  .refine((val) => val.startsWith("data:image/"), {
    message: "Format foto tidak valid (harus berupa gambar)",
  });

export const registerSchema = z
  .object({
    nama: z
      .string({ required_error: "Nama wajib diisi" })
      .trim()
      .min(2, "Nama minimal 2 karakter")
      .max(100, "Nama maksimal 100 karakter"),
    email: z
      .string({ required_error: "Email wajib diisi" })
      .trim()
      .toLowerCase()
      .email("Format email tidak valid"),
    password: z
      .string({ required_error: "Password wajib diisi" })
      .min(6, "Password minimal 6 karakter")
      .max(100, "Password maksimal 100 karakter"),
    noHp: z
      .string({ required_error: "Nomor HP wajib diisi" })
      .trim()
      .min(9, "Nomor HP minimal 9 digit")
      .max(20, "Nomor HP maksimal 20 karakter")
      .regex(/^[0-9+]+$/, "Nomor HP hanya boleh berisi angka atau tanda +"),
    role: z.enum(["MAHASISWA", "SUPIR"], {
      errorMap: () => ({
        message: "Role registrasi harus MAHASISWA atau SUPIR",
      }),
    }),
    nim: z
      .string()
      .trim()
      .min(5, "NIM minimal 5 karakter")
      .max(30, "NIM maksimal 30 karakter")
      .nullish()
      .or(z.literal("")),
    fotoKpm: imageDataUrlSchema.nullish().or(z.literal("")),
    fotoKtp: imageDataUrlSchema.nullish().or(z.literal("")),
    spesifikasiMobil: z
      .string()
      .trim()
      .max(300, "Spesifikasi mobil maksimal 300 karakter")
      .nullish()
      .or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (data.role === "MAHASISWA") {
      if (!data.fotoKpm || data.fotoKpm.trim() === "") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["fotoKpm"],
          message: "Foto KPM wajib diunggah untuk pendaftaran Mahasiswa",
        });
      }
    }

    if (data.role === "SUPIR") {
      if (!data.fotoKtp || data.fotoKtp.trim() === "") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["fotoKtp"],
          message: "Foto KTP wajib diunggah untuk pendaftaran Supir",
        });
      }

      if (!data.spesifikasiMobil || data.spesifikasiMobil.trim().length < 5) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["spesifikasiMobil"],
          message:
            "Spesifikasi mobil wajib diisi minimal 5 karakter (mis. Toyota Avanza Putih, BG 1234 AB, 7 kursi)",
        });
      }
    }
  })
  .transform((data) => ({
    nama: data.nama,
    email: data.email,
    password: data.password,
    noHp: data.noHp,
    role: data.role,
    nim: data.role === "MAHASISWA" && data.nim ? data.nim : null,
    fotoKpm: data.role === "MAHASISWA" && data.fotoKpm ? data.fotoKpm : null,
    fotoKtp: data.role === "SUPIR" && data.fotoKtp ? data.fotoKtp : null,
    spesifikasiMobil:
      data.role === "SUPIR" && data.spesifikasiMobil
        ? data.spesifikasiMobil.trim()
        : null,
  }));

export const loginSchema = z.object({
  email: z
    .string({ required_error: "Email wajib diisi" })
    .trim()
    .toLowerCase()
    .email("Format email tidak valid"),
  password: z
    .string({ required_error: "Password wajib diisi" })
    .min(1, "Password wajib diisi"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
