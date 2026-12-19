"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireSuperAdmin } from "@/lib/auth";
import { createAdminClient, createClient } from "@/lib/supabase/server";

const manualStudentSchema = z.object({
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
});

export async function createStudentManualAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const parsed = manualStudentSchema.safeParse({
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
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Data siswa tidak valid." };
  }

  const now = new Date();
  const regNo = `SH-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
    now.getDate(),
  ).padStart(2, "0")}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

  const supabase = await createClient();
  const { error } = await supabase.from("students").insert({
    ...parsed.data,
    registration_number: regNo,
  });

  if (error) return { ok: false, error: "Gagal menambahkan siswa." };

  revalidatePath("/admin");
  revalidatePath("/admin/students");
  return { ok: true };
}

export async function updateStudentStatusAction(
  studentId: string,
  status: "pending" | "active" | "inactive" | "rejected",
  notes: string,
): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase
    .from("students")
    .update({ status, notes: notes.trim() || null })
    .eq("id", studentId);

  if (error) return { ok: false, error: "Gagal memperbarui status siswa." };

  revalidatePath("/admin");
  revalidatePath("/admin/students");
  revalidatePath(`/admin/students/${studentId}`);
  return { ok: true };
}

export async function deleteStudentAction(studentId: string): Promise<{ ok: boolean; error?: string }> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("students").delete().eq("id", studentId);
  if (error) return { ok: false, error: "Gagal menghapus data siswa." };

  revalidatePath("/admin");
  revalidatePath("/admin/students");
  return { ok: true };
}

export async function getSignedDocumentUrlAction(
  objectPath: string,
): Promise<{ ok: boolean; url?: string; error?: string }> {
  await requireAdmin();
  if (!objectPath || objectPath.includes("..")) {
    return { ok: false, error: "Path dokumen tidak valid." };
  }
  const admin = createAdminClient();
  const { data, error } = await admin.storage
    .from("student-documents")
    .createSignedUrl(objectPath, 60);

  if (error || !data?.signedUrl) {
    return { ok: false, error: "Gagal membuat Signed URL dokumen." };
  }
  return { ok: true, url: data.signedUrl };
}
