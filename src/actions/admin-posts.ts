"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/utils";
import { verifyFileMagicBytes } from "@/lib/security";

const postSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  title: z.string().trim().min(3, "Judul minimal 3 karakter.").max(180),
  slug: z.string().trim().optional().or(z.literal("")),
  category: z.enum(["pengumuman", "berita", "jadwal", "kejuaraan"]),
  excerpt: z.string().trim().max(300).optional().or(z.literal("")),
  content: z.string().trim().min(10, "Konten minimal 10 karakter."),
  is_pinned: z.boolean(),
  status: z.enum(["draft", "published"]),
});

const ALLOWED_IMAGE_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export interface SimpleActionResult {
  ok: boolean;
  error?: string;
}

export async function savePostAction(formData: FormData): Promise<SimpleActionResult> {
  const profile = await requireAdmin();
  const parsed = postSchema.safeParse({
    id: formData.get("id") ?? "",
    title: formData.get("title"),
    slug: formData.get("slug") ?? "",
    category: formData.get("category"),
    excerpt: formData.get("excerpt") ?? "",
    content: formData.get("content"),
    is_pinned: formData.get("is_pinned") === "true",
    status: formData.get("status"),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Data berita tidak valid." };
  }

  const data = parsed.data;
  const supabase = await createClient();

  let coverImageUrl: string | undefined;
  const coverFile = formData.get("cover_image");
  if (coverFile instanceof File && coverFile.size > 0) {
    if (coverFile.size > 2 * 1024 * 1024) {
      return { ok: false, error: "Ukuran cover image maksimal 2 MB." };
    }
    const ext = ALLOWED_IMAGE_MIME[coverFile.type];
    if (!ext) {
      return { ok: false, error: "Format cover image harus JPG, PNG, atau WebP." };
    }
    const path = `posts/${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
    const buffer = Buffer.from(await coverFile.arrayBuffer());
    if (!verifyFileMagicBytes(buffer, coverFile.type)) {
      return { ok: false, error: "Isi cover image tidak valid atau tidak sesuai format." };
    }
    const { error: uploadError } = await supabase.storage
      .from("public-media")
      .upload(path, buffer, { contentType: coverFile.type, upsert: false });
    if (uploadError) {
      return { ok: false, error: "Gagal mengunggah cover image." };
    }
    const { data: pub } = supabase.storage.from("public-media").getPublicUrl(path);
    coverImageUrl = pub.publicUrl;
  }

  const baseSlug = slugify(data.slug || data.title) || `post-${Date.now()}`;
  const payload: Record<string, unknown> = {
    title: data.title,
    slug: baseSlug,
    category: data.category,
    excerpt: data.excerpt || null,
    content: data.content,
    is_pinned: data.is_pinned,
    status: data.status,
    published_at: data.status === "published" ? new Date().toISOString() : null,
  };
  if (coverImageUrl) payload.cover_image_url = coverImageUrl;

  if (data.id) {
    const { error } = await supabase.from("posts").update(payload).eq("id", data.id);
    if (error) {
      return {
        ok: false,
        error: error.code === "23505" ? "Slug sudah dipakai artikel lain." : "Gagal memperbarui artikel.",
      };
    }
  } else {
    payload.author_id = profile.id;
    const { error } = await supabase.from("posts").insert(payload);
    if (error) {
      return {
        ok: false,
        error: error.code === "23505" ? "Slug sudah dipakai artikel lain." : "Gagal menyimpan artikel.",
      };
    }
  }

  revalidatePath("/");
  revalidatePath("/berita");
  revalidatePath("/admin/posts");
  return { ok: true };
}

export async function togglePostStatusAction(id: string, nextStatus: "draft" | "published"): Promise<SimpleActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase
    .from("posts")
    .update({
      status: nextStatus,
      published_at: nextStatus === "published" ? new Date().toISOString() : null,
    })
    .eq("id", id);

  if (error) return { ok: false, error: "Gagal mengubah status artikel." };
  revalidatePath("/");
  revalidatePath("/berita");
  revalidatePath("/admin/posts");
  return { ok: true };
}

export async function togglePostPinAction(id: string, nextPinned: boolean): Promise<SimpleActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("posts").update({ is_pinned: nextPinned }).eq("id", id);
  if (error) return { ok: false, error: "Gagal mengubah status sematan." };
  revalidatePath("/");
  revalidatePath("/berita");
  revalidatePath("/admin/posts");
  return { ok: true };
}

export async function deletePostAction(id: string): Promise<SimpleActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("posts").delete().eq("id", id);
  if (error) return { ok: false, error: "Gagal menghapus artikel." };
  revalidatePath("/");
  revalidatePath("/berita");
  revalidatePath("/admin/posts");
  return { ok: true };
}
