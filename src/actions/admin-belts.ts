"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireSuperAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const beltSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  name: z.string().trim().min(2, "Nama sabuk minimal 2 karakter.").max(60),
  level_order: z.coerce.number().int().min(1, "Urutan minimal 1."),
  color_hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Kode warna hex tidak valid (contoh: #DC2626)."),
  min_months: z.coerce.number().int().min(0),
  description: z.string().trim().max(240).optional().or(z.literal("")),
});

const promoteSchema = z.object({
  student_id: z.string().uuid("Pilih siswa."),
  to_belt_id: z.string().uuid("Pilih sabuk tujuan."),
  promoted_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal ujian wajib diisi."),
  examiner_name: z.string().trim().min(2, "Nama penguji wajib diisi.").max(120),
  notes: z.string().trim().max(300).optional().or(z.literal("")),
});

export async function saveBeltAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  await requireSuperAdmin();
  const parsed = beltSchema.safeParse({
    id: formData.get("id") ?? "",
    name: formData.get("name"),
    level_order: formData.get("level_order"),
    color_hex: formData.get("color_hex"),
    min_months: formData.get("min_months") ?? 6,
    description: formData.get("description") ?? "",
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Data sabuk tidak valid." };
  }

  const { id, ...rest } = parsed.data;
  const supabase = await createClient();
  const payload = { ...rest, description: rest.description || null };

  const { error } = id
    ? await supabase.from("belts").update(payload).eq("id", id)
    : await supabase.from("belts").insert(payload);

  if (error) {
    return {
      ok: false,
      error: error.code === "23505" ? "Nama atau urutan sabuk sudah digunakan." : "Gagal menyimpan sabuk.",
    };
  }

  revalidatePath("/admin/belts");
  revalidatePath("/daftar");
  return { ok: true };
}

export async function deleteBeltAction(id: string): Promise<{ ok: boolean; error?: string }> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("belts").delete().eq("id", id);
  if (error) {
    return { ok: false, error: "Sabuk tidak bisa dihapus karena masih digunakan oleh data siswa." };
  }
  revalidatePath("/admin/belts");
  return { ok: true };
}

export async function promoteStudentBeltAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const parsed = promoteSchema.safeParse({
    student_id: formData.get("student_id"),
    to_belt_id: formData.get("to_belt_id"),
    promoted_at: formData.get("promoted_at"),
    examiner_name: formData.get("examiner_name"),
    notes: formData.get("notes") ?? "",
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Data UKT tidak valid." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("promote_student_belt", {
    p_student_id: parsed.data.student_id,
    p_to_belt_id: parsed.data.to_belt_id,
    p_promoted_at: parsed.data.promoted_at,
    p_examiner_name: parsed.data.examiner_name,
    p_notes: parsed.data.notes || null,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/belts");
  revalidatePath("/admin/students");
  revalidatePath(`/admin/students/${parsed.data.student_id}`);
  return { ok: true };
}

export async function deleteBeltHistoryAction(id: string): Promise<{ ok: boolean; error?: string }> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("belt_histories").delete().eq("id", id);
  if (error) return { ok: false, error: "Gagal menghapus riwayat UKT." };
  revalidatePath("/admin/belts");
  return { ok: true };
}
