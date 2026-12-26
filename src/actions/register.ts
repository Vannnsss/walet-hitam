"use server";

import crypto from "node:crypto";
import { createAdminClient } from "@/lib/supabase/server";
import { registrationSchema } from "@/lib/validators/registration";
import { AGE_GROUP_LABELS, CATEGORY_LABELS, getIpsiAgeGroup } from "@/lib/ipsi";
import {
  checkRateLimit,
  getClientIp,
  isBotHoneypot,
  verifyFileMagicBytes,
} from "@/lib/security";

export interface ExistingStudentPrefill {
  id: string;
  registration_number: string;
  full_name: string;
  nik: string;
  gender: "putra" | "putri";
  birth_place: string;
  birth_date: string;
  address: string;
  phone: string;
  parent_name: string;
  parent_phone: string;
  school_name: string;
  education_level: "paud_tk" | "sd_mi" | "smp_mts" | "sma_smk_ma" | "mahasiswa_umum";
  branch_id: string | null;
  current_belt_id: string;
  height_cm: number | null;
  weight_kg: number | null;
  docs: {
    photo: boolean;
    birth_cert: boolean;
    kk: boolean;
    health_cert: boolean;
    parent_consent: boolean;
    student_statement: boolean;
  };
}

/**
 * Cari data pribadi siswa untuk autofill form Daftar Lomba.
 * Wajib cocok persis NIK (16 digit) + Tanggal Lahir agar tidak bisa di-enumerate.
 * Path dokumen privat TIDAK dikembalikan ke client — hanya boolean ketersediaan.
 */
export async function lookupStudentForCompetitionAction(
  nik: string,
  birthDate: string,
): Promise<{ ok: boolean; student?: ExistingStudentPrefill; error?: string }> {
  const cleanNik = nik.trim();
  const cleanBirth = birthDate.trim();
  if (!/^[0-9]{16}$/.test(cleanNik)) {
    return { ok: false, error: "NIK wajib 16 digit angka." };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanBirth)) {
    return { ok: false, error: "Tanggal lahir wajib diisi." };
  }

  const ip = await getClientIp();
  const rl = checkRateLimit(`lookup:${ip}`, 10, 10 * 60 * 1000);
  if (!rl.allowed) {
    return {
      ok: false,
      error: `Terlalu banyak percobaan pencarian. Coba lagi dalam ${rl.retryAfterSec} detik.`,
    };
  }

  let supabase;
  try {
    supabase = createAdminClient();
  } catch {
    return { ok: false, error: "Konfigurasi server Supabase belum lengkap." };
  }

  const { data, error } = await supabase
    .from("students")
    .select(
      "id, registration_number, full_name, nik, gender, birth_place, birth_date, address, phone, parent_name, parent_phone, school_name, education_level, branch_id, current_belt_id, height_cm, weight_kg, photo_url, birth_cert_url, kk_url, health_cert_url, parent_consent_url, student_statement_url",
    )
    .eq("nik", cleanNik)
    .eq("birth_date", cleanBirth)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    return { ok: false, error: "Gagal memeriksa data siswa." };
  }
  if (!data) {
    return { ok: false, error: "Data siswa dengan NIK dan tanggal lahir tersebut belum ditemukan." };
  }

  return {
    ok: true,
    student: {
      id: data.id as string,
      registration_number: data.registration_number as string,
      full_name: data.full_name as string,
      nik: data.nik as string,
      gender: data.gender as "putra" | "putri",
      birth_place: data.birth_place as string,
      birth_date: data.birth_date as string,
      address: data.address as string,
      phone: data.phone as string,
      parent_name: data.parent_name as string,
      parent_phone: data.parent_phone as string,
      school_name: data.school_name as string,
      education_level: data.education_level as ExistingStudentPrefill["education_level"],
      branch_id: (data.branch_id as string | null) ?? null,
      current_belt_id: data.current_belt_id as string,
      height_cm: data.height_cm as number | null,
      weight_kg: data.weight_kg as number | null,
      docs: {
        photo: Boolean(data.photo_url),
        birth_cert: Boolean(data.birth_cert_url),
        kk: Boolean(data.kk_url),
        health_cert: Boolean(data.health_cert_url),
        parent_consent: Boolean(data.parent_consent_url),
        student_statement: Boolean(data.student_statement_url),
      },
    },
  };
}

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "application/pdf": "pdf",
};

