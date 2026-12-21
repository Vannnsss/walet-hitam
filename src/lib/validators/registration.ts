import { z } from "zod";

const phoneRegex = /^(\+62|62|0)8[1-9][0-9]{6,12}$/;

export const registrationSchema = z
  .object({
    // Step 1: Data Pribadi
    full_name: z.string().trim().min(3, "Nama lengkap minimal 3 karakter.").max(120),
    nik: z.string().trim().regex(/^[0-9]{16}$/, "NIK wajib 16 digit angka."),
    gender: z.enum(["putra", "putri"], { required_error: "Pilih jenis kelamin." }),
    birth_place: z.string().trim().min(2, "Tempat lahir wajib diisi.").max(80),
    birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal lahir wajib diisi."),
    address: z.string().trim().min(10, "Alamat lengkap minimal 10 karakter.").max(400),
    phone: z
      .string()
      .trim()
      .transform((v) => v.replace(/[\s-]/g, ""))
      .refine((v) => phoneRegex.test(v), "Nomor WhatsApp tidak valid (contoh: 081234567890)."),
    parent_name: z.string().trim().min(3, "Nama orang tua / wali minimal 3 karakter.").max(120),
    parent_phone: z
      .string()
      .trim()
      .transform((v) => v.replace(/[\s-]/g, ""))
      .refine((v) => phoneRegex.test(v), "Nomor WA orang tua tidak valid."),
    school_name: z.string().trim().min(2, "Asal sekolah / instansi wajib diisi.").max(120),
    education_level: z.enum(["paud_tk", "sd_mi", "smp_mts", "sma_smk_ma", "mahasiswa_umum"]),

    // Step 2: Cabang, Silat, Fisik & Lomba
    branch_id: z.string().uuid("Pilih cabang pendaftaran."),
    registration_type: z.enum(["siswa", "lomba", "keduanya"]),
    current_belt_id: z.string().uuid("Pilih tingkatan sabuk."),
    height_cm: z.coerce.number().min(50, "Tinggi badan minimal 50 cm.").max(250, "Tinggi badan maksimal 250 cm."),
    weight_kg: z.coerce.number().min(10, "Berat badan minimal 10 kg.").max(200, "Berat badan maksimal 200 kg."),
    competition_id: z.string().uuid().optional().or(z.literal("")),
    category: z.enum(["tanding", "tunggal", "ganda", "regu", "solo_kreatif"]).optional().or(z.literal("")),
    sub_category: z.string().max(60).optional().or(z.literal("")),
    weight_class: z.string().max(80).optional().or(z.literal("")),
  })
  .superRefine((val, ctx) => {
    const needsComp = val.registration_type === "lomba" || val.registration_type === "keduanya";
    if (!needsComp) return;

    if (!val.competition_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["competition_id"],
        message: "Pilih event lomba yang akan diikuti.",
      });
    }
    if (!val.category) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["category"],
        message: "Pilih kategori pertandingan (Tanding / Seni).",
      });
    }
    if (val.category === "tanding" && !val.weight_class) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["weight_class"],
        message: "Pilih kelas berat badan untuk kategori Tanding.",
      });
    }
    if (val.category === "tunggal" && !val.sub_category) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["sub_category"],
        message: "Pilih sub-kategori Tunggal.",
      });
    }
  });

export type RegistrationInput = z.infer<typeof registrationSchema>;
