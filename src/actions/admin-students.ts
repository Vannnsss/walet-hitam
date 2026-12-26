"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { verifyFileMagicBytes } from "@/lib/security";

export type StudentDocField =
  | "photo_url"
  | "birth_cert_url"
  | "kk_url"
  | "health_cert_url"
  | "parent_consent_url"
  | "student_statement_url";

const DOC_FIELD_ALLOWED: Record<StudentDocField, string> = {
  photo_url: "photo",
  birth_cert_url: "birth_cert",
  kk_url: "kk",
  health_cert_url: "health_cert",
  parent_consent_url: "parent_consent",
  student_statement_url: "student_statement",
};

const ALLOWED_DOC_MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "application/pdf": "pdf",
};

const manualStudentSchema = z.object({
  registration_number: z.string().trim().max(50).optional().or(z.literal("")),
  full_name: z.string().trim().min(3, "Nama minimal 3 karakter.").max(120),
  nik: z.string().trim().regex(/^[0-9]{16}$/, "NIK wajib 16 digit."),
  gender: z.enum(["putra", "putri"]),
  birth_place: z.string().trim().min(2).max(80),
  birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  phone: z.string().trim().min(8).max(20),
  parent_name: z.string().trim().min(2).max(120),
  parent_phone: z.string().trim().min(8).max(20),
  address: z.string().trim().min(5).max(400),
  school_name: z.string().trim().min(2).max(120),
  education_level: z.enum(["paud_tk", "sd_mi", "smp_mts", "sma_smk_ma", "mahasiswa_umum"]),
  current_belt_id: z.string().uuid(),
  height_cm: z.coerce.number().min(50).max(250).optional(),
  weight_kg: z.coerce.number().min(10).max(200).optional(),
  status: z.enum(["pending", "active", "inactive", "rejected"]).default("active"),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export async function createStudentManualAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const profile = await requireAdmin();
  const parsed = manualStudentSchema.safeParse({
    registration_number: formData.get("registration_number") ?? "",
    full_name: formData.get("full_name"),
    nik: formData.get("nik"),
    gender: formData.get("gender"),
    birth_place: formData.get("birth_place"),
    birth_date: formData.get("birth_date"),
    phone: formData.get("phone"),
    parent_name: formData.get("parent_name"),
    parent_phone: formData.get("parent_phone"),
    address: formData.get("address"),
    school_name: formData.get("school_name"),
    education_level: formData.get("education_level"),
    current_belt_id: formData.get("current_belt_id"),
    height_cm: formData.get("height_cm") || undefined,
    weight_kg: formData.get("weight_kg") || undefined,
    status: formData.get("status") || "active",
    notes: formData.get("notes") ?? "",
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Data siswa tidak valid." };
  }

  // Admin cabang wajib memakai branch_id dari session (abaikan input client)
  let branchId: string | null = null;
  if (profile.role === "super_admin") {
    const rawBranchId = String(formData.get("branch_id") ?? "").trim();
    if (!z.string().uuid().safeParse(rawBranchId).success) {
      return { ok: false, error: "Pilih cabang siswa." };
    }
    branchId = rawBranchId;
  } else {
    branchId = profile.branch_id;
  }

  if (!branchId) {
    return { ok: false, error: "Akun belum terhubung ke cabang aktif." };
  }

  const now = new Date();
  const autoRegNo = `WH-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
    now.getDate(),
  ).padStart(2, "0")}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

  const supabase = await createClient();
  const { error } = await supabase.from("students").insert({
    ...parsed.data,
    branch_id: branchId,
    registration_number: parsed.data.registration_number || autoRegNo,
    notes: parsed.data.notes || null,
  });

  if (error) {
    return {
      ok: false,
      error:
        error.code === "23505"
          ? "No. Induk Periode sudah digunakan siswa lain."
          : `Gagal menambahkan siswa: ${error.message}`,
    };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/students");
  return { ok: true };
}

export async function updateStudentAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const profile = await requireAdmin();
  const studentId = String(formData.get("id") ?? "").trim();
  if (!studentId) return { ok: false, error: "ID siswa tidak valid." };

  const parsed = manualStudentSchema.safeParse({
    registration_number: formData.get("registration_number") ?? "",
    full_name: formData.get("full_name"),
    nik: formData.get("nik"),
    gender: formData.get("gender"),
    birth_place: formData.get("birth_place"),
    birth_date: formData.get("birth_date"),
    phone: formData.get("phone"),
    parent_name: formData.get("parent_name"),
    parent_phone: formData.get("parent_phone"),
    address: formData.get("address"),
    school_name: formData.get("school_name"),
    education_level: formData.get("education_level"),
    current_belt_id: formData.get("current_belt_id"),
    height_cm: formData.get("height_cm") || undefined,
    weight_kg: formData.get("weight_kg") || undefined,
    status: formData.get("status") || "pending",
    notes: formData.get("notes") ?? "",
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Data siswa tidak valid." };
  }

  if (!parsed.data.registration_number) {
    return { ok: false, error: "No. Induk Periode wajib diisi." };
  }

  const supabase = await createClient();
  let query = supabase
    .from("students")
    .update({
      registration_number: parsed.data.registration_number,
      full_name: parsed.data.full_name,
      nik: parsed.data.nik,
      gender: parsed.data.gender,
      birth_place: parsed.data.birth_place,
      birth_date: parsed.data.birth_date,
      phone: parsed.data.phone,
      parent_name: parsed.data.parent_name,
      parent_phone: parsed.data.parent_phone,
      address: parsed.data.address,
      school_name: parsed.data.school_name,
      education_level: parsed.data.education_level,
      current_belt_id: parsed.data.current_belt_id,
      height_cm: parsed.data.height_cm ?? null,
      weight_kg: parsed.data.weight_kg ?? null,
      status: parsed.data.status,
      notes: parsed.data.notes || null,
    })
    .eq("id", studentId);

  if (profile.role !== "super_admin") {
    query = query.eq("branch_id", profile.branch_id ?? "");
  }

  const { error } = await query;

  if (error) {
    return {
      ok: false,
      error:
        error.code === "23505"
          ? "No. Induk Periode sudah digunakan siswa lain."
          : `Gagal memperbarui data siswa: ${error.message}`,
    };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/students");
  revalidatePath(`/admin/students/${studentId}`);
  return { ok: true };
}

export async function updateStudentStatusAction(
  studentId: string,
  status: "pending" | "active" | "inactive" | "rejected",
  notes: string,
): Promise<{ ok: boolean; error?: string }> {
  const profile = await requireAdmin();
  const supabase = await createClient();
  let query = supabase
    .from("students")
    .update({ status, notes: notes.trim() || null })
    .eq("id", studentId);
  if (profile.role !== "super_admin") {
    query = query.eq("branch_id", profile.branch_id ?? "");
  }
  const { error } = await query;

  if (error) return { ok: false, error: "Gagal memperbarui status siswa." };

  revalidatePath("/admin");
  revalidatePath("/admin/students");
  revalidatePath(`/admin/students/${studentId}`);
  return { ok: true };
}

export async function deleteStudentAction(studentId: string): Promise<{ ok: boolean; error?: string }> {
  const profile = await requireAdmin();
  const supabase = await createClient();
  let query = supabase.from("students").delete().eq("id", studentId);
  if (profile.role !== "super_admin") {
    query = query.eq("branch_id", profile.branch_id ?? "");
  }
  const { error } = await query;
  if (error) return { ok: false, error: "Gagal menghapus data siswa." };

  revalidatePath("/admin");
  revalidatePath("/admin/students");
  return { ok: true };
}

export async function getSignedDocumentUrlAction(
  objectPath: string,
): Promise<{ ok: boolean; url?: string; error?: string }> {
  const profile = await requireAdmin();
  if (!objectPath || objectPath.includes("..")) {
    return { ok: false, error: "Path dokumen tidak valid." };
  }
  const admin = createAdminClient();
  if (profile.role !== "super_admin") {
    // Verifikasi kepemilikan path karena createAdminClient() bypass RLS
    const { data: owned } = await admin
      .from("students")
      .select("id")
      .eq("branch_id", profile.branch_id ?? "")
      .or(
        `photo_url.eq.${objectPath},birth_cert_url.eq.${objectPath},kk_url.eq.${objectPath},health_cert_url.eq.${objectPath},parent_consent_url.eq.${objectPath},student_statement_url.eq.${objectPath}`,
      )
      .limit(1)
      .maybeSingle();
    const { data: ownedComp } = owned
      ? { data: owned }
      : await admin
          .from("competition_registrations")
          .select("id, students!inner(branch_id)")
          .eq("students.branch_id", profile.branch_id ?? "")
          .or(
            `health_cert_url.eq.${objectPath},parent_consent_url.eq.${objectPath},payment_proof_url.eq.${objectPath}`,
          )
          .limit(1)
          .maybeSingle();
    if (!ownedComp) {
      return { ok: false, error: "Akses ditolak: berkas bukan milik cabang Anda." };
    }
  }
  const { data, error } = await admin.storage
    .from("student-documents")
    .createSignedUrl(objectPath, 60);

  if (error || !data?.signedUrl) {
    return { ok: false, error: "Gagal membuat Signed URL dokumen." };
  }
  return { ok: true, url: data.signedUrl };
}

export async function getSignedDocumentUrlsBatchAction(
  objectPaths: string[],
): Promise<{ ok: boolean; urls: Record<string, string>; error?: string }> {
  const profile = await requireAdmin();
  const uniquePaths = Array.from(
    new Set(objectPaths.filter((p) => typeof p === "string" && p.length > 0 && !p.includes(".."))),
  );
  if (uniquePaths.length === 0) {
    return { ok: true, urls: {} };
  }
  const admin = createAdminClient();
  let allowedPaths = uniquePaths;
  if (profile.role !== "super_admin") {
    const { data: branchStudents } = await admin
      .from("students")
      .select("photo_url, birth_cert_url, kk_url, health_cert_url, parent_consent_url, student_statement_url")
      .eq("branch_id", profile.branch_id ?? "");
    const pathSet = new Set<string>();
    for (const s of branchStudents ?? []) {
      for (const v of [s.photo_url, s.birth_cert_url, s.kk_url, s.health_cert_url, s.parent_consent_url, s.student_statement_url]) {
        if (typeof v === "string" && v) pathSet.add(v);
      }
    }
    allowedPaths = uniquePaths.filter((p) => pathSet.has(p));
    if (allowedPaths.length === 0) {
      return { ok: true, urls: {} };
    }
  }
  const { data, error } = await admin.storage
    .from("student-documents")
    .createSignedUrls(allowedPaths, 60 * 60 * 24 * 7);

  if (error || !data) {
    return { ok: false, urls: {}, error: "Gagal membuat tautan berkas." };
  }

  const urls: Record<string, string> = {};
  for (const item of data) {
    if (item.path && item.signedUrl) {
      urls[item.path] = item.signedUrl;
    }
  }
  return { ok: true, urls };
}

export async function uploadStudentDocumentAction(
  formData: FormData,
): Promise<{ ok: boolean; path?: string; error?: string }> {
  const profile = await requireAdmin();
  const studentId = String(formData.get("student_id") ?? "").trim();
  const field = String(formData.get("field") ?? "").trim() as StudentDocField;
  const file = formData.get("file");

  if (!studentId || !(field in DOC_FIELD_ALLOWED)) {
    return { ok: false, error: "Parameter berkas tidak valid." };
  }
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Pilih file terlebih dahulu." };
  }
  if (file.size > 2 * 1024 * 1024) {
    return { ok: false, error: "Ukuran file maksimal 2 MB." };
  }
  const ext = ALLOWED_DOC_MIME_EXT[file.type];
  if (!ext) {
    return { ok: false, error: "Format file harus PDF, JPEG, JPG, atau PNG." };
  }
  if (field === "photo_url" && file.type === "application/pdf") {
    return { ok: false, error: "Pas Foto harus berupa gambar JPEG, JPG, atau PNG." };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!verifyFileMagicBytes(buffer, file.type)) {
    return { ok: false, error: "Isi file tidak valid atau tidak sesuai format." };
  }

  const admin = createAdminClient();
  const { data: student } = await admin
    .from("students")
    .select("branch_id, registration_number, photo_url, birth_cert_url, kk_url, health_cert_url, parent_consent_url, student_statement_url")
    .eq("id", studentId)
    .single();

  if (!student) {
    return { ok: false, error: "Data siswa tidak ditemukan." };
  }
  if (profile.role !== "super_admin" && student.branch_id !== profile.branch_id) {
    return { ok: false, error: "Akses ditolak: siswa berasal dari cabang lain." };
  }

  const oldPath = student[field] as string | null;
  const regNo = (student.registration_number as string) || studentId;
  const folder = `${new Date().getFullYear()}/${regNo}`;
  const objectPath = `${folder}/${DOC_FIELD_ALLOWED[field]}-${crypto.randomBytes(4).toString("hex")}.${ext}`;

  const { error: uploadError } = await admin.storage
    .from("student-documents")
    .upload(objectPath, buffer, { contentType: file.type, upsert: false });

  if (uploadError) {
    return { ok: false, error: `Gagal mengunggah berkas: ${uploadError.message}` };
  }

  const { error: dbError } = await admin
    .from("students")
    .update({ [field]: objectPath })
    .eq("id", studentId);

  if (dbError) {
    await admin.storage.from("student-documents").remove([objectPath]);
    return { ok: false, error: `Gagal menyimpan path berkas: ${dbError.message}` };
  }

  if (oldPath) {
    await admin.storage.from("student-documents").remove([oldPath]);
  }

  revalidatePath(`/admin/students/${studentId}`);
  return { ok: true, path: objectPath };
}

export async function deleteStudentDocumentAction(
  studentId: string,
  field: StudentDocField,
): Promise<{ ok: boolean; error?: string }> {
  const profile = await requireAdmin();
  if (!studentId || !(field in DOC_FIELD_ALLOWED)) {
    return { ok: false, error: "Parameter berkas tidak valid." };
  }

  const admin = createAdminClient();
  const { data: student } = await admin
    .from("students")
    .select("branch_id, photo_url, birth_cert_url, kk_url, health_cert_url, parent_consent_url, student_statement_url")
    .eq("id", studentId)
    .single();

  if (!student) {
    return { ok: false, error: "Data siswa tidak ditemukan." };
  }
  if (profile.role !== "super_admin" && student.branch_id !== profile.branch_id) {
    return { ok: false, error: "Akses ditolak: siswa berasal dari cabang lain." };
  }

  const oldPath = student[field] as string | null;
  const { error: dbError } = await admin
    .from("students")
    .update({ [field]: null })
    .eq("id", studentId);

  if (dbError) {
    return { ok: false, error: `Gagal menghapus referensi berkas: ${dbError.message}` };
  }

  if (oldPath) {
    await admin.storage.from("student-documents").remove([oldPath]);
  }

  revalidatePath(`/admin/students/${studentId}`);
  return { ok: true };
}
