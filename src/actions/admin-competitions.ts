"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireSuperAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/utils";
import { verifyFileMagicBytes } from "@/lib/security";

const compSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  title: z.string().trim().min(3, "Nama event minimal 3 karakter.").max(180),
  location: z.string().trim().min(2, "Lokasi wajib diisi.").max(180),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  registration_deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  registration_fee: z.coerce.number().int().min(0).default(0),
  description: z.string().trim().max(1500).optional().or(z.literal("")),
  status: z.enum(["draft", "open", "closed", "finished"]),
});

const regUpdateSchema = z.object({
  id: z.string().uuid(),
  competition_id: z.string().uuid(),
  verification_status: z.enum(["pending", "verified", "revision", "rejected"]),
  medal: z.enum(["none", "gold", "silver", "bronze"]),
});

const ALLOWED_IMG: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function saveCompetitionAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const parsed = compSchema.safeParse({
    id: formData.get("id") ?? "",
    title: formData.get("title"),
    location: formData.get("location"),
    start_date: formData.get("start_date"),
    end_date: formData.get("end_date"),
    registration_deadline: formData.get("registration_deadline"),
    registration_fee: formData.get("registration_fee") ?? 0,
    description: formData.get("description") ?? "",
    status: formData.get("status"),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Data lomba tidak valid." };
  }

  const data = parsed.data;
  if (data.end_date < data.start_date) {
    return { ok: false, error: "Tanggal selesai harus sama atau setelah tanggal mulai." };
  }

  const supabase = await createClient();
  let posterUrl: string | undefined;
  const poster = formData.get("poster");
  if (poster instanceof File && poster.size > 0) {
    if (poster.size > 2 * 1024 * 1024) return { ok: false, error: "Ukuran poster maksimal 2 MB." };
    const ext = ALLOWED_IMG[poster.type];
    if (!ext) return { ok: false, error: "Format poster harus JPG, PNG, atau WebP." };
    const path = `competitions/${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
    const buffer = Buffer.from(await poster.arrayBuffer());
    if (!verifyFileMagicBytes(buffer, poster.type)) {
      return { ok: false, error: "Isi poster tidak valid atau tidak sesuai format." };
    }
    const { error: upErr } = await supabase.storage
      .from("public-media")
      .upload(path, buffer, { contentType: poster.type, upsert: false });
    if (upErr) return { ok: false, error: "Gagal mengunggah poster lomba." };
    posterUrl = supabase.storage.from("public-media").getPublicUrl(path).data.publicUrl;
  }

  const payload: Record<string, unknown> = {
    title: data.title,
    slug: slugify(data.title) || `event-${Date.now()}`,
    location: data.location,
    start_date: data.start_date,
    end_date: data.end_date,
    registration_deadline: data.registration_deadline,
    registration_fee: data.registration_fee,
    description: data.description || null,
    status: data.status,
  };
  if (posterUrl) payload.poster_url = posterUrl;

  const { error } = data.id
    ? await supabase.from("competitions").update(payload).eq("id", data.id)
    : await supabase.from("competitions").insert(payload);

  if (error) {
    return { ok: false, error: error.code === "23505" ? "Slug lomba sudah digunakan." : "Gagal menyimpan lomba." };
  }

  revalidatePath("/");
  revalidatePath("/daftar");
  revalidatePath("/admin");
  revalidatePath("/admin/competitions");
  return { ok: true };
}

export async function deleteCompetitionAction(id: string): Promise<{ ok: boolean; error?: string }> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("competitions").delete().eq("id", id);
  if (error) return { ok: false, error: "Gagal menghapus event lomba." };

  revalidatePath("/");
  revalidatePath("/admin/competitions");
  return { ok: true };
}

export async function updateCompetitionRegistrationAction(
  id: string,
  competitionId: string,
  verificationStatus: "pending" | "verified" | "revision" | "rejected",
  medal: "none" | "gold" | "silver" | "bronze",
): Promise<{ ok: boolean; error?: string }> {
  const profile = await requireAdmin();
  const parsed = regUpdateSchema.safeParse({
    id,
    competition_id: competitionId,
    verification_status: verificationStatus,
    medal,
  });
  if (!parsed.success) return { ok: false, error: "Input tidak valid." };

  const supabase = await createClient();
  if (profile.role !== "super_admin") {
    const { data: reg } = await supabase
      .from("competition_registrations")
      .select("id, students!inner(branch_id)")
      .eq("id", parsed.data.id)
      .eq("students.branch_id", profile.branch_id ?? "")
      .maybeSingle();
    if (!reg) return { ok: false, error: "Akses ditolak: peserta bukan dari cabang Anda." };
  }
  const { error } = await supabase
    .from("competition_registrations")
    .update({
      verification_status: parsed.data.verification_status,
      medal: parsed.data.medal,
    })
    .eq("id", parsed.data.id);

  if (error) return { ok: false, error: "Gagal memperbarui data peserta lomba." };
  revalidatePath(`/admin/competitions/${competitionId}`);
  return { ok: true };
}

export async function deleteCompetitionRegistrationAction(
  id: string,
  competitionId: string,
): Promise<{ ok: boolean; error?: string }> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("competition_registrations").delete().eq("id", id);
  if (error) return { ok: false, error: "Gagal menghapus peserta lomba." };
  revalidatePath(`/admin/competitions/${competitionId}`);
  revalidatePath("/admin/competitions");
  return { ok: true };
}
