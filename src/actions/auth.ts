"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp, isBotHoneypot } from "@/lib/security";

const loginSchema = z.object({
  email: z.string().email("Format email tidak valid."),
  password: z.string().min(6, "Password minimal 6 karakter."),
  next: z.string().optional(),
});

export interface AuthActionState {
  error?: string;
}

export async function signInAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  if (isBotHoneypot(formData)) {
    return { error: "Permintaan ditolak oleh filter keamanan." };
  }

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
  }

  const ip = await getClientIp();
  const rl = checkRateLimit(`login:${ip}:${parsed.data.email.toLowerCase()}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return { error: `Terlalu banyak percobaan login. Coba lagi dalam ${rl.retryAfterSec} detik.` };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    if (error?.message.toLowerCase().includes("email not confirmed")) {
      return { error: "Email belum dikonfirmasi. Aktifkan Auto Confirm User di Supabase Auth." };
    }
    if (error?.message.toLowerCase().includes("invalid api key")) {
      return { error: "Konfigurasi NEXT_PUBLIC_SUPABASE_ANON_KEY tidak valid. Cek .env.local dan restart server." };
    }
    if (error?.message && !error.message.toLowerCase().includes("invalid login credentials")) {
      return { error: `Gagal login: ${error.message}` };
    }
    return { error: "Email atau password salah." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active, branch_id, branches(is_active)")
    .eq("id", data.user.id)
    .single();

  if (profileError) {
    await supabase.auth.signOut();
    return { error: `Gagal membaca profil: ${profileError.message}` };
  }

  if (!profile || !profile.is_active || (profile.role !== "admin" && profile.role !== "super_admin")) {
    await supabase.auth.signOut();
    return { error: `Akun ini tidak memiliki akses ke Dashboard ERP (role: ${profile?.role ?? "tidak ada"}).` };
  }

  if (profile.role === "admin") {
    const branch = Array.isArray(profile.branches) ? profile.branches[0] : profile.branches;
    const branchActive = (branch as { is_active?: boolean } | null)?.is_active;
    if (!profile.branch_id || !branchActive) {
      await supabase.auth.signOut();
      return { error: "Akun Web Admin ini belum terhubung ke cabang aktif. Hubungi Super Admin." };
    }
  }

  const nextPath = parsed.data.next?.startsWith("/admin") ? parsed.data.next : "/admin";
  redirect(nextPath);
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
