"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSuperAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const branchSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  code: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => /^[A-Z0-9_-]{2,20}$/.test(v), "Kode cabang 2-20 karakter (huruf besar, angka, - atau _)."),
  name: z.string().trim().min(2, "Nama cabang minimal 2 karakter.").max(120),
  address: z.string().trim().max(400).optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  is_active: z.boolean().default(true),
});

export async function saveBranchAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  await requireSuperAdmin();
  const parsed = branchSchema.safeParse({
    id: formData.get("id") ?? "",
    code: formData.get("code") ?? "",
    name: formData.get("name") ?? "",
    address: formData.get("address") ?? "",
    phone: formData.get("phone") ?? "",
    is_active: formData.get("is_active") !== "false",
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Data cabang tidak valid." };
  }

  const { id, ...rest } = parsed.data;
  const supabase = await createClient();
  const payload = {
    code: rest.code,
    name: rest.name,
    address: rest.address ?? "",
    phone: rest.phone ?? "",
    is_active: rest.is_active,
  };

  const { error } = id
    ? await supabase.from("branches").update(payload).eq("id", id)
    : await supabase.from("branches").insert(payload);

  if (error) {
    return {
      ok: false,
      error:
        error.code === "23505"
          ? "Kode cabang sudah digunakan."
          : `Gagal menyimpan cabang: ${error.message}`,
    };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/branches");
  revalidatePath("/admin/users");
  revalidatePath("/admin/students");
  revalidatePath("/daftar");
  return { ok: true };
}

export async function toggleBranchActiveAction(
  id: string,
  isActive: boolean,
): Promise<{ ok: boolean; error?: string }> {
  await requireSuperAdmin();
  if (!id) return { ok: false, error: "ID cabang tidak valid." };

  const supabase = await createClient();
  const { error } = await supabase.from("branches").update({ is_active: isActive }).eq("id", id);
  if (error) return { ok: false, error: "Gagal mengubah status cabang." };

  revalidatePath("/admin");
  revalidatePath("/admin/branches");
  revalidatePath("/admin/users");
  revalidatePath("/daftar");
  return { ok: true };
}
