"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSuperAdmin } from "@/lib/auth";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/database";

const createUserSchema = z
  .object({
    full_name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(120),
    email: z.string().trim().email("Format email tidak valid."),
    password: z.string().min(8, "Password minimal 8 karakter."),
    role: z.enum(["super_admin", "admin", "student"]),
    branch_id: z.string().uuid().optional().or(z.literal("")),
  })
  .superRefine((val, ctx) => {
    if (val.role === "admin" && !val.branch_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["branch_id"],
        message: "Pilih cabang untuk akun Web Admin Cabang.",
      });
    }
  });

export async function createUserAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  await requireSuperAdmin();
  const parsed = createUserSchema.safeParse({
    full_name: formData.get("full_name"),
    email: formData.get("email"),
    password: formData.get("password"),
    role: formData.get("role"),
    branch_id: formData.get("branch_id") ?? "",
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Data user tidak valid." };
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return { ok: false, error: "SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi." };
  }

  const branchId = parsed.data.role === "admin" ? parsed.data.branch_id || null : null;
  if (branchId) {
    const { data: br } = await admin
      .from("branches")
      .select("id, is_active")
      .eq("id", branchId)
      .maybeSingle();
    if (!br || !br.is_active) {
      return { ok: false, error: "Cabang yang dipilih tidak ditemukan atau tidak aktif." };
    }
  }

  const { data, error } = await admin.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: { full_name: parsed.data.full_name },
  });

  if (error || !data.user) {
    return { ok: false, error: error?.message ?? "Gagal membuat akun user." };
  }

  const { error: profileError } = await admin
    .from("profiles")
    .update({
      full_name: parsed.data.full_name,
      role: parsed.data.role,
      branch_id: branchId,
      is_active: true,
    })
    .eq("id", data.user.id);

  if (profileError) {
    return { ok: false, error: "Akun dibuat, namun gagal mengatur role/cabang profil." };
  }

  revalidatePath("/admin/users");
  return { ok: true };
}

export async function updateUserBranchAction(
  userId: string,
  branchId: string,
): Promise<{ ok: boolean; error?: string }> {
  await requireSuperAdmin();
  const cleanBranchId = branchId.trim() || null;

  const supabase = await createClient();
  if (cleanBranchId) {
    const { data: br } = await supabase
      .from("branches")
      .select("id, is_active")
      .eq("id", cleanBranchId)
      .maybeSingle();
    if (!br) return { ok: false, error: "Cabang tidak ditemukan." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ branch_id: cleanBranchId })
    .eq("id", userId);
  if (error) return { ok: false, error: "Gagal mengubah cabang user." };

  revalidatePath("/admin/users");
  return { ok: true };
}

export async function updateUserRoleAction(userId: string, role: UserRole): Promise<{ ok: boolean; error?: string }> {
  const me = await requireSuperAdmin();
  if (me.id === userId && role !== "super_admin") {
    return { ok: false, error: "Tidak dapat menurunkan role akun Anda sendiri." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ role }).eq("id", userId);
  if (error) return { ok: false, error: "Gagal mengubah role user." };

  revalidatePath("/admin/users");
  return { ok: true };
}

export async function toggleUserActiveAction(userId: string, isActive: boolean): Promise<{ ok: boolean; error?: string }> {
  const me = await requireSuperAdmin();
  if (me.id === userId && !isActive) {
    return { ok: false, error: "Tidak dapat menonaktifkan akun Anda sendiri." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ is_active: isActive }).eq("id", userId);
  if (error) return { ok: false, error: "Gagal mengubah status akun." };

  revalidatePath("/admin/users");
  return { ok: true };
}

export async function updateUserNameAction(userId: string, fullName: string): Promise<{ ok: boolean; error?: string }> {
  await requireSuperAdmin();
  const clean = fullName.trim();
  if (clean.length < 2) return { ok: false, error: "Nama minimal 2 karakter." };

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ full_name: clean }).eq("id", userId);
  if (error) return { ok: false, error: "Gagal mengubah nama user." };

  revalidatePath("/admin/users");
  return { ok: true };
}

export async function deleteUserAction(userId: string): Promise<{ ok: boolean; error?: string }> {
  const me = await requireSuperAdmin();
  if (me.id === userId) {
    return { ok: false, error: "Tidak dapat menghapus akun Anda sendiri." };
  }

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return { ok: false, error: `Gagal menghapus akun: ${error.message}` };

  revalidatePath("/admin/users");
  return { ok: true };
}