export interface RegisterActionResult {
  ok: boolean;
  error?: string;
  receipt?: {
    registrationNumber: string;
    fullName: string;
    registrationType: string;
    ageGroupLabel: string;
    competitionTitle?: string;
    categoryLabel?: string;
    weightClass?: string;
  };
}

function generateRegistrationNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `WH-${y}${m}${d}-${rand}`;
}

export async function submitRegistrationAction(formData: FormData): Promise<RegisterActionResult> {
  if (isBotHoneypot(formData)) {
    return { ok: false, error: "Permintaan ditolak oleh filter keamanan." };
  }

  const ip = await getClientIp();
  const rl = checkRateLimit(`register:${ip}`, 5, 10 * 60 * 1000);
  if (!rl.allowed) {
    return {
      ok: false,
      error: `Terlalu banyak pengiriman pendaftaran. Coba lagi dalam ${rl.retryAfterSec} detik.`,
    };
  }

  const parsed = registrationSchema.safeParse({
    full_name: formData.get("full_name"),
    nik: formData.get("nik"),
    gender: formData.get("gender"),
    birth_place: formData.get("birth_place"),
    birth_date: formData.get("birth_date"),
    address: formData.get("address"),
    phone: formData.get("phone"),
    parent_name: formData.get("parent_name"),
    parent_phone: formData.get("parent_phone"),
    school_name: formData.get("school_name"),
    education_level: formData.get("education_level"),
    branch_id: formData.get("branch_id"),
    registration_type: formData.get("registration_type"),
    current_belt_id: formData.get("current_belt_id"),
    height_cm: formData.get("height_cm"),
    weight_kg: formData.get("weight_kg"),
    competition_id: formData.get("competition_id") ?? "",
    category: formData.get("category") ?? "",
    sub_category: formData.get("sub_category") ?? "",
    weight_class: formData.get("weight_class") ?? "",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data pendaftaran belum valid.",
    };
  }

  const data = parsed.data;
  const needsCompetition = data.registration_type === "lomba" || data.registration_type === "keduanya";
  const existingStudentIdRaw = String(formData.get("existing_student_id") ?? "").trim();

  let supabase;
  try {
    supabase = createAdminClient();
  } catch {
    return {
      ok: false,
      error: "Konfigurasi server Supabase belum lengkap. Hubungi administrator.",
    };
  }

  // Validasi cabang ada dan aktif di server
  const { data: branchRow } = await supabase
    .from("branches")
    .select("id, is_active")
    .eq("id", data.branch_id)
    .maybeSingle();

  if (!branchRow || !branchRow.is_active) {
    return {
      ok: false,
      error: "Cabang yang dipilih tidak ditemukan atau sedang nonaktif.",
    };
  }

  // Verifikasi ulang siswa existing di server (nik + birth_date wajib cocok)
  interface ExistingStudentRow {
    id: string;
    registration_number: string;
    photo_url: string | null;
    birth_cert_url: string | null;
    kk_url: string | null;
    health_cert_url: string | null;
    parent_consent_url: string | null;
    student_statement_url: string | null;
  }
  let existingStudent: ExistingStudentRow | null = null;

  if (existingStudentIdRaw && needsCompetition) {
    const { data: found } = await supabase
      .from("students")
      .select("id, registration_number, photo_url, birth_cert_url, kk_url, health_cert_url, parent_consent_url, student_statement_url")
      .eq("id", existingStudentIdRaw)
      .eq("nik", data.nik)
      .eq("birth_date", data.birth_date)
      .maybeSingle();

    if (found) {
      existingStudent = found as ExistingStudentRow;
    }
  }

  // Seluruh berkas persyaratan bersifat opsional
  const fileFields = [
    { key: "photo", required: false, label: "Pas Foto 3x4" },
    { key: "birth_cert", required: false, label: "Akta Kelahiran" },
    { key: "kk", required: false, label: "Kartu Keluarga / KTP / KIA" },
    { key: "health_cert", required: false, label: "Sertifikat" },
    { key: "parent_consent", required: false, label: "Surat Izin Orang Tua" },
    { key: "payment_proof", required: false, label: "Bukti Pembayaran" },
    { key: "student_statement", required: false, label: "Surat Pernyataan Siswa" },
  ] as const;

  const validatedFiles: { key: (typeof fileFields)[number]["key"]; file: File; ext: string }[] = [];

  for (const field of fileFields) {
    const raw = formData.get(field.key);
    const isFile = raw instanceof File && raw.size > 0;
    if (!isFile) {
      if (field.required) {
        return { ok: false, error: `${field.label} wajib diunggah.` };
      }
      continue;
    }
    if (raw.size > MAX_UPLOAD_BYTES) {
      return { ok: false, error: `Ukuran ${field.label} melebihi batas 2 MB.` };
    }
    const ext = ALLOWED_MIME_EXT[raw.type];
    if (!ext) {
      return {
        ok: false,
        error:
          field.key === "photo"
            ? "Pas Foto 3x4 harus berupa gambar JPEG, JPG, atau PNG."
            : `Format ${field.label} harus PDF, JPEG, JPG, atau PNG.`,
      };
    }
    if (field.key === "photo" && raw.type === "application/pdf") {
      return { ok: false, error: "Pas Foto 3x4 harus berupa gambar (JPEG, JPG, atau PNG)." };
    }
    validatedFiles.push({ key: field.key, file: raw, ext });
  }

  // Hitung ulang golongan usia di server (anti-spoofing)
  let compRefDate = new Date();
  let competitionTitle: string | undefined;

  if (needsCompetition && data.competition_id) {
    const { data: comp } = await supabase
      .from("competitions")
      .select("id, title, start_date, status")
      .eq("id", data.competition_id)
      .single();

    if (!comp || comp.status !== "open") {
      return { ok: false, error: "Event lomba tidak ditemukan atau sudah ditutup." };
    }
    competitionTitle = comp.title;
    compRefDate = new Date(comp.start_date);
  }

  const ageGroup = getIpsiAgeGroup(data.birth_date, compRefDate);
  if (!ageGroup) {
    return { ok: false, error: "Tanggal lahir tidak valid." };
  }

  const registrationNumber = existingStudent?.registration_number ?? generateRegistrationNumber();
  const folder = `${new Date().getFullYear()}/${registrationNumber}`;
  const uploadedPaths: string[] = [];
  const pathMap: Record<string, string> = {};

  try {
    for (const item of validatedFiles) {
      const objectPath = `${folder}/${item.key}-${crypto.randomBytes(4).toString("hex")}.${item.ext}`;
      const buffer = Buffer.from(await item.file.arrayBuffer());
      if (!verifyFileMagicBytes(buffer, item.file.type)) {
        throw new Error(`Isi file ${item.key} tidak sesuai format (${item.file.type}).`);
      }
      const { error: uploadError } = await supabase.storage
        .from("student-documents")
        .upload(objectPath, buffer, {
          contentType: item.file.type,
          upsert: false,
        });

      if (uploadError) {
        throw new Error(`Gagal mengunggah ${item.key}: ${uploadError.message}`);
      }

      uploadedPaths.push(objectPath);
      pathMap[item.key] = objectPath;
    }

    let studentId: string;

    if (existingStudent) {
      studentId = existingStudent.id;
      const updatePayload: Record<string, unknown> = {
        full_name: data.full_name,
        gender: data.gender,
        birth_place: data.birth_place,
        phone: data.phone,
        parent_name: data.parent_name,
        parent_phone: data.parent_phone,
        address: data.address,
        school_name: data.school_name,
        education_level: data.education_level,
        current_belt_id: data.current_belt_id,
        height_cm: data.height_cm,
        weight_kg: data.weight_kg,
      };
      if (pathMap.photo) updatePayload.photo_url = pathMap.photo;
      if (pathMap.birth_cert) updatePayload.birth_cert_url = pathMap.birth_cert;
      if (pathMap.kk) updatePayload.kk_url = pathMap.kk;
      if (pathMap.health_cert) updatePayload.health_cert_url = pathMap.health_cert;
      if (pathMap.parent_consent) updatePayload.parent_consent_url = pathMap.parent_consent;
      if (pathMap.student_statement) updatePayload.student_statement_url = pathMap.student_statement;

      const { error: updateErr } = await supabase
        .from("students")
        .update(updatePayload)
        .eq("id", studentId);
      if (updateErr) {
        throw new Error(`Gagal memperbarui data siswa: ${updateErr.message}`);
      }
    } else {
      // Cegah duplikasi NIK untuk pendaftaran siswa baru
      const { data: dupNik } = await supabase
        .from("students")
        .select("id")
        .eq("nik", data.nik)
        .limit(1)
        .maybeSingle();

      if (dupNik) {
        throw new Error(
          needsCompetition
            ? "NIK ini sudah terdaftar. Gunakan fitur 'Cari Data' di atas untuk mengisi otomatis."
            : "NIK ini sudah terdaftar sebelumnya.",
        );
      }

      // Siswa baru wajib mulai dari sabuk urutan pertama (level_order terkecil)
      let assignedBeltId = data.current_belt_id;
      if (data.registration_type === "siswa") {
        const { data: firstBelt, error: beltErr } = await supabase
          .from("belts")
          .select("id")
          .order("level_order", { ascending: true })
          .limit(1)
          .single();
        if (beltErr || !firstBelt) {
          throw new Error("Master data sabuk tingkat pertama belum tersedia.");
        }
        assignedBeltId = firstBelt.id as string;
      }

      const { data: student, error: studentError } = await supabase
        .from("students")
        .insert({
          registration_number: registrationNumber,
          full_name: data.full_name,
          nik: data.nik,
          gender: data.gender,
          birth_place: data.birth_place,
          birth_date: data.birth_date,
          phone: data.phone,
          parent_name: data.parent_name,
          parent_phone: data.parent_phone,
          address: data.address,
          school_name: data.school_name,
          education_level: data.education_level,
          branch_id: data.branch_id,
          current_belt_id: assignedBeltId,
          height_cm: data.height_cm,
          weight_kg: data.weight_kg,
          photo_url: pathMap.photo ?? null,
          birth_cert_url: pathMap.birth_cert ?? null,
          kk_url: pathMap.kk ?? null,
          health_cert_url: pathMap.health_cert ?? null,
          parent_consent_url: pathMap.parent_consent ?? null,
          student_statement_url: pathMap.student_statement ?? null,
          status: "pending",
        })
        .select("id")
        .single();

      if (studentError || !student) {
        throw new Error(`Gagal menyimpan data pendaftaran siswa: ${studentError?.message ?? "unknown error"}`);
      }
      studentId = student.id;
    }

    if (needsCompetition && data.competition_id && data.category) {
      const { error: compRegError } = await supabase.from("competition_registrations").insert({
        competition_id: data.competition_id,
        student_id: studentId,
        age_group: ageGroup,
        category: data.category,
        sub_category: data.sub_category || null,
        weight_class: data.category === "tanding" ? data.weight_class || null : null,
        recorded_weight_kg: data.weight_kg,
        health_cert_url: pathMap.health_cert ?? existingStudent?.health_cert_url ?? null,
        parent_consent_url: pathMap.parent_consent ?? existingStudent?.parent_consent_url ?? null,
        payment_proof_url: pathMap.payment_proof ?? null,
        verification_status: "pending",
        medal: "none",
      });

      if (compRegError) {
        if (!existingStudent) {
          await supabase.from("students").delete().eq("id", studentId);
        }
        throw new Error(
          compRegError.code === "23505"
            ? "Siswa ini sudah terdaftar pada event dan kategori yang sama."
            : `Gagal menyimpan pendaftaran lomba: ${compRegError.message}`,
        );
      }
    }

    return {
      ok: true,
      receipt: {
        registrationNumber,
        fullName: data.full_name,
        registrationType: data.registration_type,
        ageGroupLabel: AGE_GROUP_LABELS[ageGroup],
        competitionTitle,
        categoryLabel: data.category ? CATEGORY_LABELS[data.category] : undefined,
        weightClass: data.category === "tanding" ? data.weight_class || undefined : undefined,
      },
    };
  } catch (err) {
    if (uploadedPaths.length > 0) {
      await supabase.storage.from("student-documents").remove(uploadedPaths);
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Terjadi kesalahan saat memproses pendaftaran.",
    };
  }
}
